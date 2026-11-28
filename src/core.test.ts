/**
 * Engine half of the auto-measured race frame duration:
 *
 * The adapters themselves are covered by `bar.test.ts` / `line.test.ts`
 * (they verify that an explicit `ctx.observedFrameMs` lands on
 * `animationDurationUpdate`). This file covers the wiring on the OTHER
 * side: that `IChart.setData()` actually measures the wall-clock gap
 * between consecutive calls and threads it through `RenderContext` to the
 * adapter — and that initial render / `setTheme()` do NOT report stale
 * intervals.
 *
 * We mock the `echarts` module so the test can run under the existing
 * node-only Vitest environment (no DOM, no canvas, no real ECharts).
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

vi.mock('echarts', () => ({
  use: vi.fn(),
  getInstanceByDom: vi.fn(() => undefined),
  init: vi.fn(() => ({
    setOption: vi.fn(),
    clear: vi.fn(),
    dispose: vi.fn(),
    setTheme: vi.fn(),
    resize: vi.fn(),
    on: vi.fn(),
    off: vi.fn(),
    dispatchAction: vi.fn(),
    // Used by `pruneDetachedCharts()`, which `switchTheme()` /
    // `configure({ consistentColors })` run over the live registry.
    isDisposed: vi.fn(() => false),
    getDom: vi.fn(() => undefined),
  })),
  registerTheme: vi.fn(),
}));

vi.mock('@echarts-x/custom-word-cloud', () => ({
  default: { install: vi.fn() },
}));

import { IChart } from './core.js';
import { createChart } from './api.js';
import { chartRegistry } from './registry.js';
import { registerAdapter, type RenderContext } from './adapters/index.js';
import { buildLegend } from './adapters/common/index.js';
import { configure, resetConfiguration } from './config.js';
import { resolveColors } from './utils.js';
import { switchTheme, resetColorMap } from './themes/index.js';
import type { ChartData, ChartOptions, LineChartOptions, XYData } from './types.js';
import * as echarts from 'echarts';

const observations: Array<RenderContext | undefined> = [];

/** Minimal valid ChartData shape so TypeScript accepts the stub calls. */
const stubData: ChartData = { categories: [], series: [] };

beforeEach(() => {
  observations.length = 0;
  registerAdapter('observed-stub', {
    validate: () => true,
    resolve: (_data, _options, ctx) => {
      observations.push(ctx);
      return { option: { series: [] } };
    },
  });
});

afterEach(() => {
  vi.useRealTimers();
  resetConfiguration();
});

/** Cast to satisfy the `HTMLElement` arg without a real DOM. */
function fakeContainer(): HTMLElement {
  return {} as HTMLElement;
}

describe('IChart engine — construction rollback', () => {
  it('disposes a failed instance and lets the next chart respond to theme changes', () => {
    switchTheme('light');
    const registrySize = chartRegistry.size;
    const init = vi.mocked(echarts.init);
    expect(() => createChart(fakeContainer(), 'unsupported-chart-stub', stubData))
      .toThrow('Unsupported chart type');
    expect(init.mock.results[init.mock.results.length - 1].value.dispose).toHaveBeenCalledOnce();
    expect(chartRegistry.size).toBe(registrySize);

    const validChart = createChart(fakeContainer(), 'observed-stub', stubData);
    try {
      expect(() => switchTheme('dark')).not.toThrow();
      expect(validChart.getEChartsInstance().setTheme).toHaveBeenCalledWith('dark');
    } finally {
      validChart.dispose();
      switchTheme('light');
    }
  });

  it('detaches the failed chart handlers without disposing an existing instance on the same container', () => {
    const container = fakeContainer();
    const previous = createChart(container, 'observed-stub', stubData);
    const instance = previous.getEChartsInstance();
    const initError = new Error('onInit failure');
    registerAdapter('failed-shared-init-stub', {
      validate: () => true,
      resolve: () => ({
        option: { series: [] },
        onInit: () => { throw initError; },
      }),
    });
    vi.mocked(echarts.getInstanceByDom).mockReturnValueOnce(instance);
    vi.mocked(echarts.init).mockReturnValueOnce(instance);

    try {
      expect(() => createChart(container, 'failed-shared-init-stub', stubData, {
        events: { onClick: vi.fn() },
      })).toThrow(initError);
      const [event, handler] = vi.mocked(instance.on).mock.calls[0];
      expect(event).toBe('click');
      expect(instance.off).toHaveBeenCalledExactlyOnceWith('click', handler);
      expect(instance.dispose).not.toHaveBeenCalled();
      expect(chartRegistry.has(previous)).toBe(true);
    } finally {
      previous.dispose();
    }
  });

  it('applies a theme switched by an initialization hook and cleans up each pass', () => {
    switchTheme('light');
    const cleanup = vi.fn();
    const onInit = vi.fn(() => cleanup).mockImplementationOnce(() => {
      switchTheme('dark');
      return cleanup;
    });
    registerAdapter('init-switching-theme-stub', {
      validate: () => true,
      resolve: () => ({ option: { series: [] }, onInit }),
    });

    const chart = createChart(fakeContainer(), 'init-switching-theme-stub', stubData);
    try {
      expect(chart.getTheme().name).toBe('dark');
      expect(onInit).toHaveBeenCalledTimes(2);
      expect(cleanup).toHaveBeenCalledOnce();
    } finally {
      chart.dispose();
      switchTheme('light');
    }
    expect(cleanup).toHaveBeenCalledTimes(2);
  });
});

describe('IChart engine — RenderContext threading', () => {
  // Note on assertion shape: `_apply` always carries `inShadowDom`
  // (engine-owned, container-derived), so `ctx` is never `undefined`
  // anymore. Frame-derived fields (`observedFrameMs`, `maxRaceGridRight`)
  // are what we assert "absence" on — those *are* still undefined on
  // non-tick code paths (initial render, setTheme).

  it('reports no frame observation on initial render', () => {
    const chart = new IChart(fakeContainer(), 'observed-stub', stubData);
    expect(observations).toHaveLength(1);
    expect(observations[0]?.observedFrameMs).toBeUndefined();
    expect(observations[0]?.maxRaceGridRight).toBeUndefined();
    chart.dispose();
  });

  it('first setData() has no prior tick — observedFrameMs is undefined', () => {
    const chart = new IChart(fakeContainer(), 'observed-stub', stubData);
    observations.length = 0; // ignore the constructor call

    chart.setData(stubData);
    expect(observations).toHaveLength(1);
    expect(observations[0]?.observedFrameMs).toBeUndefined();
    chart.dispose();
  });

  it('setData() reports the elapsed gap from the previous data change', () => {
    const nowSpy = vi.spyOn(performance, 'now');
    // Sequence of wall-clock samples the engine will see, in order:
    //   constructor (no observation), then three setData() calls.
    nowSpy.mockReturnValueOnce(1000) // update #1: lastUpdateAt was null → undefined
      .mockReturnValueOnce(1250) // update #2: observed = 1250 - 1000 = 250ms
      .mockReturnValueOnce(1430); // update #3: observed = 1430 - 1250 = 180ms

    const chart = new IChart(fakeContainer(), 'observed-stub', stubData);
    observations.length = 0;

    chart.setData(stubData);
    chart.setData(stubData);
    chart.setData(stubData);

    expect(observations).toHaveLength(3);
    expect(observations[0]?.observedFrameMs).toBeUndefined();
    expect(observations[1]?.observedFrameMs).toBe(250);
    expect(observations[2]?.observedFrameMs).toBe(180);

    chart.dispose();
    nowSpy.mockRestore();
  });

  it('setTheme() does not report a frame tick (theme switches are not ticks)', () => {
    const chart = new IChart(fakeContainer(), 'observed-stub', stubData);
    observations.length = 0;

    chart.setTheme('dark');
    expect(observations).toHaveLength(1);
    expect(observations[0]?.observedFrameMs).toBeUndefined();
    chart.dispose();
  });
});

describe('IChart engine — legend selection', () => {
  const data: XYData = {
    categories: ['Jan'],
    series: [{ name: 'Revenue', data: [10] }, { name: 'Cost', data: [5] }],
  };

  beforeEach(() => {
    registerAdapter('legend-stub', {
      validate: () => true,
      resolve: (chartData, options) => ({
        option: {
          legend: buildLegend(
            (chartData as XYData).series.map((series) => series.name),
            options as LineChartOptions,
          ),
          series: [],
        },
      }),
    });
  });

  it('uses a hidden, non-filtering native legend only in custom selection mode', () => {
    const chart = new IChart(fakeContainer(), 'legend-stub', data, {
      legend: { selection: { selected: ['Cost'] } },
    } as LineChartOptions);
    const ec = chart.getEChartsInstance() as unknown as {
      on: ReturnType<typeof vi.fn>;
      setOption: ReturnType<typeof vi.fn>;
    };
    const lastLegend = (): { selected: Record<string, boolean>; selectedMode: boolean; show: boolean } => {
      const option = ec.setOption.mock.lastCall?.[0] as {
        legend: { selected: Record<string, boolean>; selectedMode: boolean; show: boolean };
      };
      return option.legend;
    };
    expect(lastLegend()).toMatchObject({
      selected: { Revenue: true, Cost: true }, selectedMode: false, show: false,
    });
    chart.setData({ ...data, series: [...data.series, { name: 'Profit', data: [5] }] });
    expect(lastLegend().selected).toEqual({ Revenue: true, Cost: true, Profit: true });
    chart.setTheme('dark');
    chart.resize();
    expect(lastLegend().selected).toEqual({ Revenue: true, Cost: true, Profit: true });
    expect(ec.on.mock.calls.some((call) => call[0] === 'legendselectchanged')).toBe(false);
    chart.updateOptions({ legend: {} } as LineChartOptions);
    expect(lastLegend().show).toBe(true);
    expect(lastLegend().selected).toBeUndefined();
    expect(ec.setOption.mock.lastCall?.[1]).toBe(true);
    chart.dispose();
  });

  it('preserves native legend behavior when selection is disabled', () => {
    const chart = new IChart(fakeContainer(), 'legend-stub', data);
    const ec = chart.getEChartsInstance() as unknown as {
      setOption: ReturnType<typeof vi.fn>;
    };
    const option = ec.setOption.mock.lastCall?.[0] as {
      legend: { selected?: Record<string, boolean>; show: boolean };
    };
    expect(option.legend.show).toBe(true);
    expect(option.legend.selected).toBeUndefined();
    chart.dispose();
  });
});

describe('IChart engine — clearOnThemeChange adapter capability', () => {
  it('clears the instance before applying a new theme when the adapter opts in', () => {
    registerAdapter('clear-on-theme-stub', {
      validate: () => true,
      clearOnThemeChange: true,
      resolve: () => ({
        option: {
          series: [{ type: 'custom', renderItem: 'wordCloud', coordinateSystem: 'none' }],
        },
      }),
    });

    const chart = new IChart(fakeContainer(), 'clear-on-theme-stub', stubData);
    const ec = chart.getEChartsInstance() as unknown as {
      clear: ReturnType<typeof vi.fn>;
    };
    expect(ec.clear).not.toHaveBeenCalled();

    chart.setTheme('dark');
    expect(ec.clear).toHaveBeenCalledTimes(1);
    chart.dispose();
  });

  it('does NOT clear on theme switch when the adapter omits the flag', () => {
    // 'observed-stub' (registered in the top-level beforeEach) has no
    // clearOnThemeChange flag — the engine must not clear for it.
    const chart = new IChart(fakeContainer(), 'observed-stub', stubData);
    const ec = chart.getEChartsInstance() as unknown as {
      clear: ReturnType<typeof vi.fn>;
    };

    chart.setTheme('dark');
    expect(ec.clear).not.toHaveBeenCalled();
    chart.dispose();
  });
});

describe('IChart engine — mergeData adapter capability', () => {
  it('applies the adapter merge through patchData() and replaces data through setData()', () => {
    const mergeData = vi.fn(
      (prev: ChartData, next: ChartData) =>
        ({ ...(prev as object), ...(next as object) }) as ChartData,
    );
    const seen: ChartData[] = [];
    registerAdapter('merge-stub', {
      validate: (d) => d !== null && typeof d === 'object' && 'value' in d,
      mergeData,
      resolve: (data) => {
        seen.push(data);
        return { option: { series: [] } };
      },
    });

    const chart = new IChart(
      fakeContainer(),
      'merge-stub',
      { value: 1, max: 10 } as unknown as ChartData,
    );
    chart.patchData({ value: 2 } as unknown as ChartData);

    expect(mergeData).toHaveBeenCalledTimes(1);
    expect(seen[seen.length - 1]).toEqual({ value: 2, max: 10 });

    chart.setData({ value: 3 });
    expect(mergeData).toHaveBeenCalledTimes(1);
    expect(seen[seen.length - 1]).toEqual({ value: 3 });
    chart.dispose();
  });

  it('replaces data wholesale when the adapter has no mergeData', () => {
    const seen: ChartData[] = [];
    registerAdapter('replace-stub', {
      validate: () => true,
      resolve: (data) => {
        seen.push(data);
        return { option: { series: [] } };
      },
    });

    const chart = new IChart(
      fakeContainer(),
      'replace-stub',
      { value: 1, max: 10 } as unknown as ChartData,
    );
    chart.setData({ value: 2 } as unknown as ChartData);

    // No merge: the new frame replaces the old one entirely (max dropped).
    expect(seen[seen.length - 1]).toEqual({ value: 2 });
    chart.dispose();
  });
});

describe('IChart engine — events (onClick / onMouseOver)', () => {
  type MockEC = {
    on: ReturnType<typeof vi.fn>;
    off: ReturnType<typeof vi.fn>;
  };
  const eventStub = {
    validate: () => true,
    resolve: () => ({ option: { series: [] } }),
  };

  it('binds options.events handlers and passes a normalized context', () => {
    registerAdapter('event-stub', eventStub);
    const onClick = vi.fn();
    const chart = new IChart(fakeContainer(), 'event-stub', stubData, {
      events: { onClick },
    });
    const ec = chart.getEChartsInstance() as unknown as MockEC;

    const clickReg = ec.on.mock.calls.find((c) => c[0] === 'click');
    expect(clickReg).toBeDefined();

    // Fire the registered wrapper with a raw ECharts click param.
    (clickReg![1] as (p: unknown) => void)({
      componentType: 'series',
      seriesType: 'pie',
      name: 'North',
      value: 40,
      dataIndex: 1,
      color: '#5470c6',
    });

    expect(onClick).toHaveBeenCalledTimes(1);
    const ctx = onClick.mock.calls[0][0];
    expect(ctx.type).toBe('click');
    expect(ctx.data).toEqual({
      kind: 'item',
      dataIndex: 1,
      name: 'North',
      value: 40,
      percent: undefined,
      marker: undefined,
      color: '#5470c6',
    });
    chart.dispose();
  });

  it('does not bind any handler when options.events is absent', () => {
    registerAdapter('event-stub', eventStub);
    const chart = new IChart(fakeContainer(), 'event-stub', stubData);
    const ec = chart.getEChartsInstance() as unknown as MockEC;
    expect(ec.on.mock.calls.some((c) => c[0] === 'click')).toBe(false);
    chart.dispose();
  });

  it('rebinds (off then on) on re-render so handlers never stack', () => {
    registerAdapter('event-stub', eventStub);
    const chart = new IChart(fakeContainer(), 'event-stub', stubData, {
      events: { onClick: vi.fn() },
    });
    const ec = chart.getEChartsInstance() as unknown as MockEC;
    expect(ec.on.mock.calls.filter((c) => c[0] === 'click')).toHaveLength(1);

    chart.setData(stubData);
    // Previous wrapper detached, new wrapper attached.
    expect(ec.off.mock.calls.filter((c) => c[0] === 'click')).toHaveLength(1);
    expect(ec.on.mock.calls.filter((c) => c[0] === 'click')).toHaveLength(2);
    chart.dispose();
  });

  it('swallows a throwing handler so ECharts dispatch is not broken', () => {
    registerAdapter('event-stub', eventStub);
    const chart = new IChart(fakeContainer(), 'event-stub', stubData, {
      events: {
        onMouseOver: () => {
          throw new Error('handler boom');
        },
      },
    });
    const ec = chart.getEChartsInstance() as unknown as MockEC;
    const reg = ec.on.mock.calls.find((c) => c[0] === 'mouseover');
    expect(reg).toBeDefined();
    expect(() => (reg![1] as (p: unknown) => void)({ componentType: 'series', name: 'x' })).not.toThrow();
    chart.dispose();
  });
});

describe('IChart engine — onInit teardown lifecycle', () => {
  it('runs the previous teardown before each re-render, and once on dispose', () => {
    const cleanup = vi.fn();
    // onInit returns a fresh teardown each pass; the engine must run the
    // PRIOR pass's teardown before invoking onInit again, and the final
    // teardown on dispose() — no stacking, no leaks.
    registerAdapter('teardown-stub', {
      validate: () => true,
      resolve: () => ({ option: { series: [] }, onInit: () => cleanup }),
    });

    const chart = new IChart(fakeContainer(), 'teardown-stub', stubData);
    // Constructor render wired teardown #1; nothing cleaned up yet.
    expect(cleanup).not.toHaveBeenCalled();

    chart.setData(stubData); // tears down #1, wires #2
    expect(cleanup).toHaveBeenCalledTimes(1);

    chart.setTheme('dark'); // tears down #2, wires #3
    expect(cleanup).toHaveBeenCalledTimes(2);

    chart.dispose(); // tears down #3 (final)
    expect(cleanup).toHaveBeenCalledTimes(3);
  });

  it('tolerates an onInit that returns nothing (no teardown to run)', () => {
    // 'observed-stub' (top-level beforeEach) has an onInit-less resolve.
    const chart = new IChart(fakeContainer(), 'observed-stub', stubData);
    expect(() => {
      chart.setData(stubData);
      chart.dispose();
    }).not.toThrow();
  });

  it('swallows a throwing teardown so render/dispose still proceed', () => {
    registerAdapter('throwing-teardown-stub', {
      validate: () => true,
      resolve: () => ({
        option: { series: [] },
        onInit: () => () => {
          throw new Error('teardown boom');
        },
      }),
    });

    const chart = new IChart(fakeContainer(), 'throwing-teardown-stub', stubData);
    expect(() => chart.setData(stubData)).not.toThrow();
    expect(() => chart.dispose()).not.toThrow();
  });
});

describe('IChart engine — global status renderer', () => {
  it('refreshes mounted charts when the configured renderer changes', () => {
    const chart = new IChart(fakeContainer(), 'observed-stub', stubData);
    const refresh = vi.spyOn(chart, 'refreshStatusRenderer');

    configure({ statusRenderer: () => {} });

    expect(refresh).toHaveBeenCalledOnce();
    chart.dispose();
  });
});

// ---------------------------------------------------------------------------
// `inShadowDom` threading — the engine samples the container's root once at
// construction and forwards it on every render. The flag is the contract the
// tooltip helpers (`buildTooltip` / `buildSparkTooltip` / `resolveAppendToBody`)
// rely on to decide whether to default `tooltip.appendToBody` to true (light
// DOM) or false (Shadow DOM, e.g. <i-chart>).
//
// Vitest's default node env has no `ShadowRoot` global and no real DOM — we
// simulate both halves of the check:
//   - "in shadow DOM": container.getRootNode() returns an instance of a fake
//     ShadowRoot class we install on globalThis.
//   - "in light DOM": ShadowRoot is defined but the container's root is not
//     an instance of it. (Or ShadowRoot is undefined entirely, the SSR case.)
// Both branches must produce the same answer the production engine produces
// in a real browser.
// ---------------------------------------------------------------------------

describe('IChart engine — inShadowDom detection and threading', () => {
  // We pollute the global namespace on purpose; afterEach restores it so
  // tests below this block run under the original (undefined) ShadowRoot.
  const originalShadowRoot = (
    globalThis as { ShadowRoot?: unknown }
  ).ShadowRoot;
  afterEach(() => {
    if (originalShadowRoot === undefined) {
      delete (globalThis as { ShadowRoot?: unknown }).ShadowRoot;
    } else {
      (globalThis as { ShadowRoot?: unknown }).ShadowRoot = originalShadowRoot;
    }
  });

  function shadowRootContainer(): HTMLElement {
    class FakeShadowRoot {}
    (globalThis as { ShadowRoot?: unknown }).ShadowRoot = FakeShadowRoot;
    const root = new FakeShadowRoot();
    return {
      getRootNode: () => root,
    } as unknown as HTMLElement;
  }

  function lightDomContainer(): HTMLElement {
    class FakeShadowRoot {}
    (globalThis as { ShadowRoot?: unknown }).ShadowRoot = FakeShadowRoot;
    // Some non-ShadowRoot root node — what an `<el-card>` body looks like.
    return {
      getRootNode: () => ({}),
    } as unknown as HTMLElement;
  }

  it('reports inShadowDom: true when the container lives under a ShadowRoot', () => {
    const chart = new IChart(shadowRootContainer(), 'observed-stub', stubData);
    expect(observations[0]?.inShadowDom).toBe(true);
    chart.dispose();
  });

  it('reports inShadowDom: false in light DOM containers', () => {
    const chart = new IChart(lightDomContainer(), 'observed-stub', stubData);
    expect(observations[0]?.inShadowDom).toBe(false);
    chart.dispose();
  });

  it('reports inShadowDom: false when ShadowRoot is undefined (SSR / node)', () => {
    // Default test env has no ShadowRoot global; the engine's typeof
    // guard short-circuits before calling getRootNode(), so a plain
    // fakeContainer (which has no getRootNode) doesn't throw.
    delete (globalThis as { ShadowRoot?: unknown }).ShadowRoot;
    const chart = new IChart(fakeContainer(), 'observed-stub', stubData);
    expect(observations[0]?.inShadowDom).toBe(false);
    chart.dispose();
  });

  it('threads inShadowDom through setData() and setTheme(), not just construction', () => {
    const chart = new IChart(shadowRootContainer(), 'observed-stub', stubData);
    observations.length = 0;

    chart.setData(stubData);
    chart.setTheme('dark');

    expect(observations).toHaveLength(2);
    expect(observations[0]?.inShadowDom).toBe(true);
    expect(observations[1]?.inShadowDom).toBe(true);
    chart.dispose();
  });
});

describe('IChart engine — race label headroom high-water mark', () => {
  /**
   * Stub adapter that lets the test drive `grid.right` on each render
   * (mirroring what bar-race / line-race do based on current frame's
   * widest label), and records the `maxRaceGridRight` the engine fed
   * back via `RenderContext`.
   */
  let nextGridRight = 0;
  const seenMax: Array<number | undefined> = [];

  beforeEach(() => {
    nextGridRight = 0;
    seenMax.length = 0;
    registerAdapter('headroom-stub', {
      validate: () => true,
      resolve: (_data, _options, ctx) => {
        seenMax.push(ctx?.maxRaceGridRight);
        return { option: { grid: { right: nextGridRight }, series: [] } };
      },
    });
  });

  it('starts undefined and grows monotonically with the largest grid.right seen', () => {
    nextGridRight = 50;
    const chart = new IChart(fakeContainer(), 'headroom-stub', stubData);
    // Initial render: nothing was painted yet so engine has no prior value.
    expect(seenMax[0]).toBeUndefined();

    nextGridRight = 120;
    chart.setData(stubData);
    // After the constructor painted with right=50, the second render sees 50.
    expect(seenMax[1]).toBe(50);

    nextGridRight = 90; // narrower this frame — should NOT push the mark down
    chart.setData(stubData);
    expect(seenMax[2]).toBe(120);

    nextGridRight = 200; // wider — pushes the mark up
    chart.setData(stubData);
    expect(seenMax[3]).toBe(120);

    chart.setData(stubData);
    expect(seenMax[4]).toBe(200);

    chart.dispose();
  });

  it('tolerates options without a grid (e.g. pie / gauge) and never throws', () => {
    registerAdapter('no-grid-stub', {
      validate: () => true,
      resolve: () => ({ option: { series: [] } }),
    });
    const chart = new IChart(fakeContainer(), 'no-grid-stub', stubData);
    expect(() => chart.setData(stubData)).not.toThrow();
    chart.dispose();
  });
});

// ---------------------------------------------------------------------------
// Async-tooltip dismiss wiring — the engine half of the cache-on-hideTip
// behavior. The formatter half (createAsyncTooltipFormatter) is covered by
// async-tooltip.test.ts. This block verifies that when an adapter emits a
// tooltip.formatter with a `dismiss` property, the engine registers it as
// a `hideTip` listener and re-binds (off → on) on each `_apply()` without
// stacking listeners.
// ---------------------------------------------------------------------------

describe('IChart engine — async tooltip dismiss wiring', () => {
  it('binds tooltip.formatter.dismiss to hideTip when present on the resolved option', () => {
    const dismiss = vi.fn();
    const formatter = Object.assign(() => 'sync', { dismiss });
    registerAdapter('async-tooltip-stub', {
      validate: () => true,
      resolve: () => ({
        option: { tooltip: { formatter }, series: [] },
      }),
    });

    const chart = new IChart(fakeContainer(), 'async-tooltip-stub', stubData);
    const ec = chart.getEChartsInstance() as unknown as {
      on: ReturnType<typeof vi.fn>;
      off: ReturnType<typeof vi.fn>;
    };

    expect(ec.on).toHaveBeenCalledTimes(1);
    expect(ec.on.mock.calls[0][0]).toBe('hideTip');
    expect(ec.on.mock.calls[0][1]).toBe(dismiss);
    expect(dismiss).not.toHaveBeenCalled();
    chart.dispose();
    expect(dismiss).toHaveBeenCalledTimes(1);
  });

  it('re-binds on each _apply() with off-then-on (no listener stacking)', () => {
    let currentFormatter: ((p: unknown) => string) & { dismiss: () => void } =
      Object.assign(() => 'sync', { dismiss: vi.fn() });

    registerAdapter('rebind-stub', {
      validate: () => true,
      resolve: () => ({
        option: { tooltip: { formatter: currentFormatter }, series: [] },
      }),
    });

    const chart = new IChart(fakeContainer(), 'rebind-stub', stubData);
    const ec = chart.getEChartsInstance() as unknown as {
      on: ReturnType<typeof vi.fn>;
      off: ReturnType<typeof vi.fn>;
    };

    const first = currentFormatter.dismiss;
    expect(ec.on).toHaveBeenCalledTimes(1);
    expect(ec.on.mock.calls[0][1]).toBe(first);
    expect(ec.off).not.toHaveBeenCalled();

    // Simulate a new adapter resolve emitting a fresh formatter closure
    // (which is what each setData() / setTheme() / resize() does in
    // production).
    const second = vi.fn();
    currentFormatter = Object.assign(() => 'sync', { dismiss: second });
    chart.setData(stubData);

    expect(ec.off).toHaveBeenCalledTimes(1);
    expect(ec.off.mock.calls[0][0]).toBe('hideTip');
    expect(ec.off.mock.calls[0][1]).toBe(first);
    expect(first).toHaveBeenCalledTimes(1);
    expect(ec.on).toHaveBeenCalledTimes(2);
    expect(ec.on.mock.calls[1][1]).toBe(second);
    expect(second).not.toHaveBeenCalled();

    chart.dispose();
    expect(second).toHaveBeenCalledTimes(1);
  });

  it('skips wiring when tooltip.formatter is missing or has no dismiss method', () => {
    registerAdapter('plain-tooltip-stub', {
      validate: () => true,
      resolve: () => ({
        option: { tooltip: { formatter: () => 'sync' }, series: [] },
      }),
    });

    const chart = new IChart(fakeContainer(), 'plain-tooltip-stub', stubData);
    const ec = chart.getEChartsInstance() as unknown as {
      on: ReturnType<typeof vi.fn>;
    };
    expect(ec.on).not.toHaveBeenCalled();
    chart.dispose();
  });

  it('skips wiring when the option has no tooltip at all', () => {
    const chart = new IChart(fakeContainer(), 'observed-stub', stubData);
    const ec = chart.getEChartsInstance() as unknown as {
      on: ReturnType<typeof vi.fn>;
    };
    expect(ec.on).not.toHaveBeenCalled();
    chart.dispose();
  });

  it('detaches the old listener when subsequent renders no longer emit an async formatter', () => {
    let withDismiss = true;
    const dismiss = vi.fn();
    registerAdapter('toggle-stub', {
      validate: () => true,
      resolve: () => ({
        option: {
          tooltip: withDismiss
            ? { formatter: Object.assign(() => 'sync', { dismiss }) }
            : { formatter: () => 'sync' },
          series: [],
        },
      }),
    });

    const chart = new IChart(fakeContainer(), 'toggle-stub', stubData);
    const ec = chart.getEChartsInstance() as unknown as {
      on: ReturnType<typeof vi.fn>;
      off: ReturnType<typeof vi.fn>;
    };
    expect(ec.on).toHaveBeenCalledTimes(1);

    withDismiss = false;
    chart.setData(stubData);

    expect(ec.off).toHaveBeenCalledTimes(1);
    expect(ec.off.mock.calls[0][0]).toBe('hideTip');
    expect(ec.off.mock.calls[0][1]).toBe(dismiss);
    // No new `on` call — the new option has no dismiss to wire.
    expect(ec.on).toHaveBeenCalledTimes(1);

    chart.dispose();
  });
});

describe('IChart engine — configured fontFamily propagation', () => {
  it('applies configure({ fontFamily }) to root, series labels, and graphic text', () => {
    registerAdapter('font-stub', {
      validate: () => true,
      resolve: () => ({
        option: {
          title: { text: 'Revenue', textStyle: { color: '#111827' } },
          legend: { show: true, textStyle: { color: '#111827' } },
          series: [
            {
              type: 'pie',
              data: [{ name: 'A', value: 1 }],
              label: { show: true },
              emphasis: { label: { show: true } },
            },
          ],
          graphic: [
            {
              type: 'text',
              style: {
                text: '{a|Total}',
                rich: { a: { fontSize: 18 } },
              },
            },
          ],
        },
      }),
    });

    configure({ fontFamily: 'Inter, sans-serif' });
    const chart = new IChart(fakeContainer(), 'font-stub', stubData);
    const ec = chart.getEChartsInstance() as unknown as {
      setOption: ReturnType<typeof vi.fn>;
    };
    const option = ec.setOption.mock.calls[0][0] as {
      textStyle?: { fontFamily?: string };
      title?: { textStyle?: { fontFamily?: string } };
      legend?: { textStyle?: { fontFamily?: string } };
      series?: Array<{ label?: { fontFamily?: string }; emphasis?: { label?: { fontFamily?: string } } }>;
      graphic?: Array<{ style?: { fontFamily?: string; rich?: Record<string, { fontFamily?: string }> } }>;
    };

    expect(option.textStyle?.fontFamily).toBe('Inter, sans-serif');
    expect(option.title?.textStyle?.fontFamily).toBe('Inter, sans-serif');
    expect(option.legend?.textStyle?.fontFamily).toBe('Inter, sans-serif');
    expect(option.series?.[0]?.label?.fontFamily).toBe('Inter, sans-serif');
    expect(option.series?.[0]?.emphasis?.label?.fontFamily).toBe('Inter, sans-serif');
    expect(option.graphic?.[0]?.style?.fontFamily).toBe('Inter, sans-serif');
    expect(option.graphic?.[0]?.style?.rich?.a?.fontFamily).toBe('Inter, sans-serif');

    chart.dispose();
  });

  it('fills empty or undefined fontFamily fields instead of falling back to ECharts defaults', () => {
    registerAdapter('font-empty-stub', {
      validate: () => true,
      resolve: () => ({
        option: {
          series: [
            {
              type: 'line',
              data: [1, 2, 3],
              label: { show: true, fontFamily: undefined as unknown as string },
              emphasis: { label: { show: true, fontFamily: '' } },
            },
          ],
        },
      }),
    });

    configure({ fontFamily: 'Inter, sans-serif' });
    const chart = new IChart(fakeContainer(), 'font-empty-stub', stubData);
    const ec = chart.getEChartsInstance() as unknown as {
      setOption: ReturnType<typeof vi.fn>;
    };
    const option = ec.setOption.mock.calls[0][0] as {
      series?: Array<{ label?: { fontFamily?: string }; emphasis?: { label?: { fontFamily?: string } } }>;
    };

    expect(option.series?.[0]?.label?.fontFamily).toBe('Inter, sans-serif');
    expect(option.series?.[0]?.emphasis?.label?.fontFamily).toBe('Inter, sans-serif');
    chart.dispose();
  });
});

// ---------------------------------------------------------------------------
// consistentColors name lease — dispose recycles palette slots so the next
// chart restarts at palette[0] WITHOUT depending on pruneDetachedCharts. This
// is the P2 "no drift without a sweep" guarantee, exercised end-to-end through
// the real engine + resolver (not just the PaletteRegistry unit).
// ---------------------------------------------------------------------------

describe('IChart engine — consistentColors dispose-release recycle', () => {
  /** Adapter that resolves colors for `data.names` and records the result. */
  const captured: string[][] = [];

  beforeEach(() => {
    captured.length = 0;
    registerAdapter('color-lease-stub', {
      validate: () => true,
      resolve: (data, options) => {
        const names = (data as unknown as { names: string[] }).names ?? [];
        captured.push(resolveColors(names, options as ChartOptions));
        return { option: { series: [] } };
      },
    });
    resetConfiguration();
    switchTheme('light');
    resetColorMap();
    configure({ consistentColors: true });
  });

  function chartWith(names: string[]): IChart {
    return new IChart(
      fakeContainer(),
      'color-lease-stub',
      { names } as unknown as ChartData,
    );
  }

  it('recycles a disposed chart\u2019s slots so the next chart restarts at palette[0] (no prune call)', () => {
    const a = chartWith(['lease-X', 'lease-Y']);
    expect(captured[0]).toEqual(['#3b82f6', '#10b981']); // palette[0], [1]

    a.dispose(); // releases lease-X / lease-Y; slots recycled

    // No pruneDetachedCharts(), no switchTheme() — just a fresh chart.
    const b = chartWith(['lease-P', 'lease-Q']);
    expect(captured[1]).toEqual(['#3b82f6', '#10b981']); // restarts, no drift
    b.dispose();
  });

  it('keeps accumulating across charts that are still alive (live charts retain their colors)', () => {
    const a = chartWith(['live-A', 'live-B']);
    expect(captured[0]).toEqual(['#3b82f6', '#10b981']);

    // a is NOT disposed — its names are still leased, so b continues the
    // palette exactly like the pre-refactor behavior.
    const b = chartWith(['live-C', 'live-D']);
    expect(captured[1]).toEqual(['#f59e0b', '#ef4444']); // palette[2], [3]

    a.dispose();
    b.dispose();
  });

  it('recycles a palette slot claimed during a failed initial render', () => {
    registerAdapter('failed-color-lease-stub', {
      validate: () => true,
      resolve: (_data, options) => {
        resolveColors(['failed-lease'], options);
        throw new Error('initial resolve failure');
      },
    });
    expect(() => createChart(fakeContainer(), 'failed-color-lease-stub', stubData))
      .toThrow('initial resolve failure');

    const chart = chartWith(['healthy-lease']);
    expect(captured[0]).toEqual(['#3b82f6']);
    chart.dispose();
  });
});

describe('IChart engine — configured global theme fallback', () => {
  it('initializes charts without options.theme using configure({ theme }).name', () => {
    configure({
      theme: {
        name: 'core-config-theme',
        palette: ['#22d3ee', '#818cf8'],
      },
    });

    const chart = new IChart(fakeContainer(), 'observed-stub', stubData);
    const initMock = vi.mocked(echarts.init);
    const lastCall = initMock.mock.calls[initMock.mock.calls.length - 1] ?? [];
    const [, themeName] = lastCall;
    expect(themeName).toBe('core-config-theme');
    chart.dispose();
  });
});

// ---------------------------------------------------------------------------
// highlight() / unhighlight() — thin wrappers over ECharts dispatchAction
// used for cross-chart hover linkage. We assert payload normalization (string
// shorthand → { name }, object pass-through, empty unhighlight = clear all)
// and the post-dispose no-op guard.
// ---------------------------------------------------------------------------

describe('IChart engine — highlight / unhighlight', () => {
  function dispatchMock(chart: IChart): ReturnType<typeof vi.fn> {
    return (
      chart.getEChartsInstance() as unknown as {
        dispatchAction: ReturnType<typeof vi.fn>;
      }
    ).dispatchAction;
  }

  it('highlight(string) dispatches a highlight action with { name }', () => {
    const chart = new IChart(fakeContainer(), 'observed-stub', stubData);
    chart.highlight('Premium');
    expect(dispatchMock(chart)).toHaveBeenCalledWith({
      type: 'highlight',
      name: 'Premium',
    });
    chart.dispose();
  });

  it('highlight(object) passes the selector fields through unchanged', () => {
    const chart = new IChart(fakeContainer(), 'observed-stub', stubData);
    chart.highlight({ seriesIndex: 0, dataIndex: 2 });
    expect(dispatchMock(chart)).toHaveBeenCalledWith({
      type: 'highlight',
      seriesIndex: 0,
      dataIndex: 2,
    });
    chart.dispose();
  });

  it('unhighlight() with no target dispatches a bare downplay (clear all)', () => {
    const chart = new IChart(fakeContainer(), 'observed-stub', stubData);
    chart.unhighlight();
    expect(dispatchMock(chart)).toHaveBeenCalledWith({ type: 'downplay' });
    chart.dispose();
  });

  it('is a no-op after dispose (never throws, never dispatches)', () => {
    const chart = new IChart(fakeContainer(), 'observed-stub', stubData);
    const dispatch = dispatchMock(chart);
    chart.dispose();
    dispatch.mockClear();
    expect(() => chart.highlight('Premium')).not.toThrow();
    expect(() => chart.unhighlight()).not.toThrow();
    expect(dispatch).not.toHaveBeenCalled();
  });
});

// ---------------------------------------------------------------------------
// Theme changes through the data and options methods must reach the live ECharts instance.
//
// `theme` is instance state (init / setTheme), not just an adapter option.
// Before the fix, `chart.setData(data, { options: { theme } })` repainted the series with
// the new palette while the axis / title / tooltip chrome kept the old theme.
// ---------------------------------------------------------------------------

describe('IChart engine — theme changes via data and options methods', () => {
  const ecOf = (chart: IChart): { setTheme: ReturnType<typeof vi.fn>; clear: ReturnType<typeof vi.fn> } =>
    chart.getEChartsInstance() as unknown as {
      setTheme: ReturnType<typeof vi.fn>;
      clear: ReturnType<typeof vi.fn>;
    };

  it('applies `theme` from setData() to the live ECharts instance', () => {
    const chart = new IChart(fakeContainer(), 'observed-stub', stubData);
    const ec = ecOf(chart);
    expect(ec.setTheme).not.toHaveBeenCalled();

    chart.setData(stubData, { options: { theme: 'dark' } as ChartOptions });

    expect(ec.setTheme).toHaveBeenCalledTimes(1);
    expect(ec.setTheme).toHaveBeenCalledWith('dark');
    chart.dispose();
  });

  it('is a no-op when setData() repeats the theme the instance already uses', () => {
    const chart = new IChart(fakeContainer(), 'observed-stub', stubData, {
      theme: 'dark',
    } as ChartOptions);
    const ec = ecOf(chart);

    chart.setData(stubData, { options: { theme: 'dark' } as ChartOptions });

    // init() already installed 'dark'; no redundant setTheme.
    expect(ec.setTheme).not.toHaveBeenCalled();
    chart.dispose();
  });

  it('reverts to the active theme when setData() clears `theme`', () => {
    switchTheme('light');
    const chart = new IChart(fakeContainer(), 'observed-stub', stubData, {
      theme: 'dark',
    } as ChartOptions);
    const ec = ecOf(chart);

    chart.setData(stubData, { options: { theme: undefined } as ChartOptions });

    expect(ec.setTheme).toHaveBeenCalledWith('light');
    chart.dispose();
  });

  it('clears before repainting for clearOnThemeChange adapters', () => {
    registerAdapter('clear-update-stub', {
      validate: () => true,
      clearOnThemeChange: true,
      resolve: () => ({ option: { series: [] } }),
    });
    const chart = new IChart(fakeContainer(), 'clear-update-stub', stubData);
    const ec = ecOf(chart);

    chart.updateOptions({ theme: 'dark' } as ChartOptions);

    expect(ec.clear).toHaveBeenCalledTimes(1);
    expect(ec.setTheme).toHaveBeenCalledWith('dark');
    chart.dispose();
  });
});

// ---------------------------------------------------------------------------
// Per-chart theme precedence.
//
// `options.theme` (and `chart.setTheme()`) pins a chart: global switches —
// `switchTheme()`, `configure({ theme })`, DOM attribute sync — must not
// repaint it. `switchTheme(name, { force: true })` is the escape hatch.
// ---------------------------------------------------------------------------

describe('IChart engine — per-chart theme precedence', () => {
  const seenThemes: Array<string | undefined> = [];

  beforeEach(() => {
    seenThemes.length = 0;
    registerAdapter('theme-precedence-stub', {
      validate: () => true,
      resolve: (_data, options) => {
        seenThemes.push(options.theme);
        return { option: { series: [] } };
      },
    });
  });

  const lastTheme = (): string | undefined =>
    seenThemes[seenThemes.length - 1];

  it('keeps an explicit options.theme across switchTheme()', () => {
    const chart = new IChart(
      fakeContainer(),
      'theme-precedence-stub',
      stubData,
      { theme: 'dark' } as ChartOptions,
    );

    switchTheme('light');

    expect(lastTheme()).toBe('dark');
    expect(chart.getTheme().name).toBe('dark');
    chart.dispose();
  });

  it('keeps an explicit options.theme across configure({ theme })', () => {
    const chart = new IChart(
      fakeContainer(),
      'theme-precedence-stub',
      stubData,
      { theme: 'dark' } as ChartOptions,
    );

    configure({ theme: { name: 'precedence-cfg', palette: ['#111111'] } });

    expect(lastTheme()).toBe('dark');
    expect(chart.getTheme().name).toBe('dark');
    chart.dispose();
  });

  it('switchTheme(..., { force: true }) overrides the pinned theme', () => {
    const chart = new IChart(
      fakeContainer(),
      'theme-precedence-stub',
      stubData,
      { theme: 'dark' } as ChartOptions,
    );

    switchTheme('light', { force: true });
    expect(lastTheme()).toBe('light');
    expect(chart.getTheme().name).toBe('light');

    // The force pass drops the pin, so the chart follows the next switch.
    switchTheme('dark');
    expect(lastTheme()).toBe('dark');
    chart.dispose();
  });

  it('unpinned charts follow switchTheme() and keep options.theme injected', () => {
    const chart = new IChart(
      fakeContainer(),
      'theme-precedence-stub',
      stubData,
    );
    expect(lastTheme()).toBeUndefined();

    switchTheme('dark');

    // Custom adapters that read `options.theme` still see the active theme.
    expect(lastTheme()).toBe('dark');
    expect(chart.getTheme().name).toBe('dark');
    chart.dispose();
  });

  it('setTheme() pins the chart for later global switches', () => {
    const chart = new IChart(
      fakeContainer(),
      'theme-precedence-stub',
      stubData,
    );

    chart.setTheme('dark');
    switchTheme('light');

    expect(lastTheme()).toBe('dark');
    chart.dispose();
  });

  it('updateOptions({ theme: undefined }) unpins and falls back to the active theme', () => {
    switchTheme('light');
    const chart = new IChart(
      fakeContainer(),
      'theme-precedence-stub',
      stubData,
      { theme: 'dark' } as ChartOptions,
    );

    chart.setData(stubData, { options: { theme: undefined } as ChartOptions });
    expect(lastTheme()).toBeUndefined();

    switchTheme('dark');
    expect(lastTheme()).toBe('dark');
    chart.dispose();
  });

  it('clearTheme() unpins and falls back to the active theme', () => {
    switchTheme('light');
    const chart = new IChart(
      fakeContainer(),
      'theme-precedence-stub',
      stubData,
      { theme: 'dark' } as ChartOptions,
    );

    chart.clearTheme();
    expect(lastTheme()).toBeUndefined();

    switchTheme('dark');
    expect(lastTheme()).toBe('dark');
    chart.dispose();
  });
});

// ---------------------------------------------------------------------------
// Unknown theme names must not mix two themes (ECharts' built-in fallback +
// the icharts palette). They resolve to the active theme and warn once.
// ---------------------------------------------------------------------------

describe('IChart engine — unknown theme names', () => {
  it('renders an unregistered explicit theme with the active theme', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    switchTheme('dark');
    try {
      const chart = new IChart(
        fakeContainer(),
        'observed-stub',
        stubData,
        { theme: 'not-a-registered-theme' } as ChartOptions,
      );

      const initMock = vi.mocked(echarts.init);
      expect(initMock.mock.lastCall?.[1]).toBe('dark');
      expect(chart.getTheme().name).toBe('dark');
      expect(warn).toHaveBeenCalledTimes(1);
      chart.dispose();
    } finally {
      warn.mockRestore();
      switchTheme('light');
    }
  });
});
