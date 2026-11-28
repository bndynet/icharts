import type { XYData, XYChartOptions, SeriesOptions } from '../../types.js';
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

export function applyMarkLines(series: Record<string, unknown>, so: SeriesOptions): void {
  if (!so.markLines || so.markLines.length === 0) return;
  series.markLine = {
    symbol: ['none', 'none'],
    data: so.markLines.map((type) => ({
      type,
      name: type.charAt(0).toUpperCase() + type.slice(1),
      label: {
        position: 'start',
        align: 'right',
        verticalAlign: 'middle',
        distance: 8,
      },
    })),
  };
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
