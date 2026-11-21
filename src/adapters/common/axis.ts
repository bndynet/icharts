import type { AxisOptions, AxisType, XYChartOptions, XYData } from '../../types.js';
import { deepMerge } from '../../utils.js';
import { formatDateByPattern, isTimeString, normalizeTimeValue } from './date-utils.js';
import {
  type CompiledRichText,
  mergeCompiledRichStyles,
  safeFormatAxisLabel,
} from './rich-text.js';
import { isAxisBound } from './shared.js';

export function buildXAxis(
  data: XYData,
  options: XYChartOptions,
  isTimeAxis: boolean,
): Record<string, unknown>[] {
  const userAxis: AxisOptions = options.xAxis ?? {};
  const axisType: AxisType =
    userAxis.type ?? (isTimeAxis ? 'time' : 'category');
  const isTime = axisType === 'time';
  const isCategory = axisType === 'category';

  const axis: Record<string, unknown> = {
    type: axisType,
    boundaryGap: isCategory,
    splitLine: { show: false },
    splitArea: { show: false },
  };
  if (userAxis.show !== undefined) {
    axis.show = userAxis.show;
  }

  if (isCategory) {
    axis.data = data.categories;
  }

  const scale = resolveAxisScale(axisType, userAxis);
  if (scale !== undefined) axis.scale = scale;

  if (isAxisBound(userAxis.min)) axis.min = isTime ? normalizeTimeValue(userAxis.min) : userAxis.min;
  if (isAxisBound(userAxis.max)) axis.max = isTime ? normalizeTimeValue(userAxis.max) : userAxis.max;

  if (userAxis.name) {
    axis.name = userAxis.name;
    axis.nameLocation = 'center';
    axis.nameGap = 30;
  }

  applyAxisLabel(
    axis,
    userAxis,
    isTime,
    isCategory ? data.categories : undefined,
    'xaxis',
  );

  if (isTime) {
    const cursorFmt = userAxis.cursorFormat ?? userAxis.dateFormat;
    if (cursorFmt) {
      const fmt = cursorFmt;
      axis.axisPointer = {
        label: {
          formatter: (params: { value: number }) =>
            formatDateByPattern(new Date(params.value), fmt),
        },
      };
    }
  }

  return [axis];
}

/**
 * Build the y-axis (or axes when `count > 1` for dual-axis charts).
 *
 * When `categoryValues` is supplied the **first** axis becomes a category
 * axis with `data: categoryValues` — used by horizontal-bar / bar-race for
 * the racer / category labels on the left edge. Without it the axes default
 * to `type: 'value'`. Per-axis `min` / `max` / `name` / `formatLabel` /
 * `show` are sourced from `options.yAxis` and applied to the first axis only.
 */
export function buildYAxis(
  options: XYChartOptions,
  count = 1,
  categoryValues?: ReadonlyArray<string | number>,
): Record<string, unknown>[] {
  const userAxis: AxisOptions = options.yAxis ?? {};
  const axes: Record<string, unknown>[] = [];
  const isCategory = categoryValues !== undefined;

  for (let i = 0; i < count; i++) {
    const axisType: AxisType =
      isCategory && i === 0
        ? 'category'
        : i === 0 && userAxis.type
          ? userAxis.type
          : 'value';
    const axis: Record<string, unknown> = {
      type: axisType,
      splitArea: { show: false },
      nameLocation: 'center',
      nameGap: 60,
    };
    if (i === 0 && isCategory) {
      axis.data = categoryValues;
    }
    if (i === 0) {
      const scale = resolveAxisScale(axisType, userAxis);
      if (scale !== undefined) axis.scale = scale;
    }
    if (i === 0 && userAxis.show !== undefined) {
      axis.show = userAxis.show;
    }

    if (i === 0 && axisType !== 'category' && isAxisBound(userAxis.min)) axis.min = userAxis.min;
    if (i === 0 && axisType !== 'category' && isAxisBound(userAxis.max)) axis.max = userAxis.max;

    if (i === 0 && userAxis.name) {
      axis.name = userAxis.name;
    }

    if (i === 0) {
      applyAxisLabel(
        axis,
        userAxis,
        axisType === 'time',
        axisType === 'category' ? categoryValues : undefined,
        'yaxis',
      );
    }

    axes.push(axis);
  }

  return axes;
}

/** Build hidden value axes for the indexes selected by spark series. */
export function buildSparkYAxis(count: number): Record<string, unknown>[] {
  return Array.from({ length: count }, () => ({ type: 'value', show: false }));
}

function isOptionObject(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function getAxisGridIndex(axis: Record<string, unknown>, grids: readonly unknown[]): number {
  if (typeof axis.gridIndex === 'number') return axis.gridIndex;
  if (axis.gridId == null) return 0;
  return grids.findIndex((grid) =>
    isOptionObject(grid) && grid.id != null && String(grid.id) === String(axis.gridId),
  );
}

/** Apply tick alignment to the effective Y axes, including raw ECharts overrides. */
export function mergeXYOptionOverrides(
  option: Record<string, unknown>,
  overrides: XYChartOptions['echarts'],
): Record<string, unknown> {
  const merged = deepMerge(option, overrides);
  const axes = merged.yAxis;
  if (!Array.isArray(axes) || axes.length < 2) return merged;

  const grids = Array.isArray(merged.grid) ? merged.grid : [merged.grid];
  const gridsWithReferenceAxis = new Set<number>();
  merged.yAxis = axes.map((axis: unknown) => {
    if (!isOptionObject(axis)) return axis;
    const type = axis.type ?? (axis.data ? 'category' : 'value');
    if (type !== 'value' && type !== 'log') return axis;

    const gridIndex = getAxisGridIndex(axis, grids);
    if (gridIndex < 0) return axis;
    // An explicitly aligned axis cannot be the reference unless it has a fixed interval.
    if (!gridsWithReferenceAxis.has(gridIndex) && (!axis.alignTicks || axis.interval != null)) {
      gridsWithReferenceAxis.add(gridIndex);
      return axis;
    }

    if (axis.alignTicks !== undefined || axis.interval != null) return axis;
    return { ...axis, alignTicks: true };
  });
  return merged;
}

/** Map the user-facing zero-baseline option to ECharts' inverse `scale` flag. */
function resolveAxisScale(axisType: AxisType, userAxis: AxisOptions): boolean | undefined {
  if (axisType === 'category' || userAxis.includeZero === undefined) return undefined;
  return !userAxis.includeZero;
}

/**
 * Wires `userAxis.formatLabel` (and time-axis `dateFormat`) into the given
 * ECharts axis literal.
 *
 * **RichTextSpec support is gated on knowing the tick set upfront.**
 * - `categoryValues` provided → pre-compile each value's `formatLabel` output
 *   so the per-segment styles can be merged into `axisLabel.rich`. ECharts
 *   only renders `{key|text}` markup when the matching key is registered,
 *   which is impossible at runtime (no setOption hook from the formatter).
 *   Pre-computing is the only reliable path.
 * - `categoryValues` omitted (value / time axis) → the user's function is
 *   still called per tick, but RichTextSpec returns are flattened to plain
 *   text (`compileRichText(...).plainText`). Plain string returns work
 *   everywhere. This is documented on `AxisOptions.formatLabel`.
 *
 * Falls back to a raw `dateFormat` formatter when no `formatLabel` is set
 * AND the axis is a time axis. Mutates `axis` in place; no return.
 *
 * Exposed so adapters that hand-author category-axis literals (bar race
 * y-axis, bar horizontal y-axis) can wire RichText support without
 * duplicating the compilation pipeline.
 */
export function applyAxisLabel(
  axis: Record<string, unknown>,
  userAxis: AxisOptions,
  isTimeAxis: boolean,
  categoryValues: ReadonlyArray<string | number> | undefined,
  keyPrefix: string,
): void {
  const existing = (axis.axisLabel as Record<string, unknown> | undefined) ?? {};

  // Collect the formatter config that the formatLabel / dateFormat branches
  // produce, so structural label knobs (rotate) can be merged in one place at
  // the end instead of being duplicated across early-returning branches.
  let formatterConfig: Record<string, unknown> | undefined;

  if (userAxis.formatLabel) {
    const fn = userAxis.formatLabel;
    if (categoryValues !== undefined) {
      const compiled: CompiledRichText[] = categoryValues.map((v, i) =>
        safeFormatAxisLabel(fn, v, i, `${keyPrefix}_${i}`),
      );
      const rich = mergeCompiledRichStyles(compiled);
      // Index by value (string-keyed since ECharts forwards the raw category
      // value as `value`). Duplicate categories: keep the first index, like
      // legend's safeFormatLegendLabel — same defensive contract.
      const valueIndex = new Map<string, number>();
      categoryValues.forEach((v, i) => {
        const key = String(v);
        if (!valueIndex.has(key)) valueIndex.set(key, i);
      });
      const richBlock =
        Object.keys(rich).length > 0 ? { rich } : undefined;
      formatterConfig = {
        formatter: (value: string | number, idx: number): string => {
          const i = valueIndex.get(String(value));
          if (i !== undefined) return compiled[i].text;
          return safeFormatAxisLabel(fn, value, idx, `${keyPrefix}_fallback`).text;
        },
        ...(richBlock ?? {}),
      };
    } else {
      formatterConfig = {
        formatter: (value: string | number, idx: number): string =>
          safeFormatAxisLabel(fn, value, idx, `${keyPrefix}_v`).plainText,
      };
    }
  } else if (isTimeAxis && userAxis.dateFormat) {
    const fmt = userAxis.dateFormat;
    formatterConfig = {
      formatter: (value: number): string =>
        formatDateByPattern(new Date(value), fmt),
    };
  }

  // Structural label knobs (rotate / labelInterval; future hideOverlap
  // belongs here too). They must survive even when no formatter branch ran —
  // a plain category axis with `rotate: 45` still needs its own `axisLabel`
  // block. Merged after the formatter so the two never clobber each other.
  const structural: Record<string, unknown> = {};
  if (userAxis.rotate !== undefined) structural.rotate = userAxis.rotate;
  if (userAxis.labelInterval !== undefined) structural.interval = userAxis.labelInterval;

  if (formatterConfig !== undefined || Object.keys(structural).length > 0) {
    axis.axisLabel = { ...existing, ...formatterConfig, ...structural };
  }
}

export function isTimeCategories(categories: (string | number)[]): boolean {
  if (categories.length === 0) return false;
  let hasRealTimestamp = false;
  const everyValid = categories.every((v) => {
    if (typeof v === 'number') {
      if (v === 0) return true;
      const abs = Math.abs(v);
      if (!Number.isFinite(v) || abs < 1e8 || abs > 8.64e15) return false;
      if (abs >= 1e9) hasRealTimestamp = true;
      return true;
    }
    if (typeof v === 'string') {
      const ok = isTimeString(v);
      if (ok) hasRealTimestamp = true;
      return ok;
    }
    return false;
  });
  return everyValid && hasRealTimestamp;
}

/** Resolve the XY x-axis type while preserving the legacy auto-detection path. */
export function resolveXAxisType(
  data: XYData,
  options: XYChartOptions,
): AxisType {
  const explicit = options.xAxis?.type;
  if (explicit) return explicit;
  if (options.xAxis?.dateFormat !== undefined) return 'time';
  return isTimeCategories(data.categories) ? 'time' : 'category';
}
