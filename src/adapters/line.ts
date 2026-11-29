import type {
  AxisType,
  LineData,
  AreaData,
  LineChartOptions,
  AreaChartOptions,
  SeriesOptions,
  XYBandOptions,
} from '../types.js';
import type { CustomSeriesRenderItem } from 'echarts';
import { mixOklab } from '@bndynet/color-hub';
import type { ChartSetupResult, RenderContext } from './index.js';
import { buildSparkAreaGradient, resolveColors } from '../utils.js';
import {
  buildTitle,
  buildLegend,
  buildGrid,
  buildXAxis,
  buildYAxis,
  buildSparkYAxis,
  buildTooltip,
  buildSparkTooltip,
  buildEmphasisBlur,
  getLabelFontSize,
  applyXYInteractionOptions,
  applyXYPerformanceDefaults,
  getAutoSeriesProgressive,
  mergeXYOptionOverrides,
  resolveXAxisType,
} from './common/index.js';
import { resolveRaceFrameDuration, resolveRaceLabelHeadroom } from './common/race-utils.js';
import { getAnimationDuration } from './common/animation.js';
import { normalizeTimeValue } from './common/date-utils.js';
import { buildBandPolygon, type BandSample } from './common/band-polygon.js';
import {
  getSeriesOpts,
  getYAxisCount,
  getYAxisStackId,
  applyMarkLines,
  applyMarkPoints,
  applySeriesProgressiveOptions,
} from './common/series-utils.js';

export function resolveLineOptions(
  data: LineData,
  options: LineChartOptions,
  ctx?: RenderContext,
): ChartSetupResult {
  const variant = options.variant ?? 'default';

  if (variant === 'race') {
    return resolveLineRaceOptions(data, options, ctx);
  }

  const xAxisType = resolveXAxisType(data, options);
  const isTime = xAxisType === 'time';
  const seriesNames = data.series.map((s) => s.name);
  const isSpark = variant === 'spark';
  const xAxis = buildXAxis(data, options, isTime);
  if (isSpark) xAxis[0].show = false;

  const yAxisCount = getYAxisCount(data, options);
  const colors = resolveColors(seriesNames, options);
  const lineSeries = buildLineSeries(data, options, xAxisType, false);
  const bandSeries = isSpark ? [] : buildBandSeries(data, options, colors, xAxisType);
  if (bandSeries.length > 0) raisePrimarySeriesAboveBands(lineSeries);

  const eOption: Record<string, unknown> = {
    title: buildTitle(options),
    legend: isSpark
      ? { show: false }
      : buildLegend(seriesNames, options),
    grid: isSpark
      ? { top: 0, right: 0, bottom: 0, left: 0, containLabel: false }
      : buildGrid(options, { names: seriesNames }),
    xAxis,
    yAxis: isSpark
      ? buildSparkYAxis(options, yAxisCount)
      : buildYAxis(options, yAxisCount),
    tooltip: isSpark
      ? buildSparkTooltip(options, ctx)
      : buildTooltip(options, 'axis', 'cross', isTime, ctx),
    series: [
      ...lineSeries,
      ...bandSeries,
    ],
  };

  applyXYInteractionOptions(eOption, options, !isSpark && (options.legend?.show ?? true));
  applyXYPerformanceDefaults(eOption, data, xAxisType, options);

  const merged = mergeXYOptionOverrides(eOption, options);
  applyMarkLines(merged, options);
  merged.color = colors;
  return { option: merged };
}

// ---------------------------------------------------------------------------
// Race variant
// ---------------------------------------------------------------------------

/**
 * The text painted by a line-race endLabel. Centralized so the adaptive
 * headroom calculation (which runs before ECharts paints anything) uses
 * the exact same string ECharts will eventually render — no risk of the
 * estimate diverging from the actual label width.
 *
 * Null/undefined values produce a trailing-space-free string so they
 * contribute their minimum width — matches what ECharts shows when a
 * series has no current value.
 */
function formatRaceLineLabel(
  seriesName: string,
  value: number | string | null | undefined,
): string {
  if (value === null || value === undefined) return seriesName;
  return `${seriesName} ${value}`;
}

/**
 * Builds an ECharts line-race option from a single frame of {@link LineData}.
 *
 * Per frame the caller provides:
 *   - `data.categories` — the x-axis points visible at the current frame
 *     (typically a growing list of time / step labels)
 *   - `data.series[i].name` — racer identity (must stay stable across frames;
 *     ECharts diffs series by name to animate the transition)
 *   - `data.series[i].data` — the trail of each racer up to the current frame
 *
 * Unlike bar race, lines aren't sorted — the visual race is the leading edge
 * of each line growing rightward. An animated end-label tracks each line's
 * latest value via `series.endLabel` + `valueAnimation`.
 *
 * The animation between frames is driven by the consumer calling
 * `chart.setData(nextFrame)` on their own interval; we emit `notMerge: false`
 * so ECharts merges the new option into the previous one and animates the
 * value/position transitions.
 */
function resolveLineRaceOptions(
  data: LineData,
  options: LineChartOptions,
  ctx?: RenderContext,
): ChartSetupResult {
  const race = options.race ?? {};
  const frameDuration = resolveRaceFrameDuration(
    getAnimationDuration(race.frameDuration) ?? getAnimationDuration(options.animationDurationUpdate),
    ctx,
  );
  const showValueLabel = race.showValueLabel ?? true;

  // Match the heuristic from the default path, with the same `dateFormat`
  // opt-in. Race streams are the primary place users want to force a time
  // axis (so existing points stay pinned across frames); honoring the
  // explicit signal prevents the axis from flipping mid-stream when the
  // category array briefly fails the digit-length heuristic (e.g. crosses
  // the epoch `0`).
  const xAxisType = resolveXAxisType(data, options);
  const isTime = xAxisType === 'time';
  const seriesNames = data.series.map((s) => s.name);
  const yAxisCount = getYAxisCount(data, options);

  // End labels are drawn just outside the right edge of each line and need
  // grid headroom; otherwise they get clipped (same constraint as bar race
  // value labels). Reserve space adaptively from the widest "<name> <value>"
  // string in the current frame (canvas-measured when the DOM is available,
  // char-count estimate otherwise). The engine's high-water mark
  // (`ctx.maxRaceGridRight`) keeps the reserve monotonic across frames so
  // value-digit flips don't jitter the plot area.
  // Skip entirely when end labels are hidden — there's nothing to make
  // room for.
  const grid = buildGrid(options, { names: seriesNames });
  if (options.grid?.right === undefined && showValueLabel) {
    const labels = data.series.map((s) =>
      formatRaceLineLabel(s.name, s.data[s.data.length - 1]),
    );
    grid.right = resolveRaceLabelHeadroom(labels, ctx);
  }

  const xAxis = buildXAxis(data, options, isTime);
  // Streaming smoothness fix: on a time axis, pin the left edge of the
  // domain to the first category. Without this, ECharts auto-fits min/max
  // every frame, so existing points slide left as new ones arrive — the
  // line looks like it's being compressed rather than extended. Pinning
  // min keeps existing pixels stable. We only touch the leading edge;
  // users wanting full-domain pinning (no right-edge drift either) should
  // set `xAxis.max` explicitly — see README "Line Race".
  //
  // We check the BUILT axis (not raw user options) so this also kicks in
  // when the user passed a bogus value (e.g. NaN) that buildXAxis stripped.
  if (xAxisType !== 'category' && data.categories.length > 0) {
    const first = xAxis[0] as Record<string, unknown>;
    if (first.min === undefined) {
      first.min = isTime ? normalizeTimeValue(data.categories[0]) : data.categories[0];
    }
  }

  const labelFontSize = getLabelFontSize(options);
  const colors = resolveColors(seriesNames, options);
  const series = buildLineSeries(data, options, xAxisType, false);
  for (const s of series) {
    // Merge updates must clear the previous binding when a series returns to axis 0.
    s.yAxisIndex ??= 0;
    // Keep points matched by their X coordinate when a rolling window drops
    // old observations and shifts the array indices of the remaining points.
    if (s.type === 'line') {
      s.encode = xAxisType === 'category' ? null : { itemId: 0 };
    }
    s.showSymbol = false;
    if (showValueLabel) {
      s.endLabel = {
        show: true,
        valueAnimation: true,
        // `ChartOptions.labelFontSize` — line-race tracking labels are
        // canvas-rendered text, same contract as the non-race `showLabel`
        // path inside `buildLineSeries` below.
        fontSize: labelFontSize,
        formatter: (params: { seriesName?: string; value?: unknown }) => {
          const raw = params.value;
          const v = Array.isArray(raw) ? raw[raw.length - 1] : raw;
          return formatRaceLineLabel(
            params.seriesName ?? '',
            v as number | string | null | undefined,
          );
        },
      };
    } else {
      s.endLabel = { show: false };
    }
  }
  const bandSeries = buildBandSeries(data, options, colors, xAxisType);
  if (bandSeries.length > 0) raisePrimarySeriesAboveBands(series);

  const eOption: Record<string, unknown> = {
    title: buildTitle(options),
    legend: buildLegend(seriesNames, options),
    grid,
    xAxis,
    yAxis: buildYAxis(options, yAxisCount),
    tooltip: buildTooltip(options, 'axis', 'cross', isTime, ctx),
    series: [...series, ...bandSeries],
    animationDuration: getAnimationDuration(options.animationDuration) ?? 0,
    animationDurationUpdate: frameDuration,
    animationEasing: 'linear',
    animationEasingUpdate: 'linear',
  };

  applyXYInteractionOptions(eOption, options, options.legend?.show ?? true);
  applyXYPerformanceDefaults(eOption, data, xAxisType, options);

  const merged = mergeXYOptionOverrides(eOption, options);
  applyMarkLines(merged, options, true);
  merged.color = colors;
  return { option: merged, notMerge: false };
}

export function resolveAreaOptions(
  data: AreaData,
  options: AreaChartOptions,
  ctx?: RenderContext,
): Record<string, unknown> {
  const xAxisType = resolveXAxisType(data, options);
  const isTime = xAxisType === 'time';
  const seriesNames = data.series.map((s) => s.name);
  const variant = options.variant ?? 'default';
  const isSpark = variant === 'spark';
  const xAxis = buildXAxis(data, options, isTime);
  if (isSpark) xAxis[0].show = false;

  const yAxisCount = getYAxisCount(data, options);
  const colors = resolveColors(seriesNames, options);
  const lineSeries = buildLineSeries(data, options, xAxisType, true);
  const bandSeries = isSpark ? [] : buildBandSeries(data, options, colors, xAxisType);
  if (bandSeries.length > 0) raisePrimarySeriesAboveBands(lineSeries);

  const eOption: Record<string, unknown> = {
    title: buildTitle(options),
    legend: isSpark
      ? { show: false }
      : buildLegend(seriesNames, options),
    grid: isSpark
      ? { top: 0, right: 0, bottom: 0, left: 0, containLabel: false }
      : buildGrid(options, { names: seriesNames }),
    xAxis,
    yAxis: isSpark
      ? buildSparkYAxis(options, yAxisCount)
      : buildYAxis(options, yAxisCount),
    tooltip: isSpark
      ? buildSparkTooltip(options, ctx)
      : buildTooltip(options, 'axis', 'cross', isTime, ctx),
    series: [
      ...lineSeries,
      ...bandSeries,
    ],
  };

  applyXYInteractionOptions(eOption, options, !isSpark && (options.legend?.show ?? true));

  const merged = mergeXYOptionOverrides(eOption, options);
  applyMarkLines(merged, options);
  merged.color = colors;

  // Spark area fill is a per-series gradient derived from each series color;
  // the gradient lives on the series, so we apply it after merge to ensure
  // user-provided `echarts.series` (if any) still receives the fill.
  if (isSpark) {
    applySparkAreaGradient(merged, colors);
  }

  return merged;
}

function applySparkAreaGradient(
  option: Record<string, unknown>,
  colors: ReadonlyArray<string>,
): void {
  const series = option.series as Record<string, unknown>[] | undefined;
  if (!Array.isArray(series)) return;
  series.forEach((s, i) => {
    const hex = colors[i] ?? colors[0];
    if (hex) s.areaStyle = { color: buildSparkAreaGradient(hex) };
  });
}

function raisePrimarySeriesAboveBands(series: Record<string, unknown>[]): void {
  for (const item of series) item.z = 2;
}

const DEFAULT_BAND_OPACITY = 0.18;

/**
 * Build one custom polygon series for each requested band. Stacking two line
 * series is not reliable for arbitrary [x, y] data on a value axis: ECharts'
 * treats the second series as an offset from zero in that case. A polygon
 * keeps the fill anchored to the actual lower/upper values at every x while
 * leaving the user's line series untouched.
 */
function buildBandSeries(
  data: LineData,
  options: LineChartOptions | AreaChartOptions,
  colors: ReadonlyArray<string>,
  xAxisType: AxisType,
): Record<string, unknown>[] {
  if (!options.bands || options.bands.length === 0) return [];

  const xValues = xAxisType === 'time' ? data.categories.map(normalizeTimeValue) : data.categories;
  const seriesByName = new Map(data.series.map((series) => [series.name, series]));
  const colorByName = new Map(data.series.map((series, index) => [series.name, colors[index]]));
  const output: Record<string, unknown>[] = [];

  options.bands.forEach((band: XYBandOptions, bandIndex) => {
    const [firstName, secondName] = band.between;
    const first = seriesByName.get(firstName);
    const second = seriesByName.get(secondName);
    if (!first || !second) return;
    const yAxisIndex = getSeriesOpts(firstName, options).yAxisIndex ?? 0;
    if (yAxisIndex !== (getSeriesOpts(secondName, options).yAxisIndex ?? 0)) return;

    const segments: BandSample[][] = [];
    let current: BandSample[] = [];

    const commitSegment = (): void => {
      if (current.length >= 2) segments.push(current);
      current = [];
    };

    for (let i = 0; i < data.categories.length; i++) {
      const firstValue = first.data[i];
      const secondValue = second.data[i];
      const x = xAxisType === 'category' ? i : xValues[i];

      if (firstValue === null || secondValue === null ||
          !Number.isFinite(firstValue) || !Number.isFinite(secondValue)) {
        commitSegment();
        continue;
      }

      current.push({ x, first: firstValue, second: secondValue });
    }
    commitSegment();
    if (segments.length === 0) return;

    const opacity = Number.isFinite(band.opacity)
      ? Math.min(1, Math.max(0, band.opacity as number))
      : DEFAULT_BAND_OPACITY;
    const firstColor = colorByName.get(firstName);
    const secondColor = colorByName.get(secondName);
    // Use a perceptual midpoint for the implicit fill color. An explicit
    // bands.color remains the highest-priority override.
    const color = band.color ?? (
      firstColor && secondColor
        ? mixOklab(firstColor, secondColor, 0.5)
        : firstColor ?? secondColor
    );
    const renderItem: CustomSeriesRenderItem = (params, api) => {
      const segment = segments[params.dataIndex];
      if (!segment) return null;

      const points = buildBandPolygon(segment, (point) => api.coord(point));
      if (points.length < 4) return null;

      return {
        type: 'polygon',
        shape: { points },
        style: {
          ...(color ? { fill: color } : {}),
          opacity,
        },
      };
    };

    output.push({
      type: 'custom',
      id: `__icharts_band_${bandIndex}`,
      name: `__icharts_band_${bandIndex}`,
      coordinateSystem: 'cartesian2d',
      yAxisIndex,
      // These values identify polygons. Their vertices use the same axes as
      // the boundary lines and are clipped to the plot after zooming.
      encode: { x: -1, y: -1 },
      data: segments.map((_, index) => index),
      renderItem,
      clip: true,
      silent: true,
      legendHoverLink: false,
      tooltip: { show: false },
      z: 1,
    });
  });

  return output;
}

// ---------------------------------------------------------------------------
// Internals
// ---------------------------------------------------------------------------

const LINE_SAMPLING_MODES = new Set<SeriesOptions['sampling']>([
  'none', 'lttb', 'minmax', 'average', 'min', 'max', 'sum',
]);

function buildLineSeries(
  data: LineData,
  options: LineChartOptions | AreaChartOptions,
  xAxisType: AxisType,
  isArea: boolean,
): Record<string, unknown>[] {
  const isSpark = options.variant === 'spark';
  const xValues = xAxisType === 'time' ? data.categories.map(normalizeTimeValue) : data.categories;

  return data.series.map((s) => {
    const so = getSeriesOpts(s.name, options);

    const seriesType = so.type ?? 'line';

    const series: Record<string, unknown> = {
      name: s.name,
      type: seriesType,
      data: xAxisType !== 'category'
        ? s.data.map((v, i) => [xValues[i], v])
        : s.data,
    };

    if (seriesType === 'line') {
      // Keep dense continuous axes clear unless the caller requests markers.
      if (xAxisType !== 'category' && so.showPoints === undefined) {
        series.showSymbol = false;
      }
      if (isSpark) {
        series.symbolSize = 0;
      }

      if (isArea) {
        series.areaStyle = isSpark ? {} : { opacity: 0.8 };
      }
    }

    if (options.stacked) {
      series.stack = getYAxisStackId(so.yAxisIndex);
    }

    if (so.yAxisIndex !== undefined) series.yAxisIndex = so.yAxisIndex;

    if (seriesType === 'line') {
      const { step, sampling } = so;
      const lineStep = step === 'start' || step === 'middle' || step === 'end' ? step : false;
      // Explicit defaults clear stale values when a race series is merged.
      series.connectNulls = so.connectNulls === true;
      series.step = lineStep;
      series.sampling = LINE_SAMPLING_MODES.has(sampling) ? sampling : 'none';
      series.smooth = lineStep ? false : so.smooth ?? false;
      if (so.showPoints !== undefined) series.showSymbol = so.showPoints;

      applySeriesProgressiveOptions(series, so, getAutoSeriesProgressive(s.data.length, xAxisType));

      if (so.lineWidth !== undefined) {
        series.lineStyle = { width: so.lineWidth };
      }
      if (so.lineStyle) {
        series.lineStyle = {
          ...(series.lineStyle as Record<string, unknown> ?? {}),
          type: so.lineStyle,
        };
      }
    }

    if (so.showLabel) {
      series.label = {
        show: true,
        position: so.labelPosition ?? 'top',
        fontSize: getLabelFontSize(options),
      };
    }

    applyMarkPoints(series, so);

    // Each line/area series is its own legend entry → focus 'series' fades the
    // other series when this one is hovered / highlighted (opt-in).
    Object.assign(series, buildEmphasisBlur(options.emphasis, 'series'));

    return series;
  });
}
