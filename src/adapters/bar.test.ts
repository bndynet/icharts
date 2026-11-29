import { describe, it, expect } from 'vitest';
import type { SeriesOptions, XYData } from '../types.js';
import { resolveBarOptions } from './bar.js';
import { DEFAULT_LABEL_FONT_SIZE } from './common/index.js';

const racers = ['USA', 'China', 'India', 'Brazil', 'Japan'];

function frame(values: number[]): XYData {
  return {
    categories: racers,
    series: [{ name: 'Population', data: values }],
  };
}

const singleSeriesData: XYData = {
  categories: ['Chrome', 'Firefox', 'Safari', 'Edge'],
  series: [{ name: 'Share', data: [65, 15, 12, 8] }],
};

describe('bar adapter', () => {
  it.each(['horizontal', 'race'] as const)('reverses %s bars without moving values between categories', (variant) => {
    const { option: defaults } = resolveBarOptions(singleSeriesData, { variant });
    const inverse = variant === 'horizontal';
    const { option } = resolveBarOptions(singleSeriesData, {
      variant,
      xAxis: { interval: 100, splitLine: true },
      yAxis: [{ inverse, splitLine: true }],
    });
    const categories = variant === 'horizontal'
      ? [...singleSeriesData.categories].reverse()
      : singleSeriesData.categories;
    const defaultY = { data: categories, splitLine: { show: false } };
    const yAxis = { data: categories, inverse, splitLine: { show: true } };
    const xAxis = { interval: 100, splitLine: { show: true } };
    expect(defaults.yAxis).toMatchObject(variant === 'horizontal' ? [defaultY] : defaultY);
    expect(option.yAxis).toMatchObject(variant === 'horizontal' ? [yAxis] : yAxis);
    expect(option.xAxis).toMatchObject(variant === 'horizontal' ? [xAxis] : xAxis);
    expect(option.series).toEqual(defaults.series);
  });

  describe('default variant', () => {
    it('shows the grid by default', () => {
      const { option } = resolveBarOptions(singleSeriesData, {});
      const grid = option.grid as Record<string, unknown>;
      expect(grid.show).toBe(true);
    });

    it('builds one numeric y-axis by default', () => {
      const { option } = resolveBarOptions(singleSeriesData, {});
      expect(option.yAxis).toMatchObject([{ type: 'value', splitArea: { show: false } }]);
    });

    it.each<{ source: string; series: Record<string, SeriesOptions> }>([
      { source: 'named series', series: { Revenue: { yAxisIndex: 0 }, Growth: { yAxisIndex: 1 } } },
      { source: 'wildcard', series: { '*': { yAxisIndex: 1 }, Revenue: { yAxisIndex: 0 } } },
    ])('builds a secondary y-axis from $source options', ({ series }) => {
      const data: XYData = {
        categories: ['Q1', 'Q2'],
        series: [
          { name: 'Revenue', data: [200, 300] },
          { name: 'Growth', data: [5, 8] },
        ],
      };
      const { option } = resolveBarOptions(data, {
        series,
        yAxis: {
          name: 'Revenue ($)',
          includeZero: false,
          min: 100,
          max: 400,
          formatLabel: (value) => `$${value}`,
        },
      });
      expect(option.yAxis).toMatchObject([
        { type: 'value', name: 'Revenue ($)', scale: true, min: 100, max: 400 },
        { type: 'value', alignTicks: true },
      ]);
      const axes = option.yAxis as Array<{ axisLabel?: { formatter: (value: number) => string } }>;
      expect(axes[0].axisLabel?.formatter(200)).toBe('$200');
      expect(option.series).toMatchObject([
        { name: 'Revenue', type: 'bar', yAxisIndex: 0 },
        { name: 'Growth', type: 'bar', yAxisIndex: 1 },
      ]);
    });

    it('aligns raw y-axis ticks while preserving the replacement axes and caller input', () => {
      const primary = Object.freeze({ type: 'value', position: 'left' });
      const secondary = Object.freeze({
        type: 'value',
        gridIndex: 0,
        position: 'right',
        min: 0,
        max: 100,
        axisLabel: Object.freeze({ formatter: '{value}%' }),
      });
      const yAxis = Object.freeze([primary, secondary]);
      const { option } = resolveBarOptions(singleSeriesData, {
        yAxis: { name: 'Generated axis' },
        echarts: { yAxis },
      });

      expect(option.yAxis).toEqual([primary, { ...secondary, alignTicks: true }]);
      expect(option.yAxis).not.toBe(yAxis);
      expect(secondary).not.toHaveProperty('alignTicks');
    });

    it('honors a raw y-axis interval without adding tick alignment', () => {
      const yAxis = [{ type: 'value' }, { type: 'value', interval: 20 }];
      const { option } = resolveBarOptions(singleSeriesData, { echarts: { yAxis } });

      expect(option.yAxis).toEqual([{ type: 'value' }, { type: 'value', interval: 20 }]);
    });

    it('reserves bottom grid space only when the legend is shown', () => {
      const hidden = resolveBarOptions(singleSeriesData, {
        legend: { show: false },
      }).option.grid as Record<string, unknown>;
      const shown = resolveBarOptions(singleSeriesData, {
        legend: { show: true, position: 'bottom' },
      }).option.grid as Record<string, unknown>;
      expect(hidden.bottom).toBe(12);
      expect(shown.bottom).toBe(48);
    });

    it('returns a ChartSetupResult with notMerge undefined', () => {
      const result = resolveBarOptions(
        { categories: ['Q1', 'Q2'], series: [{ name: 'Sales', data: [10, 20] }] },
        {},
      );
      expect(result.option).toBeDefined();
      expect(result.notMerge).toBeUndefined();
    });

    it('supports an explicit numeric x-axis with paired bar data', () => {
      const data: XYData = {
        categories: [0, 1, 2],
        series: [{ name: 'Signal', data: [2, 4, 3] }],
      };
      const { option } = resolveBarOptions(data, {
        xAxis: { type: 'value', includeZero: false },
      });
      const axis = (option.xAxis as Record<string, unknown>[])[0];
      const series = (option.series as Record<string, unknown>[])[0];
      const bars = series.data as Array<{ value: [number, number] }>;
      expect(axis.type).toBe('value');
      expect(axis.boundaryGap).toBe(false);
      expect(axis.scale).toBe(true);
      expect(bars.map((bar) => bar.value)).toEqual([[0, 2], [1, 4], [2, 3]]);
    });

    it('auto-applies performance defaults for a large numeric x-axis payload', () => {
      const pointCount = 100_001;
      const data: XYData = {
        categories: Array.from({ length: pointCount }, (_, i) => i),
        series: [{ name: 'Signal', data: Array.from({ length: pointCount }, (_, i) => i) }],
      };
      const { option } = resolveBarOptions(data, { xAxis: { type: 'value' } });
      const series = (option.series as Record<string, unknown>[])[0];

      expect(option.animation).toBe(false);
      expect(series.progressive).toBe(20_000);
      expect(series.progressiveThreshold).toBe(100_000);
    });

    it('threads legend.formatLabel into the resolved legend', () => {
      const data: XYData = {
        categories: ['Q1', 'Q2'],
        series: [
          { name: 'Sales', data: [10, 20] },
          { name: 'Costs', data: [5, 8] },
        ],
      };
      const { option } = resolveBarOptions(data, {
        legend: {
          show: true,
          formatLabel: (n) => `${n}!`,
        },
      });
      const legend = option.legend as Record<string, unknown>;
      const formatter = legend.formatter as (n: string) => string;
      expect(typeof formatter).toBe('function');
      expect(formatter('Sales')).toBe('Sales!');
      expect(formatter('Costs')).toBe('Costs!');
    });
  });

  describe('bar sizing options', () => {
    it('propagates barWidth / barMaxWidth / barMinWidth to each series', () => {
      const { option } = resolveBarOptions(singleSeriesData, {
        barWidth: 24,
        barMaxWidth: '60%',
        barMinWidth: 4,
      });
      const series = (option.series as Record<string, unknown>[])[0];
      expect(series.barWidth).toBe(24);
      expect(series.barMaxWidth).toBe('60%');
      expect(series.barMinWidth).toBe(4);
    });

    it('propagates barGap / barCategoryGap to each series', () => {
      const data: XYData = {
        categories: ['Q1', 'Q2'],
        series: [
          { name: 'A', data: [10, 20] },
          { name: 'B', data: [15, 25] },
        ],
      };
      const { option } = resolveBarOptions(data, {
        barGap: '10%',
        barCategoryGap: '40%',
      });
      const seriesArr = option.series as Record<string, unknown>[];
      for (const s of seriesArr) {
        expect(s.barGap).toBe('10%');
        expect(s.barCategoryGap).toBe('40%');
      }
    });

    it('omits sizing fields when bar options are absent', () => {
      const { option } = resolveBarOptions(singleSeriesData, {});
      const series = (option.series as Record<string, unknown>[])[0];
      expect(series.barWidth).toBeUndefined();
      expect(series.barGap).toBeUndefined();
      expect(series.barCategoryGap).toBeUndefined();
    });

    it('propagates sizing fields to the race variant series', () => {
      const result = resolveBarOptions(singleSeriesData, {
        variant: 'race',
        barWidth: '60%',
        barCategoryGap: '20%',
      });
      const series = (result.option.series as Record<string, unknown>[])[0];
      expect(series.barWidth).toBe('60%');
      expect(series.barCategoryGap).toBe('20%');
    });
  });

  describe('colorByCategory (single-series, non-race)', () => {
    it('emits one color per category drawn from the resolver', () => {
      const { option } = resolveBarOptions(singleSeriesData, {
        colorByCategory: true,
      });
      const color = option.color as string[];
      expect(color).toHaveLength(singleSeriesData.categories.length);
      color.forEach((c) => expect(c).toMatch(/^#[0-9a-f]{6}$/i));
    });

    it('marks the series with colorBy: "data" so ECharts cycles option.color', () => {
      const { option } = resolveBarOptions(singleSeriesData, {
        colorByCategory: true,
      });
      const series = (option.series as Record<string, unknown>[])[0];
      expect(series.colorBy).toBe('data');
    });

    it('hides the legend (its series-color marker would mislead)', () => {
      const { option } = resolveBarOptions(singleSeriesData, {
        colorByCategory: true,
      });
      const legend = option.legend as Record<string, unknown>;
      expect(legend.show).toBe(false);
    });

    it('does not reserve bottom legend space when the legend is hidden', () => {
      const { option } = resolveBarOptions(singleSeriesData, {
        colorByCategory: true,
      });
      const grid = option.grid as Record<string, unknown>;
      expect(grid.bottom).toBe(12);
    });

    it('honors colorMap keyed by category name', () => {
      const { option } = resolveBarOptions(singleSeriesData, {
        colorByCategory: true,
        colorMap: { Chrome: '#4285F4', Firefox: '#FF7139' },
      });
      const color = option.color as string[];
      expect(color[0]).toBe('#4285F4');
      expect(color[1]).toBe('#FF7139');
    });

    it('aligns colorMap with reversed data when variant is horizontal', () => {
      const tiers = ['Premium', 'Pro', 'Standard', 'Basic', 'Trial'];
      const data: XYData = {
        categories: tiers,
        series: [{ name: 'Q4 revenue', data: [810, 520, 355, 280, 175] }],
      };
      const { option } = resolveBarOptions(data, {
        variant: 'horizontal',
        colorByCategory: true,
        colorMap: { Trial: '#efefef' },
      });
      const series = (option.series as Record<string, unknown>[])[0];
      const seriesData = series.data as { value: number }[];
      const color = option.color as string[];
      expect(seriesData[0].value).toBe(175);
      expect(color[0]).toBe('#efefef');
      expect(seriesData[4].value).toBe(810);
      expect(color[4]).not.toBe('#efefef');
    });

    it('is silently ignored when stacked: true', () => {
      const data: XYData = {
        categories: ['Q1', 'Q2'],
        series: [
          { name: 'A', data: [10, 20] },
          { name: 'B', data: [15, 25] },
        ],
      };
      const { option } = resolveBarOptions(data, {
        stacked: true,
        colorByCategory: true,
      });
      const color = option.color as string[];
      expect(color).toHaveLength(2); // one per series, not per category
      const series = (option.series as Record<string, unknown>[])[0];
      expect(series.colorBy).toBeUndefined();
      const legend = option.legend as Record<string, unknown>;
      expect(legend.show).not.toBe(false);
    });

    it('is silently ignored when the chart has multiple series', () => {
      const data: XYData = {
        categories: ['Q1', 'Q2'],
        series: [
          { name: 'A', data: [10, 20] },
          { name: 'B', data: [15, 25] },
        ],
      };
      const { option } = resolveBarOptions(data, {
        colorByCategory: true,
      });
      const color = option.color as string[];
      expect(color).toHaveLength(2); // one per series
      const series = (option.series as Record<string, unknown>[])[0];
      expect(series.colorBy).toBeUndefined();
    });
  });

  describe('race variant', () => {
    it('hides the grid by default', () => {
      const { option } = resolveBarOptions(frame([100, 200, 150, 80, 60]), {
        variant: 'race',
      });
      const grid = option.grid as Record<string, unknown>;
      expect(grid.show).toBe(false);
    });

    it('allows explicit options.grid.show override', () => {
      const { option } = resolveBarOptions(frame([100, 200, 150, 80, 60]), {
        variant: 'race',
        grid: { show: true },
      });
      const grid = option.grid as Record<string, unknown>;
      expect(grid.show).toBe(true);
    });

    it('returns notMerge: false so ECharts animates between frames', () => {
      const result = resolveBarOptions(frame([100, 200, 150, 80, 60]), {
        variant: 'race',
      });
      expect(result.notMerge).toBe(false);
    });

    it('sets yAxis as inverse category axis with stable racer order', () => {
      const { option } = resolveBarOptions(frame([100, 200, 150, 80, 60]), {
        variant: 'race',
      });
      const yAxis = option.yAxis as Record<string, unknown>;
      expect(yAxis.type).toBe('category');
      expect(yAxis.inverse).toBe(true);
      expect(yAxis.data).toEqual(racers);
      expect(yAxis.axisLine).toEqual({ show: false });
      expect(yAxis.axisTick).toEqual({ show: false });
      expect(yAxis.splitLine).toEqual({ show: false });
      expect(yAxis.splitArea).toEqual({ show: false });
    });

    it('enables realtimeSort and value-animated labels on the series', () => {
      const { option } = resolveBarOptions(frame([100, 200, 150, 80, 60]), {
        variant: 'race',
      });
      const series = (option.series as Record<string, unknown>[])[0];
      expect(series.type).toBe('bar');
      expect(series.realtimeSort).toBe(true);
      const label = series.label as Record<string, unknown>;
      expect(label.show).toBe(true);
      expect(label.valueAnimation).toBe(true);
      expect(label.position).toBe('right');
    });

    it('passes raw values to series.data (no per-bar itemStyle wrapping)', () => {
      const values = [100, 200, 150, 80, 60];
      const { option } = resolveBarOptions(frame(values), { variant: 'race' });
      const series = (option.series as Record<string, unknown>[])[0];
      expect(series.data).toEqual(values);
    });

    it('sets xAxis.max to "dataMax"', () => {
      const { option } = resolveBarOptions(frame([100, 200, 150, 80, 60]), {
        variant: 'race',
      });
      const xAxis = option.xAxis as Record<string, unknown>;
      expect(xAxis.max).toBe('dataMax');
    });

    it('honors xAxis.show and yAxis.show in race mode', () => {
      const { option } = resolveBarOptions(frame([100, 200, 150, 80, 60]), {
        variant: 'race',
        xAxis: { show: false },
        yAxis: { show: false },
      });
      const xAxis = option.xAxis as Record<string, unknown>;
      const yAxis = option.yAxis as Record<string, unknown>;
      expect(xAxis.show).toBe(false);
      expect(yAxis.show).toBe(false);
    });

    it('maps race.topN to yAxis.max = topN - 1', () => {
      const { option } = resolveBarOptions(frame([100, 200, 150, 80, 60]), {
        variant: 'race',
        race: { topN: 3 },
      });
      const yAxis = option.yAxis as Record<string, unknown>;
      expect(yAxis.max).toBe(2);
    });

    it('omits yAxis.max when race.topN is unset', () => {
      const { option } = resolveBarOptions(frame([100, 200, 150, 80, 60]), {
        variant: 'race',
      });
      const yAxis = option.yAxis as Record<string, unknown>;
      expect(yAxis.max).toBeUndefined();
    });

    it('uses race.frameDuration for animationDurationUpdate (default 500)', () => {
      // No ctx + no explicit value → fallback. See LineRaceOptions for the
      // reasoning behind 500ms as the picked default.
      const defaultResult = resolveBarOptions(frame([100, 200, 150, 80, 60]), {
        variant: 'race',
      });
      expect(defaultResult.option.animationDurationUpdate).toBe(500);

      const customResult = resolveBarOptions(frame([100, 200, 150, 80, 60]), {
        variant: 'race',
        race: { frameDuration: 1000 },
      });
      expect(customResult.option.animationDurationUpdate).toBe(1000);
    });

    it('auto-measures animationDurationUpdate from ctx.observedFrameMs', () => {
      // Engine threads the inter-update gap through RenderContext so callers
      // don't have to mirror their setInterval value as race.frameDuration.
      const { option } = resolveBarOptions(
        frame([100, 200, 150, 80, 60]),
        { variant: 'race' },
        { observedFrameMs: 200 },
      );
      expect(option.animationDurationUpdate).toBe(200);
    });

    it('explicit race.frameDuration overrides ctx.observedFrameMs', () => {
      const { option } = resolveBarOptions(
        frame([100, 200, 150, 80, 60]),
        { variant: 'race', race: { frameDuration: 2000 } },
        { observedFrameMs: 200 },
      );
      expect(option.animationDurationUpdate).toBe(2000);
    });

    it('pins initial animationDuration to 0 and uses linear easing', () => {
      const { option } = resolveBarOptions(frame([100, 200, 150, 80, 60]), {
        variant: 'race',
      });
      expect(option.animationDuration).toBe(0);
      expect(option.animationEasing).toBe('linear');
      expect(option.animationEasingUpdate).toBe('linear');
    });

    it('honors race.showValueLabel = false', () => {
      const { option } = resolveBarOptions(frame([100, 200, 150, 80, 60]), {
        variant: 'race',
        race: { showValueLabel: false },
      });
      const series = (option.series as Record<string, unknown>[])[0];
      const label = series.label as Record<string, unknown>;
      expect(label.show).toBe(false);
    });

    describe('adaptive label headroom', () => {
      it('reserves grid.right so value labels are not clipped', () => {
        const { option } = resolveBarOptions(frame([100, 200, 150, 80, 60]), {
          variant: 'race',
        });
        const grid = option.grid as Record<string, unknown>;
        // Floor (RACE_LABEL_MIN_PX) prevents anyone from going below ~32px;
        // anything larger is fine — the exact value depends on whether a
        // canvas is available for measurement.
        expect(typeof grid.right).toBe('number');
        expect(grid.right as number).toBeGreaterThanOrEqual(32);
      });

      it('respects an explicit options.grid.right (no override)', () => {
        const { option } = resolveBarOptions(frame([100, 200, 150, 80, 60]), {
          variant: 'race',
          grid: { right: 24 },
        });
        const grid = option.grid as Record<string, unknown>;
        expect(grid.right).toBe(24);
      });

      it('skips headroom when showValueLabel is false (nothing to make room for)', () => {
        const { option } = resolveBarOptions(frame([100, 200, 150, 80, 60]), {
          variant: 'race',
          race: { showValueLabel: false },
        });
        const grid = option.grid as Record<string, unknown>;
        // buildGrid's default right padding (no extra headroom)
        expect(grid.right).toBe(12);
      });

      it('grows with longer value strings', () => {
        const { option: narrow } = resolveBarOptions(frame([1, 2, 3, 4, 5]), {
          variant: 'race',
        });
        const { option: wide } = resolveBarOptions(
          frame([1234567890, 2345678901, 1, 1, 1]),
          { variant: 'race' },
        );
        const narrowRight = (narrow.grid as Record<string, number>).right;
        const wideRight = (wide.grid as Record<string, number>).right;
        expect(wideRight).toBeGreaterThanOrEqual(narrowRight);
      });

      it('honors ctx.maxRaceGridRight as a monotonic floor', () => {
        const { option } = resolveBarOptions(
          frame([1, 2, 3, 4, 5]),
          { variant: 'race' },
          { maxRaceGridRight: 200 },
        );
        const grid = option.grid as Record<string, unknown>;
        expect(grid.right).toBeGreaterThanOrEqual(200);
      });
    });

    it('writes the resolved palette into option.color', () => {
      const { option } = resolveBarOptions(frame([100, 200, 150, 80, 60]), {
        variant: 'race',
        colorMap: { Population: '#abcdef' },
      });
      const color = option.color as string[];
      expect(color[0]).toBe('#abcdef');
    });

    // User's flag-icon use case: bar race y-axis is a category axis with
    // names stable across frames, so RichTextSpec returns can be pre-compiled
    // into `axisLabel.rich` — same contract as legend.formatLabel. This is
    // the path the dynamic-data demo relies on.
    it('threads yAxis.formatLabel rich-text into the race yAxis literal', () => {
      const { option } = resolveBarOptions(frame([100, 200, 150, 80, 60]), {
        variant: 'race',
        yAxis: {
          formatLabel: (name) => ({
            segments: [
              { text: String(name), style: { padding: [0, 6, 0, 0] } },
              {
                text: ' ',
                style: {
                  width: 18,
                  height: 12,
                  backgroundImage: `/flags/${name}.svg`,
                  verticalAlign: 'middle',
                },
              },
            ],
          }),
        },
      });
      const yAxis = option.yAxis as Record<string, unknown>;
      const axisLabel = yAxis.axisLabel as Record<string, unknown>;
      const f = axisLabel.formatter as (v: string | number) => string;
      expect(f('USA')).toContain('{__ich_yaxis_race_0_0|USA}');
      expect(f('China')).toContain('{__ich_yaxis_race_1_0|China}');
      const rich = axisLabel.rich as Record<string, Record<string, unknown>>;
      expect(rich.__ich_yaxis_race_0_1.backgroundColor).toEqual({
        image: '/flags/USA.svg',
      });
    });

    it('plain string yAxis.formatLabel works (no rich block emitted)', () => {
      const { option } = resolveBarOptions(frame([100, 200, 150, 80, 60]), {
        variant: 'race',
        yAxis: { formatLabel: (name) => `→ ${name}` },
      });
      const yAxis = option.yAxis as Record<string, unknown>;
      const axisLabel = yAxis.axisLabel as Record<string, unknown>;
      const f = axisLabel.formatter as (v: string | number, i: number) => string;
      expect(f('USA', 0)).toBe('→ USA');
      expect(axisLabel.rich).toBeUndefined();
    });

    describe('with colorByCategory', () => {
      it('emits one color per racer (categories palette)', () => {
        const { option } = resolveBarOptions(frame([100, 200, 150, 80, 60]), {
          variant: 'race',
          colorByCategory: true,
        });
        const color = option.color as string[];
        expect(color).toHaveLength(racers.length);
      });

      it('sets series[0].colorBy to "data" so each racer is painted distinctly', () => {
        const { option } = resolveBarOptions(frame([100, 200, 150, 80, 60]), {
          variant: 'race',
          colorByCategory: true,
        });
        const series = (option.series as Record<string, unknown>[])[0];
        expect(series.colorBy).toBe('data');
      });

      it('hides the legend in race mode too', () => {
        const { option } = resolveBarOptions(frame([100, 200, 150, 80, 60]), {
          variant: 'race',
          colorByCategory: true,
        });
        const legend = option.legend as Record<string, unknown>;
        expect(legend.show).toBe(false);
      });

      it('preserves notMerge: false (frame-to-frame animation still works)', () => {
        const result = resolveBarOptions(frame([100, 200, 150, 80, 60]), {
          variant: 'race',
          colorByCategory: true,
        });
        expect(result.notMerge).toBe(false);
      });

      it('honors colorMap keyed by racer name', () => {
        const { option } = resolveBarOptions(frame([100, 200, 150, 80, 60]), {
          variant: 'race',
          colorByCategory: true,
          colorMap: { USA: '#3c3b6e', China: '#de2910' },
        });
        const color = option.color as string[];
        expect(color[0]).toBe('#3c3b6e');
        expect(color[1]).toBe('#de2910');
      });
    });
  });

  describe('labelFontSize propagation', () => {
    // Two paths emit a `series.label`: `showLabel: true` on a non-race
    // bar, and the always-on race value label. The global knob must
    // drive both; if either branch falls back to ECharts' built-in 12 px
    // default, users who shrink/enlarge labels see inconsistent sizing
    // across variants.

    it('non-race series.label.fontSize defaults to DEFAULT_LABEL_FONT_SIZE when showLabel: true', () => {
      const { option } = resolveBarOptions(singleSeriesData, {
        series: { '*': { showLabel: true } },
      });
      const series = (option.series as Record<string, unknown>[])[0];
      const label = series.label as Record<string, unknown>;
      expect(label.fontSize).toBe(DEFAULT_LABEL_FONT_SIZE);
    });

    it('non-race series.label.fontSize honors ChartOptions.labelFontSize', () => {
      const { option } = resolveBarOptions(singleSeriesData, {
        labelFontSize: 18,
        series: { '*': { showLabel: true } },
      });
      const series = (option.series as Record<string, unknown>[])[0];
      const label = series.label as Record<string, unknown>;
      expect(label.fontSize).toBe(18);
    });

    it('race series.label.fontSize defaults to DEFAULT_LABEL_FONT_SIZE', () => {
      const { option } = resolveBarOptions(frame([100, 200, 150, 80, 60]), {
        variant: 'race',
      });
      const series = (option.series as Record<string, unknown>[])[0];
      const label = series.label as Record<string, unknown>;
      expect(label.fontSize).toBe(DEFAULT_LABEL_FONT_SIZE);
    });

    it('race series.label.fontSize honors ChartOptions.labelFontSize', () => {
      const { option } = resolveBarOptions(frame([100, 200, 150, 80, 60]), {
        variant: 'race',
        labelFontSize: 20,
      });
      const series = (option.series as Record<string, unknown>[])[0];
      const label = series.label as Record<string, unknown>;
      expect(label.fontSize).toBe(20);
    });
  });
});
