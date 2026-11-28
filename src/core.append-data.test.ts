import { describe, expect, it, vi } from 'vitest';
import { createChart } from './api.js';

vi.mock('echarts', async (importOriginal) => {
  const actual = await importOriginal<typeof import('echarts')>();
  return {
    ...actual,
    getInstanceByDom: () => undefined,
    init: (_container: HTMLElement, theme: string) =>
      actual.init(null, theme, { renderer: 'svg', ssr: true, width: 640, height: 320 }),
  };
});

describe('appendData()', () => {
  it.each(['line', 'area', 'bar'] as const)('appends, aligns, and trims %s data', (type) => {
    const initial = {
      categories: ['A', 'B'],
      series: [{ name: 'CPU', data: [10, 20] }, { name: 'Memory', data: [30] }],
    };
    const chart = createChart({} as HTMLElement, type, initial);
    const ec = chart.getEChartsInstance();
    const snapshot = () => {
      const { xAxis, series } = ec.getOption() as {
        xAxis: { data: string[] }[];
        series: { name: string; data: (number | null | { value: number | null })[] }[];
      };
      return {
        categories: xAxis[0].data,
        series: series.map(({ name, data }) => ({
          name,
          data: data.map((item) => item !== null && typeof item === 'object' ? item.value : item),
        })),
      };
    };
    try {
      chart.appendData({
        categories: ['C', 'D'],
        series: [{ name: 'Memory', data: [31, 32] }, { name: 'CPU', data: [21, 22] }],
      }, { maxPoints: 3 });
      expect(snapshot()).toEqual({
        categories: ['B', 'C', 'D'],
        series: [{ name: 'CPU', data: [20, 21, 22] }, { name: 'Memory', data: [null, 31, 32] }],
      });

      chart.appendData({ categories: ['E'], series: [{ name: 'CPU', data: [23] }] });
      chart.resize();
      chart.setTheme('dark');
      expect(snapshot()).toMatchObject({
        categories: ['B', 'C', 'D', 'E'],
        series: [{ data: [20, 21, 22, 23] }, { data: [null, 31, 32, null] }],
      });
      expect(initial.categories).toEqual(['A', 'B']);
      expect(initial.series.map(({ data }) => data)).toEqual([[10, 20], [30]]);

      chart.setData(initial);
      chart.appendData({
        categories: ['F', 'G', 'H'],
        series: [{ name: 'CPU', data: [24, null, 26] }],
      }, { maxPoints: 2 });
      expect(snapshot()).toMatchObject({
        categories: ['G', 'H'],
        series: [{ data: [null, 26] }, { data: [null, null] }],
      });
    } finally {
      chart.dispose();
    }
  });

  it('rejects invalid batches and limits before rendering or changing the base frame', () => {
    const chart = createChart({} as HTMLElement, 'line', {
      categories: ['A'], series: [{ name: 'CPU', data: [10] }],
    });
    const ec = chart.getEChartsInstance();
    const setOption = vi.spyOn(ec, 'setOption');
    try {
      const batch = { categories: ['B'], series: [{ name: 'CPU', data: [20] }] };
      expect(() => chart.appendData(batch, { maxPoints: 0 })).toThrow(RangeError);
      expect(() => chart.appendData({ ...batch, series: [{ name: 'Unknown', data: [20] }] })).toThrow(TypeError);
      expect(() => chart.appendData({ ...batch, series: [{ name: 'CPU', data: [] }] })).toThrow(TypeError);
      expect(() => chart.appendData({ ...batch, series: [...batch.series, ...batch.series] })).toThrow(TypeError);
      expect(() => chart.patchData(batch)).toThrow(/does not support patchData/);
      expect(setOption).not.toHaveBeenCalled();

      chart.appendData(batch);
      expect(ec.getOption()).toMatchObject({
        xAxis: [{ data: ['A', 'B'] }], series: [{ data: [10, 20] }],
      });
    } finally {
      chart.dispose();
    }
  });

  it('rejects appends to bar race snapshots', () => {
    const data = { categories: ['A'], series: [{ name: 'Rank', data: [10] }] };
    const chart = createChart({} as HTMLElement, 'bar', data, { variant: 'race' });
    try {
      expect(() => chart.appendData(data)).toThrow(/ranked snapshots/);
      expect(() => chart.setData(data)).not.toThrow();
    } finally {
      chart.dispose();
    }
  });

  it('advances the 60-second race window and preserves identities through trimming', () => {
    const start = Date.UTC(2026, 0, 1);
    const timeAxis = (now: number) => ({ type: 'time' as const, min: now - 60_000, max: now });
    const chart = createChart({} as HTMLElement, 'line', {
      categories: [start, start + 200], series: [{ name: 'CPU', data: [10, 20] }],
    }, { variant: 'race', xAxis: timeAxis(start + 200) });
    const ec = chart.getEChartsInstance();
    const getSeries = () => (ec as unknown as {
      getModel(): { getSeriesByIndex(index: number): { getData(): { getId(index: number): string } } };
    }).getModel().getSeriesByIndex(0);
    const series = getSeries();
    const retainedId = series.getData().getId(1);
    const clock = vi.spyOn(performance, 'now').mockReturnValue(1_000);
    try {
      chart.appendData({ categories: [start + 400], series: [{ name: 'CPU', data: [30] }] }, {
        maxPoints: 3,
        options: { xAxis: timeAxis(start + 400) },
      });
      clock.mockReturnValue(1_100);
      chart.updateOptions({ title: 'CPU telemetry' });
      clock.mockReturnValue(1_200);
      chart.appendData({ categories: [start + 600], series: [{ name: 'CPU', data: [30] }] }, {
        maxPoints: 3,
        options: { xAxis: timeAxis(start + 600) },
      });
      expect(getSeries()).toBe(series);
      expect(series.getData().getId(0)).toBe(retainedId);
      expect(ec.getOption()).toMatchObject({
        xAxis: [timeAxis(start + 600)],
        animationDurationUpdate: 200,
        series: [{
          data: [[start + 200, 20], [start + 400, 30], [start + 600, 30]],
          endLabel: { show: true, valueAnimation: true },
        }],
      });
    } finally {
      clock.mockRestore();
      chart.dispose();
    }
  });
});
