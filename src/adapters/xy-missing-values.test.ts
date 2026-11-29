import { init, type EChartsType } from 'echarts';
import { describe, expect, it, vi } from 'vitest';
import type { AreaChartOptions, BarChartOptions, LineChartOptions, LineData } from '../types.js';
import { buildAxisTooltipContext, buildTooltip, formatAxisTooltipSyncHtml } from './common/index.js';
import { resolveEChartsOption } from './index.js';

const color = '#b14242';
const data: LineData = {
  categories: ['2026-11-01', '2026-11-02', '2026-11-03', '2026-11-05', '2026-11-08'],
  series: [{ name: 'Revenue', data: [3, 4, null, 0, 7] }],
};

function withChart(
  type: 'line' | 'area' | 'bar',
  options: LineChartOptions | AreaChartOptions | BarChartOptions,
  verify: (chart: EChartsType) => void,
): void {
  const chart = init(null, undefined, { renderer: 'svg', ssr: true, width: 640, height: 320 });
  try {
    chart.setOption(resolveEChartsOption(type, data, { colors: [color], animation: false, ...options }).option);
    verify(chart);
  } finally {
    chart.dispose();
  }
}

describe('explicit missing XY observations', () => {
  it.each(['line', 'area'] as const)('leaves a visible %s gap on a sparse time axis', (type) => {
    withChart(type, {}, (chart) => {
      const [series] = chart.getOption().series as { data: [number, number | null][] }[];
      expect(series.data).toHaveLength(5);
      expect(series.data.map(([, y]) => y)).toEqual([3, 4, null, 0, 7]);

      const svg = chart.renderToSVGString();
      const line = svg.match(new RegExp(`<path\\b[^>]*stroke="${color}"[^>]*>`))?.[0];
      const path = line?.match(/\bd="([^"]+)"/)?.[1];
      expect(path?.match(/M/g)).toHaveLength(2);
    });
  });

  it.each(['line', 'area'] as const)('joins the %s gap while preserving the null observation', (type) => {
    withChart(type, { series: { Revenue: { connectNulls: true } } }, (chart) => {
      const [series] = chart.getOption().series as { data: [number, number | null][] }[];
      expect(series.data.map(([, y]) => y)).toEqual([3, 4, null, 0, 7]);

      const svg = chart.renderToSVGString();
      const line = svg.match(new RegExp(`<path\\b[^>]*stroke="${color}"[^>]*>`))?.[0];
      const path = line?.match(/\bd="([^"]+)"/)?.[1];
      expect(path?.match(/M/g)).toHaveLength(1);
    });
  });

  it.each(['default', 'horizontal', 'race'] as const)('omits missing %s bars while keeping zero values', (variant) => {
    withChart('bar', { variant }, (chart) => {
      // The raw options retain null; ECharts' layout must also treat it as missing.
      const model = (chart as unknown as {
        getModel(): { getSeriesByIndex(index: number): { getData(): { count(): number; hasValue(index: number): boolean } } };
      }).getModel();
      const series = model.getSeriesByIndex(0).getData();
      expect(Array.from({ length: series.count() }, (_, index) => series.hasValue(index))).toEqual([
        true, true, false, true, true,
      ]);
    });
  });

  it('splits the band around a missing boundary observation', () => {
    const options: LineChartOptions = { bands: [{ between: ['Revenue', 'Cost'] }] };
    const { option } = resolveEChartsOption('line', {
      ...data,
      series: [...data.series, { name: 'Cost', data: [1, 2, 1, 2, 3] }],
    }, options);
    expect(option.series).toEqual([
      expect.objectContaining({ name: 'Revenue' }),
      expect.objectContaining({ name: 'Cost' }),
      expect.objectContaining({ type: 'custom', data: [0, 1] }),
    ]);
  });

  it('keeps missing axis tooltip values explicit and formats only observed values', () => {
    const date = Date.UTC(2026, 10, 3);
    const params = [
      { axisValue: date, seriesName: 'Revenue', value: [date, null] },
      { axisValue: date, seriesName: 'Cost', value: [date, 0] },
      { axisValue: date, seriesName: 'Orders', value: null },
    ];
    const formatValue = vi.fn((value: number | string) => String(value));
    const ctx = buildAxisTooltipContext(params, { formatValue }, true);
    expect(ctx.series.map(({ value, rawValue }) => [value, rawValue])).toEqual([
      [null, [date, null]], [0, [date, 0]], [null, null],
    ]);
    expect(formatAxisTooltipSyncHtml(params, { formatValue }, true)).toContain('Revenue: -<br/>Cost: 0<br/>Orders: -');
    expect(formatValue).toHaveBeenCalledExactlyOnceWith(0, 'Cost');

    const { valueFormatter } = buildTooltip({ tooltip: { formatValue } }) as {
      valueFormatter: (value: number | null) => string;
    };
    expect(valueFormatter(null)).toBe('-');
    expect(formatValue).toHaveBeenCalledTimes(1);
  });
});
