import * as echarts from 'echarts';
import { describe, expect, it } from 'vitest';
import { resolveEChartsOption } from './index.js';

const data = {
  categories: ['A', 'B'],
  series: [
    { name: 'Revenue', data: [100, 200] },
    { name: 'Growth', data: [10, 20] },
    { name: 'Cost', data: [50, 70] },
    { name: 'Other growth', data: [3, 4] },
  ],
};
const options = {
  stacked: true,
  echarts: { animation: false },
  series: {
    Growth: { yAxisIndex: 1 },
    'Other growth': { yAxisIndex: 1 },
  },
};

interface StackedSeriesData {
  getCalculationInfo(key: 'stackResultDimension'): string;
  get(dimension: string, index: number): number;
}

describe('XY stacking with a secondary Y axis', () => {
  it.each(['line', 'area', 'bar'] as const)('stacks %s series within each Y axis', (type) => {
    const { option } = resolveEChartsOption(type, data, options);
    const chart = echarts.init(null, undefined, { renderer: 'svg', ssr: true, width: 600, height: 300 });
    try {
      chart.setOption(option);
      // The renderer uses the computed stack values, while getOption() only exposes raw input.
      const model = (chart as unknown as {
        getModel(): { getSeriesByIndex(index: number): { getData(): StackedSeriesData } };
      }).getModel();
      const stackAt = (index: number) => {
        const series = model.getSeriesByIndex(index).getData();
        const dimension = series.getCalculationInfo('stackResultDimension');
        return [series.get(dimension, 0), series.get(dimension, 1)];
      };
      expect(stackAt(1)).toEqual([10, 20]);
      expect(stackAt(2)).toEqual([150, 270]);
      expect(stackAt(3)).toEqual([13, 24]);
    } finally {
      chart.dispose();
    }
  });

  it('rounds the outer bar in each stack independently', () => {
    const { option } = resolveEChartsOption('bar', data, options);
    const series = option.series as { data: { itemStyle: { borderRadius: number[] } }[] }[];
    expect(series.map(({ data: [bar] }) => bar.itemStyle.borderRadius)).toEqual([
      [0, 0, 0, 0],
      [0, 0, 0, 0],
      [4, 4, 0, 0],
      [4, 4, 0, 0],
    ]);
  });
});
