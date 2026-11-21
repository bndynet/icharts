import * as echarts from 'echarts';
import { describe, expect, it } from 'vitest';
import type { LineChartOptions, LineData } from '../types.js';
import { resolveLineOptions } from './line.js';

const bandColor = '#a34f2e';
const band = { between: ['Upper', 'Lower'] as [string, string], color: bandColor };

function withChart(
  data: LineData,
  options: LineChartOptions,
  verify: (chart: echarts.EChartsType) => void,
): void {
  const chart = echarts.init(null, undefined, { renderer: 'svg', ssr: true, width: 640, height: 320 });
  try {
    chart.setOption(resolveLineOptions(data, options).option);
    verify(chart);
  } finally {
    chart.dispose();
  }
}

function getBand(chart: echarts.EChartsType): InstanceType<typeof echarts.graphic.Polygon> {
  for (const element of chart.getZr().storage.getDisplayList(true)) {
    if (element instanceof echarts.graphic.Polygon && element.style.fill === bandColor) {
      return element;
    }
  }
  throw new Error('Expected a rendered band polygon');
}

describe('XY band coordinates', () => {
  const series = [
    { name: 'Upper', data: [8, 9, 10, 9, 8, 7] },
    { name: 'Lower', data: [2, 3, 4, 3, 2, 1] },
  ];

  it.each([
    { format: 'ISO dates', categories: ['2026-11-25T00:00:00.000Z', '2026-11-26T00:00:00.000Z', '2026-11-29T00:00:00.000Z'] },
    { format: 'Unix seconds', categories: [1795564800, 1795651200, 1795910400] },
  ])('keeps a time axis on the data range for $format', ({ categories }) => {
    const data = { categories, series: series.map((item) => ({ ...item, data: item.data.slice(0, 3) })) };
    withChart(data, { bands: [band] }, (chart) => {
      const points = getBand(chart).shape.points ?? [];
      expect(points[2][0] - points[0][0]).toBeGreaterThan(400);
      const first = chart.convertToPixel({ seriesIndex: 0 }, [Date.UTC(2026, 10, 25), 8]) as number[];
      const last = chart.convertToPixel({ seriesIndex: 0 }, [Date.UTC(2026, 10, 29), 10]) as number[];
      expect(points[0][0]).toBeCloseTo(first[0], 6);
      expect(points[0][1]).toBeCloseTo(first[1], 6);
      expect(points[2][0]).toBeCloseTo(last[0], 6);
      expect(points[2][1]).toBeCloseTo(last[1], 6);
    });
  });

  it('retains and clips the fill when zoom filters the original X range', () => {
    withChart({ categories: [0, 1, 2, 3, 4, 5], series }, {
      xAxis: { type: 'value' },
      dataZoom: [{ type: 'inside', xAxisIndex: 0, filterMode: 'filter', startValue: 2, endValue: 4 }],
      bands: [band],
    }, (chart) => {
      const polygon = getBand(chart);
      expect(polygon.shape.points).toHaveLength(12);
      expect(polygon.parent?.getClipPath()).toBeTruthy();
    });
  });

  it('uses ordinal positions for numeric category labels and the common right Y axis', () => {
    const categories = [2020, 2021, 2022, 2023, 2024, 2025];
    const data = { categories, series: [{ name: 'Left', data: [5000, 5000, 5000, 5000, 5000, 5000] }, ...series] };
    withChart(data, {
      series: { Upper: { yAxisIndex: 1 }, Lower: { yAxisIndex: 1 } },
      bands: [band],
    }, (chart) => {
      expect(getBand(chart).shape.points?.[0]).toEqual(chart.convertToPixel({ seriesIndex: 1 }, [0, 8]));
    });
  });

  it.each([
    { type: 'category', categories: ['A', 'B'], coordinates: [0, 1] },
    { type: 'value', categories: [10, 50], coordinates: [10, 50] },
    {
      type: 'time',
      categories: ['2026-11-21T00:00:00.000Z', '2026-11-25T00:00:00.000Z'],
      coordinates: [Date.UTC(2026, 10, 21), Date.UTC(2026, 10, 25)],
    },
  ] as const)('pinches the fill at the intersection on a $type axis', ({ type, categories, coordinates }) => {
    const data = {
      categories: [...categories],
      series: [{ name: 'Upper', data: [2, 6] }, { name: 'Lower', data: [3, 3] }],
    };
    withChart(data, { xAxis: { type }, bands: [band] }, (chart) => {
      const [startX, crossingY] = chart.convertToPixel({ seriesIndex: 0 }, [coordinates[0], 3]) as number[];
      const [endX] = chart.convertToPixel({ seriesIndex: 0 }, [coordinates[1], 3]) as number[];
      const crossingX = startX + (endX - startX) * 0.25;
      const points = getBand(chart).shape.points ?? [];
      expect(points).toHaveLength(6);
      expect(points.filter(([x, y]) =>
        Math.abs(x - crossingX) < 1e-6 && Math.abs(y - crossingY) < 1e-6,
      )).toHaveLength(2);
      expect(points.filter(([x]) => Math.abs(x - crossingX) < 1e-6)).toHaveLength(2);
    });
  });

  it('skips boundaries on different Y axes', () => {
    const { option } = resolveLineOptions({ categories: [0, 1, 2, 3, 4, 5], series }, {
      series: { Upper: { yAxisIndex: 1 } },
      bands: [band],
    });
    expect(option.series).toHaveLength(2);
  });
});
