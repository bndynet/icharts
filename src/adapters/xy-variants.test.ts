import { init, type EChartsType } from 'echarts';
import { describe, expect, it } from 'vitest';
import type { AreaChartOptions, BarChartOptions, LineChartOptions, SeriesOptions, XYData } from '../types.js';
import { resolveEChartsOption } from './index.js';

const categories = ['Fiscal-Q1', 'Fiscal-Q2'];
const data: XYData = {
  categories,
  series: [
    { name: 'Revenue', data: [200, 300] },
    { name: 'Growth', data: [5, 8] },
  ],
};
const dualAxisSeries = { Growth: { yAxisIndex: 1 } };

function withChart(
  type: 'line' | 'area' | 'bar',
  data: XYData,
  options: AreaChartOptions | BarChartOptions | LineChartOptions,
  verify: (chart: EChartsType) => void,
): void {
  const chart = init(null, undefined, { renderer: 'svg', ssr: true, width: 640, height: 360 });
  try {
    const { option } = resolveEChartsOption(type, data, { animation: false, ...options });
    chart.setOption(option);
    verify(chart);
  } finally {
    chart.dispose();
  }
}

function getFirstPointGraphic(chart: EChartsType): object | undefined {
  const model = (chart as unknown as {
    getModel(): { getSeriesByIndex(index: number): {
      getData(): { getItemGraphicEl(index: number): object | undefined };
    } };
  }).getModel();
  return model.getSeriesByIndex(0).getData().getItemGraphicEl(0);
}

function getYTicks(chart: EChartsType, index: number): number[] {
  const model = (chart as unknown as {
    getModel(): { getComponent(type: 'yAxis', index: number): {
      axis: { scale: { getTicks(): { value: number }[] } };
    } };
  }).getModel();
  return model.getComponent('yAxis', index).axis.scale.getTicks().map(({ value }) => value);
}

describe('XY variant options in ECharts', () => {
  it.each([
    ['value', undefined], ['value', true], ['value', false],
    ['time', undefined], ['time', true], ['time', false],
  ] as const)('lays out %s-axis edge bars with containShape=%s', (type, containShape) => {
    const values: XYData = {
      categories: type === 'time'
        ? ['2026-12-20T00:00:00Z', '2026-12-21T00:00:00Z', '2026-12-22T00:00:00Z']
        : [0, 5, 10],
      series: [{ name: 'Revenue', data: [5, 8, 13] }],
    };
    withChart('bar', values, {
      xAxis: { type, min: 'dataMin', max: 'dataMax', containShape },
      legend: { show: false },
      grid: { left: 40, right: 40, top: 30, bottom: 30 },
      // Fix the plot bounds independently of font measurements.
      echarts: { grid: { containLabel: false } },
    }, (chart) => {
      const bar = getFirstPointGraphic(chart) as { shape: { x: number; width: number } };
      expect(bar.shape.width).toBeGreaterThan(0);
      const centers = [values.categories[0], values.categories[2]].map((value) =>
        chart.convertToPixel({ xAxisIndex: 0 }, type === 'time' ? Date.parse(String(value)) : value) as number,
      );
      if (containShape === false) {
        // The old layout puts edge-bar centers on the plot boundary;
        // ECharts can still clip the graphic itself at that boundary.
        expect(centers[0]).toBeCloseTo(40);
        expect(centers[1]).toBeCloseTo(600);
      } else {
        expect(centers[0]).toBeGreaterThan(40);
        expect(centers[1]).toBeLessThan(600);
        expect(centers[0]).toBeCloseTo(bar.shape.x + bar.shape.width / 2);
      }
      expect(chart.renderToSVGString()).not.toMatch(/NaN|Infinity/);
    });
  });

  it.each(['default', 'horizontal', 'spark', 'race'] as const)(
    'forwards shape containment independently to both axes of %s bars',
    (variant) => {
      withChart('bar', data, {
        variant,
        xAxis: { containShape: false },
        yAxis: { containShape: true },
      }, (chart) => {
        expect(chart.getOption().xAxis).toMatchObject([{ containShape: false }]);
        expect(chart.getOption().yAxis).toMatchObject([{ containShape: true }]);
      });
    },
  );

  it('keeps native shape-containment overrides above typed axis settings', () => {
    const options: BarChartOptions = {
      xAxis: { containShape: false },
      echarts: { xAxis: [{ type: 'category', data: categories, containShape: true }] },
    };
    const { option } = resolveEChartsOption('bar', data, options);
    expect(option.xAxis).toMatchObject([{ containShape: true }]);
  });

  it.each(['line', 'area', 'bar'] as const)('preserves fixed dual-axis bounds and alignment when zooming %s', (type) => {
    withChart(type, data, {
      yAxis: [{ min: 0, max: 400 }, { min: 0, max: 20 }],
      series: dualAxisSeries,
      dataZoom: { type: 'inside', xAxisIndex: 0 },
    }, (chart) => {
      for (const end of [50, 100]) {
        chart.dispatchAction({ type: 'dataZoom', dataZoomIndex: 0, start: 0, end });
        const option = chart.getOption();
        expect(option.dataZoom).toMatchObject([{ start: 0, end }]);
        expect(option.yAxis).toMatchObject([{ min: 0, max: 400 }, { min: 0, max: 20 }]);
        const primary = getYTicks(chart, 0).map((tick) => chart.convertToPixel({ yAxisIndex: 0 }, tick));
        const secondary = getYTicks(chart, 1).map((tick) => chart.convertToPixel({ yAxisIndex: 1 }, tick));
        expect(primary.length).toBeGreaterThan(2);
        expect(secondary).toEqual(primary);
        expect(chart.renderToSVGString()).not.toMatch(/NaN|Infinity/);
      }
    });
  });

  it.each([
    ['start', [[0, 2], [0, 8], [10, 8]]],
    ['middle', [[0, 2], [5, 2], [5, 8], [10, 8]]],
    ['end', [[0, 2], [10, 2], [10, 8]]],
  ] as const)('draws the %s step at the correct value-axis position without smoothing', (step, coordinates) => {
    const values: XYData = { categories: [0, 10], series: [{ name: 'Mode', data: [2, 8] }] };
    withChart('line', values, {
      xAxis: { type: 'value' },
      series: { Mode: { step, smooth: true } },
    }, (chart) => {
      const line = chart.getZr().storage.getDisplayList().find(({ type }) => type === 'ec-polyline') as
        | { shape: { points: ArrayLike<number>; smooth: number } }
        | undefined;
      expect(line?.shape.smooth).toBe(0);
      const expected = coordinates.flatMap(([x, y]) => chart.convertToPixel({ seriesIndex: 0 }, [x, y]));
      expect(Array.from(line!.shape.points, Math.round)).toEqual(expected.map(Math.round));
    });
  });

  it('uses explicit sampling on dense lines while keeping the full option data', () => {
    const categories = Array.from({ length: 4_000 }, (_, index) => index);
    const dense: XYData = { categories, series: [{ name: 'Signal', data: categories.map(Math.sin) }] };
    for (const sampling of ['none', 'lttb', 'minmax'] as const) {
      withChart('line', dense, { xAxis: { type: 'value' }, series: { Signal: { sampling } } }, (chart) => {
        const model = (chart as unknown as {
          getModel(): { getSeriesByIndex(index: number): { getData(): { count(): number } } };
        }).getModel();
        const renderedCount = model.getSeriesByIndex(0).getData().count();
        expect(chart.getOption().series).toMatchObject([{ data: expect.any(Array), sampling }]);
        const [series] = chart.getOption().series as { data: unknown[] }[];
        expect(series.data).toHaveLength(categories.length);
        if (sampling === 'none') expect(renderedCount).toBe(categories.length);
        else expect(renderedCount).toBeLessThan(categories.length);
      });
    }
  });

  it('passes line settings to area and mixed lines only', () => {
    const settings = { connectNulls: true, step: 'end', sampling: 'minmax' } satisfies SeriesOptions;
    const options: AreaChartOptions = { series: { '*': settings, Growth: { type: 'bar' } } };
    const area = resolveEChartsOption('area', data, options).option.series as Record<string, unknown>[];
    expect(area[0]).toMatchObject({ type: 'line', ...settings });
    expect(area[1]).toMatchObject({ type: 'bar' });
    expect(area[1]).not.toHaveProperty('connectNulls');
    expect(area[1]).not.toHaveProperty('step');
    expect(area[1]).not.toHaveProperty('sampling');

    const bars = resolveEChartsOption('bar', data, options).option.series as Record<string, unknown>[];
    expect(bars[0]).not.toHaveProperty('connectNulls');
    expect(bars[0]).not.toHaveProperty('step');
    expect(bars[0]).not.toHaveProperty('sampling');
  });

  it.each(['average', 'min', 'max', 'sum'] as const)('passes %s sampling to the line series', (sampling) => {
    const options: LineChartOptions = { series: { Revenue: { sampling } } };
    expect(resolveEChartsOption('line', data, options).option.series).toMatchObject([
      { sampling }, { sampling: 'none' },
    ]);
  });

  it.each(['line', 'area'] as const)('draws a singleton %s time marker when requested', (type) => {
    const single: XYData = {
      categories: ['2026-11-21'],
      series: [{ name: 'Revenue', data: [20] }],
    };
    withChart(type, single, { series: { Revenue: { showPoints: true } } }, (chart) => {
      expect(getFirstPointGraphic(chart)).toBeDefined();
    });
    withChart(type, single, {}, (chart) => {
      expect(getFirstPointGraphic(chart)).toBeUndefined();
    });
    withChart(type, single, { series: { Revenue: { showPoints: false } } }, (chart) => {
      expect(getFirstPointGraphic(chart)).toBeUndefined();
    });
  });

  it('shows the name and labels on a category bar X axis', () => {
    withChart('bar', data, { xAxis: { name: 'Fiscal quarter' } }, (chart) => {
      const svg = chart.renderToSVGString();
      expect(svg).toContain('Fiscal quarter');
      expect(svg).toContain('Fiscal-Q1');
      expect(chart.getOption().xAxis).toMatchObject([{ type: 'category', data: categories, boundaryGap: true }]);
    });
  });

  it('hides all axis elements when show is false despite individually visible parts', () => {
    withChart('bar', data, {
      xAxis: {
        name: 'Fiscal quarter', show: false,
        axisLine: true, axisTick: true, axisLabel: true, splitLine: true,
      },
      yAxis: { show: false },
      legend: { show: false },
    }, (chart) => {
      const svg = chart.renderToSVGString();
      expect(svg).not.toContain('Fiscal quarter');
      expect(svg).not.toContain('Fiscal-Q1');
      expect(chart.getZr().storage.getDisplayList().some(({ type }) => type === 'line')).toBe(false);
      expect(chart.getOption().xAxis).toMatchObject([{ type: 'category', show: false, name: 'Fiscal quarter' }]);
      expect(getFirstPointGraphic(chart)).toBeDefined();
    });
  });

  it.each([
    { axisLine: true, axisTick: false, lineCount: 1 },
    { axisLine: false, axisTick: true, lineCount: categories.length + 1 },
  ])('controls the baseline ($axisLine) and tick marks ($axisTick) independently of labels', ({
    axisLine, axisTick, lineCount,
  }) => {
    withChart('bar', data, {
      xAxis: {
        name: 'Fiscal quarter', axisLine, axisTick, axisLabel: false,
        labelInterval: 0, rotate: 20, formatLabel: (value) => `Period ${value}`,
      },
      yAxis: { show: false },
      legend: { show: false },
    }, (chart) => {
      const svg = chart.renderToSVGString();
      expect(svg).toContain('Fiscal quarter');
      expect(svg).not.toContain('Fiscal-Q1');
      expect(chart.getZr().storage.getDisplayList().filter(({ type }) => type === 'line')).toHaveLength(lineCount);
      expect(chart.getOption().xAxis).toMatchObject([{
        axisLabel: { show: false, rotate: 20, interval: 0, formatter: expect.any(Function) },
      }]);
    });
  });

  it.each(['line', 'area', 'bar'] as const)('renders independently configured Y axes for %s', (type) => {
    withChart(type, data, {
      yAxis: [
        { name: 'Revenue axis', min: 0, max: 400, unit: ' USD' },
        { name: 'Growth axis', min: 0, max: 20, unit: '%', formatLabel: (value) => Number(value).toFixed(1) },
      ],
      series: dualAxisSeries,
    }, (chart) => {
      const option = chart.getOption();
      expect(option.yAxis).toMatchObject([{ min: 0, max: 400 }, { min: 0, max: 20, alignTicks: true }]);
      expect(option.series).toMatchObject([{ name: 'Revenue' }, { name: 'Growth', yAxisIndex: 1 }]);

      const primary = getYTicks(chart, 0).map((tick) => chart.convertToPixel({ yAxisIndex: 0 }, tick));
      const secondary = getYTicks(chart, 1).map((tick) => chart.convertToPixel({ yAxisIndex: 1 }, tick));
      expect(primary.length).toBeGreaterThan(2);
      expect(secondary).toEqual(primary);

      const svg = chart.renderToSVGString();
      expect(svg).toMatch(/>\d+ USD<\/text>/);
      expect(svg).toMatch(/>\d+\.0%<\/text>/);
      const nameX = (name: string) => Number(svg.split('\n').find((line) => line.endsWith(`>${name}</text>`))
        ?.match(/matrix\([^)]*,([-\d.]+),[-\d.]+\)/)?.[1]);
      expect(nameX('Revenue axis')).toBeGreaterThan(10);
      expect(nameX('Revenue axis')).toBeLessThan(320);
      expect(nameX('Growth axis')).toBeGreaterThan(320);
      expect(nameX('Growth axis')).toBeLessThan(630);
    });
  });

  it.each([
    { settings: { splitNumber: 2 }, ticks: [0, 5, 10, 12] },
    { settings: { minInterval: 4 }, ticks: [0, 4, 8, 12] },
    { settings: { interval: 3, minInterval: 6, splitNumber: 2 }, ticks: [0, 3, 6, 9, 12] },
  ])('uses independent secondary Y ticks for $settings', ({ settings, ticks }) => {
    withChart('line', data, {
      yAxis: [{ min: 0, max: 400 }, { min: 0, max: 12, ...settings }],
      series: dualAxisSeries,
    }, (chart) => {
      const axes = chart.getOption().yAxis as { alignTicks?: boolean }[];
      expect(axes[1].alignTicks).not.toBe(true);
      expect(getYTicks(chart, 1)).toEqual(ticks);
    });
  });

  it('keeps label frequency separate from numeric tick spacing', () => {
    const options: BarChartOptions = {
      xAxis: { labelInterval: 1, interval: 2, minInterval: 1, splitNumber: 3 },
      yAxis: { interval: 50 },
    };
    withChart('bar', data, options, (chart) => {
      const option = chart.getOption();
      expect(option.xAxis).toMatchObject([{ type: 'category', axisLabel: { interval: 1 } }]);
      for (const field of ['interval', 'minInterval', 'splitNumber']) {
        expect((option.xAxis as object[])[0]).not.toHaveProperty(field);
      }
      expect(option.yAxis).toMatchObject([{ type: 'value', interval: 50 }]);
    });
  });

  it('uses automatic spacing controls on time axes', () => {
    const timed = { ...data, categories: ['2026-12-09T00:00:00Z', '2026-12-09T00:05:00Z'] };
    const options: LineChartOptions = {
      xAxis: { splitNumber: 3, minInterval: 60_000, interval: 10, splitLine: true },
    };
    const { option } = resolveEChartsOption('line', timed, options);
    expect(option.xAxis).toMatchObject([
      { type: 'time', splitNumber: 3, minInterval: 60_000, splitLine: { show: true } },
    ]);
    expect((option.xAxis as object[])[0]).not.toHaveProperty('interval');
  });

  it('ignores invalid numeric tick controls', () => {
    const options: LineChartOptions = {
      yAxis: { splitNumber: 2.5, minInterval: -1, interval: Infinity },
    };
    const { option } = resolveEChartsOption('line', data, options);
    for (const field of ['interval', 'minInterval', 'splitNumber']) {
      expect((option.yAxis as object[])[0]).not.toHaveProperty(field);
    }
  });

  it('builds declared axes even before a series selects the second one', () => {
    withChart('line', data, { yAxis: [{ name: 'Primary' }, { name: 'Secondary' }] }, (chart) => {
      expect(chart.getOption().yAxis).toMatchObject([{ name: 'Primary' }, { name: 'Secondary' }]);
    });
  });

  it.each(['line', 'area', 'bar'] as const)('uses hidden axes and honors disabled tooltips for %s sparklines', (type) => {
    const visible = { show: true, axisLine: true, axisTick: true, axisLabel: true, splitLine: true };
    withChart(type, data, {
      variant: 'spark', series: dualAxisSeries, xAxis: visible,
      yAxis: [{}, { ...visible, min: 0, max: 10 }], tooltip: { enabled: false },
    }, (chart) => {
      const option = chart.getOption();
      expect(option.xAxis).toMatchObject([{ show: false }]);
      expect(option.yAxis).toMatchObject([
        { type: 'value', show: false },
        { type: 'value', show: false, min: 0, max: 10 },
      ]);
      expect(option.series).toMatchObject([{ name: 'Revenue' }, { name: 'Growth', yAxisIndex: 1 }]);
      expect(option.tooltip).toMatchObject([{ show: false }]);
      const pixel = chart.convertToPixel({ seriesIndex: 1 }, [0, 5]);
      expect(Array.isArray(pixel) && pixel.length === 2 && pixel.every(Number.isFinite)).toBe(true);
    });
  });

  it('uses the shared show switch on both axes of a horizontal bar', () => {
    withChart('bar', data, {
      variant: 'horizontal', legend: { show: false },
      xAxis: { show: false, axisLine: true, splitLine: true },
      yAxis: [{ show: false, axisTick: true, axisLabel: true }],
    }, (chart) => {
      const svg = chart.renderToSVGString();
      expect(svg).not.toContain('Fiscal-Q1');
      expect(chart.getZr().storage.getDisplayList().some(({ type }) => type === 'line')).toBe(false);
      expect(chart.getOption()).toMatchObject({
        xAxis: [{ show: false, axisLine: { show: true } }],
        yAxis: [{ show: false, axisTick: { show: true }, axisLabel: { show: true } }],
      });
      expect(getFirstPointGraphic(chart)).toBeDefined();
    });
  });

  it.each(['horizontal', 'race'] as const)('reads the first Y-axis entry for a %s bar', (variant) => {
    withChart('bar', data, {
      variant,
      yAxis: [{ formatLabel: (value) => `Period ${value}` }, { formatLabel: () => 'Secondary' }],
    }, (chart) => {
      expect(chart.getOption().yAxis).toMatchObject([{ type: 'category' }]);
      expect(chart.renderToSVGString()).toContain('Period Fiscal-Q1');
    });
  });

  it('keeps one categorical Y axis and stack after switching a dual-axis bar to horizontal', () => {
    withChart('bar', data, { series: dualAxisSeries, stacked: true }, (chart) => {
      expect(chart.getOption().yAxis).toHaveLength(2);
      const horizontal: BarChartOptions = {
        variant: 'horizontal',
        series: dualAxisSeries,
        stacked: true,
        animation: false,
      };
      chart.setOption(resolveEChartsOption('bar', data, horizontal).option, true);
      const option = chart.getOption();
      expect(option.xAxis).toMatchObject([{ type: 'value' }]);
      expect(option.yAxis).toMatchObject([{ type: 'category', data: ['Fiscal-Q2', 'Fiscal-Q1'] }]);
      expect(option.series).toMatchObject([{ name: 'Revenue', stack: 'Total' }, { name: 'Growth', stack: 'Total' }]);
      const series = option.series as { yAxisIndex?: number }[];
      expect(series.map(({ yAxisIndex }) => yAxisIndex ?? 0)).toEqual([0, 0]);
    });
  });
});
