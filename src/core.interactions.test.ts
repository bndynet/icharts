import { describe, expect, it, vi } from 'vitest';
import { createChart } from './api.js';
import { registerAdapter } from './adapters/index.js';
import { switchTheme } from './themes/index.js';
import type { IChartInstance } from './types.js';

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
  categories: [0, 10, 20, 30, 40],
  series: [
    { name: 'Revenue', data: [2, 4, 3, 5, 8] },
    { name: 'Costs', data: [1, 2, 4, 6, 9] },
  ],
};

function interact(chart: IChartInstance<'line'>): void {
  const ec = chart.getEChartsInstance();
  ec.dispatchAction({ type: 'legendToggleSelect', name: 'Costs' });
  ec.dispatchAction({ type: 'dataZoom', dataZoomIndex: 0, start: 25, end: 75 });
}

function legendSelected(chart: IChartInstance<'line'>) {
  return (chart.getEChartsInstance().getOption().legend as Array<{ selected: Record<string, boolean> }>)[0].selected;
}

function zooms(chart: IChartInstance<'line'>) {
  return chart.getEChartsInstance().getOption().dataZoom as Array<{
    start: number; end: number; startValue: number; endValue: number;
  }>;
}

describe('IChart native interactions', () => {
  const renderPaths: [string, (chart: IChartInstance<'line'>) => void][] = [
    ['resize', (chart) => chart.resize()],
    ['data refresh', (chart) => chart.setData({ ...data })],
    ['data append', (chart) => chart.appendData({ categories: [50], series: [] })],
    ['local theme changes', (chart) => chart.setTheme('dark')],
    ['global theme changes', () => switchTheme('dark')],
  ];

  it.each(renderPaths)('keeps native zoom and legend visibility during %s', (_description, redraw) => {
    switchTheme('light');
    const chart = createChart({} as HTMLElement, 'line', data, { dataZoom: true });
    try {
      interact(chart);
      redraw(chart);
      expect(legendSelected(chart).Costs).toBe(false);
      expect(zooms(chart).slice(0, 2)).toEqual([
        expect.objectContaining({ start: 25, end: 75 }),
        expect.objectContaining({ start: 25, end: 75 }),
      ]);
      expect(zooms(chart)[2]).toMatchObject({ start: 0, end: 100 });
    } finally {
      chart.dispose();
      switchTheme('light');
    }
  });

  it('retains absolute zoom value bounds when the data domain grows', () => {
    const chart = createChart({} as HTMLElement, 'line', data, { xAxis: { type: 'value' }, dataZoom: true });
    try {
      chart.getEChartsInstance().dispatchAction({ type: 'dataZoom', dataZoomIndex: 0, startValue: 10, endValue: 30 });
      chart.setData({
        categories: [...data.categories, 50, 60, 70],
        series: data.series.map((series) => ({ ...series, data: [...series.data, 5, 6, 7] })),
      });
      expect(zooms(chart).slice(0, 2)).toEqual([
        expect.objectContaining({ startValue: 10, endValue: 30 }),
        expect.objectContaining({ startValue: 10, endValue: 30 }),
      ]);
    } finally {
      chart.dispose();
    }
  });

  it('keeps authored value bounds even when a smaller domain temporarily clips them', () => {
    const chart = createChart({} as HTMLElement, 'line', data, {
      xAxis: { type: 'value' },
      dataZoom: { type: 'inside', xAxisIndex: 0, endValue: 80 },
    });
    try {
      expect(zooms(chart)[0].endValue).toBe(40);
      chart.setData({
        categories: [...data.categories, 50, 60, 70],
        series: data.series.map((series) => ({ ...series, data: [...series.data, 5, 6, 7] })),
      });
      expect(zooms(chart)[0].endValue).toBe(70);
    } finally {
      chart.dispose();
    }
  });

  it('resets the zoom when its axis changes type', () => {
    const chart = createChart({} as HTMLElement, 'line', data, { xAxis: { type: 'value' }, dataZoom: true });
    try {
      chart.getEChartsInstance().dispatchAction({ type: 'dataZoom', dataZoomIndex: 0, startValue: 10, endValue: 30 });
      chart.updateOptions({ xAxis: { type: 'category' } });
      expect(zooms(chart)[0]).toMatchObject({ start: 0, end: 100 });
    } finally {
      chart.dispose();
    }
  });

  it('keeps native visibility separate from the independent custom legend', () => {
    const chart = createChart({} as HTMLElement, 'line', data, { dataZoom: true });
    try {
      interact(chart);
      chart.updateOptions({ legend: { selection: {} } });
      expect(legendSelected(chart).Costs).toBe(true);
      chart.updateOptions({ legend: { selection: undefined } });
      expect(legendSelected(chart).Costs).not.toBe(false);
    } finally {
      chart.dispose();
    }
  });

  it.each(['default', 'race'] as const)('honors explicit overrides and removals for %s lines', (variant) => {
    const chart = createChart({} as HTMLElement, 'line', data, {
      variant,
      dataZoom: { type: 'inside', xAxisIndex: 0 },
      echarts: { legend: { selected: { Revenue: true, Costs: true } } },
    });
    try {
      interact(chart);
      chart.updateOptions({
        dataZoom: { type: 'inside', xAxisIndex: 0, start: 0, end: 50 },
        echarts: { legend: { selected: { Revenue: false } } },
      });
      expect(zooms(chart)[0]).toMatchObject({ start: 0, end: 50 });
      expect(legendSelected(chart).Revenue).toBe(false);
      expect(legendSelected(chart).Costs).not.toBe(false);

      chart.updateOptions({ echarts: undefined, dataZoom: false });
      expect(zooms(chart) ?? []).toHaveLength(0);
      expect(legendSelected(chart).Revenue).not.toBe(false);
      chart.updateOptions({ dataZoom: { type: 'inside', xAxisIndex: 0 } });
      expect(zooms(chart)[0]).toMatchObject({ start: 0, end: 100 });
    } finally {
      chart.dispose();
    }
  });

  it('does not copy the full chart option during redraw', () => {
    const chart = createChart({} as HTMLElement, 'line', data, { dataZoom: true });
    try {
      const getOption = vi.spyOn(chart.getEChartsInstance(), 'getOption');
      interact(chart);
      chart.setData(data);
      chart.resize();
      expect(getOption).not.toHaveBeenCalled();
    } finally {
      chart.dispose();
    }
  });

  it('still runs custom adapter lifecycle hooks on resize', () => {
    const cleanup = vi.fn();
    const onInit = vi.fn(() => cleanup);
    const resolve = vi.fn(() => ({ option: { series: [] }, onInit }));
    registerAdapter('native-interaction-custom', { validate: () => true, resolve });
    const chart = createChart({} as HTMLElement, 'native-interaction-custom', data);
    try {
      chart.resize();
      expect(resolve).toHaveBeenCalledTimes(2);
      expect(onInit).toHaveBeenCalledTimes(2);
      expect(cleanup).toHaveBeenCalledOnce();
    } finally {
      chart.dispose();
    }
  });
});
