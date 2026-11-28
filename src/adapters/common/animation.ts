import type { ChartOptions } from '../../types.js';

const DURATION_KEYS = ['animationDuration', 'animationDurationUpdate'] as const;
export const ANIMATION_OPTION_KEYS = ['animation', ...DURATION_KEYS] as const;

// These native series define local timing defaults that shadow the root.
const SERIES_WITH_TIMING_DEFAULTS = new Set(['pie', 'sankey', 'tree', 'treemap']);

export function getAnimationDuration(value: unknown): number | undefined {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : undefined;
}

export function applyChartAnimationOptions(
  option: Record<string, unknown>,
  options: ChartOptions,
): Record<string, unknown> {
  const overrides: Record<string, unknown> = {};
  const durations: Partial<Record<(typeof DURATION_KEYS)[number], unknown>> = {};
  const raw = options.echarts;

  if (typeof options.animation === 'boolean' && raw?.animation === undefined &&
      option.animation !== options.animation) {
    overrides.animation = options.animation;
  }

  for (const key of DURATION_KEYS) {
    const shared = getAnimationDuration(options[key]);
    const native = raw?.[key];
    if (shared === undefined && native === undefined) continue;
    // Adapter-supplied root values already incorporate the shared duration
    // and any variant rule, such as race.frameDuration.
    durations[key] = native !== undefined ? native : option[key] ?? shared;
  }

  if (Object.keys(durations).length === 0) {
    return Object.keys(overrides).length === 0 ? option : { ...option, ...overrides };
  }

  const resolved: Record<string, unknown> = { ...option, ...overrides, ...durations };
  if (option.series === undefined) return resolved;

  const applySeriesDurations = (value: unknown) => {
    if (!value || typeof value !== 'object' || Array.isArray(value)) return value;
    const series = value as Record<string, unknown>;
    if (typeof series.type !== 'string' || !SERIES_WITH_TIMING_DEFAULTS.has(series.type)) return value;

    const next = { ...series };
    for (const key of DURATION_KEYS) {
      if (durations[key] !== undefined && (raw?.series === undefined || series[key] === undefined)) {
        next[key] = durations[key];
      }
    }
    return next;
  };
  resolved.series = Array.isArray(option.series)
    ? option.series.map(applySeriesDurations)
    : applySeriesDurations(option.series);
  return resolved;
}
