import { expect, it } from 'vitest';
import { renderChartToSVGString } from '../ssr-render.js';
import type { XYChartOptions, XYData } from '../types.js';
import { resolveEChartsOption } from './index.js';

const data: XYData = {
  categories: ['First', 'min', 'Last'],
  series: [
    { name: 'Volume', data: [300, 400, 500] },
    { name: 'Rate', data: [0.002, 0.006, 0.007] },
  ],
};
const size = { width: 640, height: 360 };

it.each(['line', 'area', 'bar'] as const)('renders exact fixed lines on the series axes for %s', (type) => {
  const threshold = 0.00612345;
  const options: XYChartOptions = {
    animation: false,
    yAxis: [{ min: 200, max: 600 }, { min: 0, max: 0.008 }],
    series: {
      Volume: { markLines: ['average', 'min', 'max'] },
      Rate: {
        yAxisIndex: 1,
        markLines: [
          { yAxis: threshold, name: 'Exact threshold' },
          { xAxis: 'min', name: 'Selected category' },
          { yAxis: Infinity, name: 'Invalid coordinate' },
        ],
      },
    },
  };

  expect(resolveEChartsOption(type, data, options).option.series).toMatchObject([
    { markLine: { data: [{ type: 'average', name: 'Average' }, { type: 'min' }, { type: 'max' }] } },
    { yAxisIndex: 1, markLine: { data: [
      [{ name: 'Exact threshold', coord: [-Infinity, threshold] }, { coord: [Infinity, threshold] }],
      [{ name: 'Selected category', coord: [1, -Infinity] }, { coord: [1, Infinity] }],
    ] } },
  ]);

  // Rounding to two decimals or binding to the left axis would place the
  // threshold outside its visible range, so the SVG would lose the label.
  const svg = renderChartToSVGString(type, data, size, options);
  expect(svg).toContain('>Exact threshold</text>');
  expect(svg).toContain('>Selected category</text>');
  expect(svg).not.toContain('Invalid coordinate');
});

it('normalizes ISO dates and Unix seconds on a time axis', () => {
  const start = Date.UTC(2026, 11, 11, 1);
  const samples: XYData = {
    categories: [start, start + 60_000, start + 120_000],
    series: [{ name: 'CPU', data: [60, 70, 85] }],
  };
  const options: XYChartOptions = {
    animation: false,
    xAxis: { type: 'time' },
    series: { CPU: { markLines: [
      'average',
      { xAxis: '2026-12-11T09:00:30+08:00', name: 'Release' },
      { xAxis: (start + 90_000) / 1000, name: 'Recovery & check' },
    ] } },
  };

  expect(resolveEChartsOption('line', samples, options).option.series).toMatchObject([
    { markLine: { data: [
      { type: 'average' },
      [{ coord: [start + 30_000, -Infinity] }, { coord: [start + 30_000, Infinity] }],
      [{ coord: [start + 90_000, -Infinity] }, { coord: [start + 90_000, Infinity] }],
    ] } },
  ]);
  const svg = renderChartToSVGString('line', samples, size, options);
  expect(svg).toContain('>Release</text>');
  expect(svg).toContain('>Recovery &amp; check</text>');
});

it('uses the value X axis and displayed category order for horizontal bars', () => {
  const svg = renderChartToSVGString('bar', data, size, {
    variant: 'horizontal',
    animation: false,
    series: { Volume: { markLines: [
      { xAxis: 250.1257, name: 'Volume target' },
      { yAxis: 'First', name: 'First category' },
    ] } },
  });
  expect(svg).toContain('>Volume target</text>');
  expect(svg).toContain('>First category</text>');
});
