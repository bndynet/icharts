import type { XYData, XYChartOptions, SeriesMarkLine, SeriesOptions } from '../../types.js';
import { normalizeTimeValue } from './date-utils.js';
import type { AutoSeriesProgressiveOptions } from './performance.js';

export function getSeriesOpts(name: string, options: XYChartOptions): SeriesOptions {
  const wildcard = options.series?.['*'] ?? {};
  const named = options.series?.[name] ?? {};
  return { ...wildcard, ...named };
}

/** ECharts groups by stack name even when series use different Y axes. */
export function getYAxisStackId(yAxisIndex = 0): string {
  return yAxisIndex === 0 ? 'Total' : `Total:y${yAxisIndex}`;
}

export function getYAxisCount(data: XYData, options: XYChartOptions): number {
  let count = Array.isArray(options.yAxis) ? Math.max(1, options.yAxis.length) : 1;
  if (options.series) {
    for (const s of data.series) {
      const so = getSeriesOpts(s.name, options);
      if (so.yAxisIndex !== undefined && so.yAxisIndex + 1 > count) {
        count = so.yAxisIndex + 1;
      }
    }
  }
  return count;
}

export function applySeriesProgressiveOptions(
  series: Record<string, unknown>,
  so: SeriesOptions,
  auto: AutoSeriesProgressiveOptions = {},
): void {
  if (so.progressive !== undefined) {
    series.progressive = so.progressive;
  } else if (auto.progressive !== undefined) {
    series.progressive = auto.progressive;
  }
  if (so.progressiveThreshold !== undefined) {
    series.progressiveThreshold = so.progressiveThreshold;
  } else if (so.progressive === undefined && auto.progressiveThreshold !== undefined) {
    series.progressiveThreshold = auto.progressiveThreshold;
  }
  if (so.progressiveChunkMode !== undefined) {
    series.progressiveChunkMode = so.progressiveChunkMode;
  }
}

interface MarkLineAxis {
  type?: string;
  data?: unknown;
}

function getMarkLineAxis(axes: unknown, index: number): MarkLineAxis | undefined {
  return (Array.isArray(axes) ? axes[index] : index === 0 ? axes : undefined) as MarkLineAxis | undefined;
}

function resolveMarkLineCoordinate(axis: MarkLineAxis | undefined, value: unknown): number | undefined {
  const categories = Array.isArray(axis?.data) ? axis.data : undefined;
  const type = axis?.type ?? (categories ? 'category' : 'value');
  if (type === 'category') {
    if (typeof value === 'string' && categories) {
      const index = categories.findIndex((item: unknown) => {
        const label = item && typeof item === 'object' && 'value' in item ? item.value : item;
        return (typeof label === 'string' || typeof label === 'number') && String(label) === value;
      });
      return index >= 0 ? index : undefined;
    }
    return typeof value === 'number' && Number.isInteger(value) && value >= 0 &&
      (!categories || value < categories.length) ? value : undefined;
  }

  const normalized = type === 'time' && (typeof value === 'string' || typeof value === 'number')
    ? normalizeTimeValue(value)
    : value;
  return typeof normalized === 'number' && Number.isFinite(normalized) ? normalized : undefined;
}

function buildMarkLine(
  line: SeriesMarkLine,
  xAxis: MarkLineAxis | undefined,
  yAxis: MarkLineAxis | undefined,
): Record<string, unknown> | [Record<string, unknown>, Record<string, unknown>] | undefined {
  if (line === 'average' || line === 'min' || line === 'max') {
    return {
      type: line,
      name: line.charAt(0).toUpperCase() + line.slice(1),
      label: { position: 'start', align: 'right', verticalAlign: 'middle', distance: 8 },
    };
  }
  if (!line || typeof line !== 'object') return undefined;

  const onX = line.xAxis !== undefined;
  if (onX === (line.yAxis !== undefined)) return undefined;
  const value = onX ? line.xAxis : line.yAxis;
  const coordinate = resolveMarkLineCoordinate(onX ? xAxis : yAxis, value);
  if (coordinate === undefined) return undefined;

  // Use full-span endpoints so ECharts skips its statistic-line rounding.
  // Only the transverse coordinate uses infinity, to follow the grid edges.
  const name = typeof line.name === 'string' ? line.name : undefined;
  return [
    {
      coord: onX ? [coordinate, -Infinity] : [-Infinity, coordinate],
      value,
      name,
      label: { position: 'insideEndTop', ...(name ? { formatter: '{b}' } : {}) },
    },
    { coord: onX ? [coordinate, Infinity] : [Infinity, coordinate] },
  ];
}

/** Apply typed mark lines to generated XY series using the effective axes. */
export function applyMarkLines(
  option: Record<string, unknown>,
  options: XYChartOptions,
  clearStale = false,
): void {
  if (options.echarts?.series !== undefined || !Array.isArray(option.series)) return;
  if (!options.series && !clearStale) return;

  const xAxis = getMarkLineAxis(option.xAxis, 0);
  for (const series of option.series as Record<string, unknown>[]) {
    if ((series.type !== 'line' && series.type !== 'bar') || typeof series.name !== 'string') continue;
    const { markLines } = getSeriesOpts(series.name, options);
    if (Array.isArray(markLines) && markLines.length > 0) {
      const yAxis = getMarkLineAxis(option.yAxis, typeof series.yAxisIndex === 'number' ? series.yAxisIndex : 0);
      const data = markLines.map((line) => buildMarkLine(line, xAxis, yAxis)).filter((line) => line !== undefined);
      if (data.length > 0) {
        series.markLine = { symbol: ['none', 'none'], data };
        continue;
      }
    }
    // Line race merges the existing series; omission alone keeps its old marks.
    if (clearStale) series.markLine = null;
  }
}

export function applyMarkPoints(series: Record<string, unknown>, so: SeriesOptions): void {
  if (!so.markPoints || so.markPoints.length === 0) return;
  series.markPoint = {
    data: so.markPoints.map((type) => ({
      type,
      name: type.charAt(0).toUpperCase() + type.slice(1),
    })),
  };
}
