import { describe, expect, it, vi } from 'vitest';
import { createChart } from './api.js';
import { getThemeColors, registerTheme } from './themes/index.js';

// Exercise the browser entry's update logic against real ECharts without a
// canvas by using an SVG instance. This also exposes ECharts' merged option.
vi.mock('echarts', async (importOriginal) => {
  const actual = await importOriginal<typeof import('echarts')>();
  return {
    ...actual,
    getInstanceByDom: () => undefined,
    init: (_container: HTMLElement, theme: string) =>
      actual.init(null, theme, { renderer: 'svg', ssr: true, width: 640, height: 320 }),
  };
});

const data = {
  categories: [1, 2, 3],
  series: [{ name: 'Count', data: [7, 9, 8] }],
};

describe('race option updates', () => {
  it('restores automatic axis alignment and themed grid lines after clearing tick settings', () => {
    const chart = createChart({} as HTMLElement, 'line', data, {
      variant: 'race', animation: false, theme: 'dark',
      series: { Count: { yAxisIndex: 1 } },
      xAxis: { splitLine: true },
      yAxis: [{}, { interval: 2, inverse: true, splitLine: false }],
    });
    try {
      const ec = chart.getEChartsInstance();
      const setOption = vi.spyOn(ec, 'setOption');
      const gridColor = getThemeColors('dark').gridLine;
      expect(ec.getOption().xAxis).toMatchObject([{ splitLine: { show: true, lineStyle: { color: gridColor } } }]);
      expect(ec.getOption().yAxis).toMatchObject([{}, { interval: 2, inverse: true, splitLine: { show: false } }]);

      chart.updateOptions({ xAxis: {}, yAxis: [{}, {}] });
      expect(ec.getOption().xAxis).toMatchObject([{ splitLine: { show: false } }]);
      expect(ec.getOption().yAxis).toMatchObject([{}, { alignTicks: true, inverse: false, splitLine: { show: true } }]);
      expect((ec.getOption().yAxis as object[])[1]).not.toHaveProperty('interval');
      expect(ec.getOption().series).toMatchObject([{ yAxisIndex: 1 }]);
      expect(setOption.mock.lastCall?.[1]).toEqual({ notMerge: false, replaceMerge: ['yAxis'] });
    } finally {
      chart.dispose();
    }
  });

  it('restores bar race axis visibility and theme styling after clearing display switches', () => {
    const chart = createChart({} as HTMLElement, 'bar', data, {
      variant: 'race', animation: false, theme: 'dark',
      yAxis: { axisLine: true, axisTick: true, axisLabel: false },
    });
    try {
      const ec = chart.getEChartsInstance();
      const { axisLine, textSecondary } = getThemeColors('dark');
      expect(ec.getOption().yAxis).toMatchObject([{
        axisLine: { show: true, lineStyle: { color: axisLine } },
        axisTick: { show: true, lineStyle: { color: axisLine } },
        axisLabel: { show: false },
      }]);

      chart.updateOptions({ yAxis: {} });
      expect(ec.getOption().yAxis).toMatchObject([{
        axisLine: { show: false },
        axisTick: { show: false },
        axisLabel: { show: true, color: textSecondary },
      }]);
    } finally {
      chart.dispose();
    }
  });

  it('resets omitted line options during merged options and data updates', () => {
    const series = { Count: { connectNulls: true, step: 'middle' as const, sampling: 'lttb' as const, smooth: 0.6 } };
    const chart = createChart({} as HTMLElement, 'line', data, { variant: 'race', series });
    try {
      const ec = chart.getEChartsInstance();
      const setOption = vi.spyOn(ec, 'setOption');
      expect(ec.getOption().series).toMatchObject([{ connectNulls: true, step: 'middle', sampling: 'lttb', smooth: false }]);

      chart.updateOptions({ series: { Count: { smooth: 0.6 } } });
      expect(ec.getOption().series).toMatchObject([{ connectNulls: false, step: false, sampling: 'none', smooth: 0.6 }]);
      expect(setOption.mock.lastCall?.[1]).toBe(false);

      chart.updateOptions({ series });
      chart.appendData({ categories: [4], series: [{ name: 'Count', data: [10] }] }, {
        options: { series: undefined },
      });
      expect(ec.getOption().series).toMatchObject([
        { connectNulls: false, step: false, sampling: 'none', smooth: false, data: [7, 9, 8, 10] },
      ]);
      expect(setOption.mock.lastCall?.[1]).toBe(false);
    } finally {
      chart.dispose();
    }
  });

  it('themes fixed and statistical mark labels while preserving the line color and explicit label overrides', () => {
    const readings = [7, 9, 9];
    const chart = createChart({} as HTMLElement, 'line', {
      ...data, series: [{ name: 'Count', data: readings }],
    }, {
      variant: 'race', animation: false, theme: 'light', colors: ['#785da3'],
      series: { Count: { markLines: ['average', { yAxis: 8.125, name: 'Threshold label' }] } },
    });
    try {
      const ec = chart.getEChartsInstance();
      const expectMarkColors = (labelColor: string) => {
        const svg = ec.renderToSVGString();
        const labels = svg.match(/<text\b[^>]*>(Threshold label|8\.33)<\/text>/g) ?? [];
        expect(labels).toHaveLength(2);
        for (const label of labels) expect(label).toContain(`fill="${labelColor}"`);
        expect(svg.match(/<path\b[^>]*stroke="#785da3"[^>]*stroke-dasharray=/g)).toHaveLength(2);
      };

      expectMarkColors(getThemeColors('light').textPrimary);
      chart.setTheme('dark');
      expectMarkColors(getThemeColors('dark').textPrimary);

      chart.updateOptions({ echarts: { series: [{
        name: 'Count', type: 'line', data: readings,
        markLine: {
          symbol: ['none', 'none'], label: { color: '#16775d' },
          data: [{ type: 'average' }, { yAxis: 8.125, name: 'Threshold label', label: { formatter: '{b}' } }],
        },
      }] } });
      expectMarkColors('#16775d');
    } finally {
      chart.dispose();
    }
  });

  it('clears old mark lines during merged data and options updates', () => {
    const series = { Count: { markLines: [{ yAxis: 8.125, name: 'Live threshold' }] } };
    const chart = createChart({} as HTMLElement, 'line', data, {
      variant: 'race', animation: false, series,
    });
    try {
      const ec = chart.getEChartsInstance();
      const setOption = vi.spyOn(ec, 'setOption');
      const svg = () => ec.renderToSVGString();
      expect(svg()).toContain('Live threshold');

      chart.appendData({ categories: [4], series: [{ name: 'Count', data: [9] }] }, {
        options: { series: { Count: { markLines: [] } } },
      });
      expect(svg()).not.toContain('Live threshold');
      expect(setOption.mock.lastCall?.[1]).toBe(false);

      chart.updateOptions({ series });
      expect(svg()).toContain('Live threshold');
      chart.updateOptions({ series: { Count: {} } });
      expect(svg()).not.toContain('Live threshold');
      expect(setOption.mock.lastCall?.[1]).toBe(false);
    } finally {
      chart.dispose();
    }
  });

  it('moves a race series back to the primary axis when its secondary axis is removed', () => {
    const chart = createChart({} as HTMLElement, 'line', data, {
      variant: 'race',
      yAxis: [{ name: 'Primary' }, { name: 'Secondary', max: 20 }],
      series: { Count: { yAxisIndex: 1 } },
    });
    try {
      const ec = chart.getEChartsInstance();
      expect(ec.getOption().yAxis).toMatchObject([{ name: 'Primary' }, { name: 'Secondary', max: 20 }]);
      expect(ec.getOption().series).toMatchObject([{ yAxisIndex: 1 }]);

      const setOption = vi.spyOn(ec, 'setOption');
      chart.updateOptions({ yAxis: { name: 'Primary', max: 12 }, series: undefined });
      expect(ec.getOption().yAxis).toMatchObject([{ name: 'Primary', max: 12 }]);
      expect(ec.getOption().series).toMatchObject([{ yAxisIndex: 0 }]);
      expect(setOption.mock.lastCall?.[1]).toEqual({ notMerge: false, replaceMerge: ['grid', 'yAxis'] });
    } finally {
      chart.dispose();
    }
  });

  it('restores the theme background without replacing a live series', () => {
    const theme = 'race-background';
    registerTheme({ name: theme, colors: { background: '#182432' } });
    const chart = createChart({} as HTMLElement, 'line', data, {
      variant: 'race', theme, backgroundColor: '#abcdef',
    });
    try {
      const ec = chart.getEChartsInstance();
      const setOption = vi.spyOn(ec, 'setOption');
      expect(ec.getOption().backgroundColor).toBe('#abcdef');

      chart.updateOptions({ backgroundColor: 'transparent' });
      expect(ec.getOption().backgroundColor).toBe('transparent');

      chart.updateOptions({ backgroundColor: undefined });
      expect(ec.getOption().backgroundColor).toBe('#182432');
      expect(setOption.mock.lastCall?.[1]).toBe(false);

      chart.setTheme('dark');
      expect(ec.getOption().backgroundColor).toBe('transparent');
    } finally {
      chart.dispose();
    }
  });

  it.each(['line', 'bar'] as const)('resolves each %s race timing override before measured cadence', (type) => {
    const chart = createChart({} as HTMLElement, type, data, {
      variant: 'race',
      animationDuration: 110,
      animationDurationUpdate: 0,
      race: { frameDuration: 210 },
      echarts: { animationDuration: 120, animationDurationUpdate: 220 },
    });
    const clock = vi.spyOn(performance, 'now').mockReturnValue(1_000);
    try {
      const ec = chart.getEChartsInstance();
      const setOption = vi.spyOn(ec, 'setOption');
      expect(ec.getOption()).toMatchObject({ animationDuration: 120, animationDurationUpdate: 220 });
      if (type === 'bar') expect(ec.getOption()).toMatchObject({ yAxis: [{ animationDurationUpdate: 220 }] });

      chart.setData(data, { options: { echarts: undefined } });
      expect(ec.getOption()).toMatchObject({ animationDuration: 110, animationDurationUpdate: 210 });

      clock.mockReturnValue(1_320);
      chart.setData(data, { options: { race: undefined } });
      expect(ec.getOption().animationDurationUpdate).toBe(0);
      if (type === 'bar') expect(ec.getOption()).toMatchObject({ yAxis: [{ animationDurationUpdate: 0 }] });

      clock.mockReturnValue(1_640);
      chart.setData(data, { options: { animationDurationUpdate: undefined, animationDuration: undefined } });
      expect(ec.getOption()).toMatchObject({ animationDuration: 0, animationDurationUpdate: 320 });
      expect(setOption.mock.lastCall?.[1]).toBe(false);
      if (type === 'bar') expect(ec.getOption()).toMatchObject({ yAxis: [{ animationDurationUpdate: 300 }] });
    } finally {
      clock.mockRestore();
      chart.dispose();
    }
  });

  it('restores default animation after clearing the switch on a live race chart', () => {
    const chart = createChart({} as HTMLElement, 'line', data, { variant: 'race' });
    try {
      const ec = chart.getEChartsInstance();
      const defaultAnimation = ec.getOption().animation;
      chart.updateOptions({ animation: false });
      expect(ec.getOption().animation).toBe(false);

      chart.updateOptions({ animation: undefined });
      expect(ec.getOption().animation).toBe(defaultAnimation);
    } finally {
      chart.dispose();
    }
  });

  it.each(['line', 'bar'] as const)('clears removed %s components and preserves series models', (type) => {
    const chart = createChart({} as HTMLElement, type, data, {
      variant: 'race',
      title: 'Old title',
      dataZoom: { type: 'inside', xAxisIndex: 0 },
      toolbox: { feature: { restore: {} } },
      race: { frameDuration: 420 },
    });
    try {
      const ec = chart.getEChartsInstance();
      expect(ec.getOption()).toMatchObject({
        title: [expect.objectContaining({ text: 'Old title' })],
        dataZoom: [expect.objectContaining({ type: 'inside' })],
        toolbox: [expect.objectContaining({ feature: { restore: expect.any(Object) } })],
      });

      const getSeries = () => (ec as unknown as {
        getModel(): { getSeriesByIndex(index: number): object };
      }).getModel().getSeriesByIndex(0);
      const firstSeries = getSeries();
      const setOption = vi.spyOn(ec, 'setOption');

      chart.updateOptions({ title: undefined, dataZoom: false, toolbox: undefined });
      expect(ec.getOption()).toMatchObject({ title: [], dataZoom: [], toolbox: [] });
      expect(setOption.mock.lastCall?.[1]).toEqual({
        notMerge: false,
        replaceMerge: ['title', 'dataZoom', 'toolbox'],
      });
      expect(getSeries()).toBe(firstSeries);

      chart.setData({ ...data, series: [{ name: 'Count', data: [3, 1, 8] }] });
      expect(setOption.mock.lastCall?.[1]).toBe(false);
      expect(ec.getOption().animationDurationUpdate).toBe(420);
      expect(getSeries()).toBe(firstSeries);
    } finally {
      chart.dispose();
    }
  });

  it('resets removed settings inside the existing line race axes and tooltip', () => {
    const chart = createChart({} as HTMLElement, 'line', data, {
      variant: 'race',
      xAxis: { type: 'value', max: 40 },
      tooltip: { customHtml: async () => 'Old tooltip' },
    });
    try {
      const ec = chart.getEChartsInstance();
      expect(ec.getOption()).toMatchObject({
        xAxis: [expect.objectContaining({ max: 40 })],
        tooltip: [expect.objectContaining({ formatter: expect.any(Function) })],
        series: [expect.objectContaining({ endLabel: expect.objectContaining({ show: true }) })],
      });

      chart.updateOptions({
        xAxis: { type: 'value' },
        tooltip: undefined,
        race: { showValueLabel: false },
      });
      expect(ec.getOption()).toMatchObject({
        xAxis: [expect.not.objectContaining({ max: 40 })],
        tooltip: [expect.not.objectContaining({ formatter: expect.any(Function) })],
        series: [expect.objectContaining({ endLabel: expect.objectContaining({ show: false }) })],
      });
    } finally {
      chart.dispose();
    }
  });
});
