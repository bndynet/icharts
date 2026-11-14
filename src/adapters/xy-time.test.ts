import { init, type EChartsOption } from 'echarts';
import { describe, expect, it } from 'vitest';
import type { AreaChartOptions, BarChartOptions, LineChartOptions, XYData } from '../types.js';
import { resolveEChartsOption } from './index.js';

const first = Date.UTC(2026, 10, 25);
const last = Date.UTC(2026, 10, 29);
const day = 86_400_000;
const numericTime = {
  categories: [first / 1000, (first + day) / 1000, last],
  series: [{ name: 'Revenue', data: [5, 8, 13] }],
};
const types = ['line', 'area', 'bar'] as const;

function resolveXYOption(
  type: (typeof types)[number],
  data: XYData,
  options: LineChartOptions | AreaChartOptions | BarChartOptions,
) {
  return resolveEChartsOption(type, data, options);
}

function getTimeValues(option: Record<string, unknown>): Array<[number, number]> {
  type TimePoint = [number, number];
  const [series] = option.series as [{ data: Array<TimePoint | { value: TimePoint }> }];
  return series.data.map((point) => Array.isArray(point) ? point : point.value);
}

describe('XY time coordinates', () => {
  it.each(types)('normalizes seconds and preserves sparse timestamps in %s', (type) => {
    const { option } = resolveXYOption(type, numericTime, {});
    expect(option.xAxis).toEqual([expect.objectContaining({ type: 'time' })]);
    expect(getTimeValues(option)).toEqual([[first, 5], [first + day, 8], [last, 13]]);
  });

  it.each(types)('uses a hidden continuous axis for %s sparklines', (type) => {
    const { option } = resolveXYOption(type, numericTime, { variant: 'spark' });
    expect(option.xAxis).toEqual([expect.objectContaining({ type: 'time', show: false })]);
    expect(getTimeValues(option)).toEqual([[first, 5], [first + day, 8], [last, 13]]);
  });

  it('detects ISO strings and uses real time spacing, fractional seconds, and minute offsets', () => {
    const categories = [
      '2026-11-25T00:00:00.123Z',
      '2026-11-26T05:30:00.123+05:30',
      '2026-11-28T20:30:00.123-03:30',
    ];
    const timestamps = [first + 123, first + day + 123, last + 123];
    const { option } = resolveXYOption(
      'line',
      { categories, series: numericTime.series },
      { animation: false },
    );
    expect(option.xAxis).toEqual([expect.objectContaining({ type: 'time' })]);
    expect(option.series).toEqual([expect.objectContaining({
      data: [[timestamps[0], 5], [timestamps[1], 8], [timestamps[2], 13]],
    })]);

    const chart = init(null, undefined, { renderer: 'svg', ssr: true, width: 640, height: 320 });
    try {
      chart.setOption(option as EChartsOption);
      const x = timestamps.map((timestamp) => chart.convertToPixel({ xAxisIndex: 0 }, timestamp) as number);
      expect(x[0]).toBeLessThan(x[1]);
      expect((x[2] - x[1]) / (x[1] - x[0])).toBeCloseTo(3);
    } finally {
      chart.dispose();
    }
  });

  it('keeps local date-only coordinates on the same calendar day', () => {
    const { option } = resolveXYOption(
      'line',
      { categories: ['2026-11-25', '2026/11/26 09:00'], series: [{ name: 'A', data: [1, 2] }] },
      {},
    );
    expect(option.series).toEqual([expect.objectContaining({
      data: [[new Date(2026, 10, 25).getTime(), 1], [new Date(2026, 10, 26, 9).getTime(), 2]],
    })]);
  });

  it('normalizes the race pin and explicit min/max using the same coordinates', () => {
    const { option: race } = resolveXYOption('line', numericTime, { variant: 'race' });
    expect(race.xAxis).toEqual([expect.objectContaining({ type: 'time', min: first })]);

    const { option: pinned } = resolveXYOption('line', numericTime, {
      variant: 'race',
      xAxis: { min: first / 1000, max: '2026-11-29T05:30:00+05:30' },
    });
    expect(pinned.xAxis).toEqual([expect.objectContaining({ min: first, max: last })]);

    const { option: sentinel } = resolveXYOption('line', numericTime, {
      variant: 'race',
      xAxis: { min: 'dataMin', max: 'dataMax' },
    });
    expect(sentinel.xAxis).toEqual([expect.objectContaining({ min: 'dataMin', max: 'dataMax' })]);
  });

  it('uses time units for X zoom bounds only', () => {
    const date = new Date(last);
    const { option } = resolveXYOption('bar', numericTime, {
      dataZoom: [
        { type: 'inside', xAxisIndex: [0], startValue: first / 1000, endValue: '2026-11-29T05:30:00+05:30' },
        { type: 'inside', startValue: first / 1000, endValue: date },
        { type: 'inside', yAxisIndex: 0, startValue: first / 1000 },
      ],
    });
    expect(option.dataZoom).toEqual([
      { type: 'inside', xAxisIndex: [0], startValue: first, endValue: last },
      { type: 'inside', startValue: first, endValue: date },
      { type: 'inside', yAxisIndex: 0, startValue: first / 1000 },
    ]);
  });

  it('formats the time-axis label, cursor, and tooltip from the rendered milliseconds', () => {
    const { option } = resolveXYOption('line', numericTime, {
      xAxis: { dateFormat: 'YYYY', cursorFormat: 'YYYY' },
      tooltip: { dateFormat: 'YYYY' },
    });
    const [{ axisLabel, axisPointer }] = option.xAxis as [{
      axisLabel: { formatter: (value: number) => string };
      axisPointer: { label: { formatter: (params: { value: number }) => string } };
    }];
    const [line] = option.series as [{ data: [number, number][] }];
    const time = line.data[0][0];
    const tooltip = option.tooltip as { formatter: (params: unknown) => string };

    expect(axisLabel.formatter(time)).toBe('2026');
    expect(axisPointer.label.formatter({ value: time })).toBe('2026');
    expect(tooltip.formatter([{ seriesName: 'Revenue', value: line.data[0] }])).toContain('2026');
  });

  it('preserves explicit numeric and category axes', () => {
    const { option: numeric } = resolveXYOption('line', numericTime, {
      xAxis: { type: 'value', min: first / 1000 },
    });
    expect(numeric.xAxis).toEqual([expect.objectContaining({ type: 'value', min: first / 1000 })]);
    expect(numeric.series).toEqual([expect.objectContaining({
      data: [[first / 1000, 5], [(first + day) / 1000, 8], [last, 13]],
    })]);

    const categories = ['2026-11-25T00:00:00.123Z', '2026-11-29T00:00:00.123Z'];
    const { option: category } = resolveXYOption(
      'line',
      { categories, series: [{ name: 'A', data: [3, 9] }] },
      { xAxis: { type: 'category' } },
    );
    expect(category.xAxis).toEqual([expect.objectContaining({ type: 'category', data: categories })]);
    expect(category.series).toEqual([expect.objectContaining({ data: [3, 9] })]);
  });
});
