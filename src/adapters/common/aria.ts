import type { ChartOptions } from '../../types.js';

function readRecord(value: unknown): Record<string, unknown> | undefined {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? value as Record<string, unknown>
    : undefined;
}

export function applyChartAriaOptions(
  option: Record<string, unknown>,
  aria: ChartOptions['aria'],
): Record<string, unknown> {
  if (!aria) return option;

  // The adapter has already applied the raw ECharts option. Keep native
  // settings, including label/decal settings beyond the shared fields.
  const native = readRecord(option.aria);
  const nativeLabel = readRecord(native?.label);
  const enabled = typeof aria.enabled === 'boolean' ? aria.enabled : true;
  // Explicit null resets an old custom description on merged updates.
  const description = typeof aria.description === 'string' ? aria.description : null;
  const nativeDescription = nativeLabel?.description;
  const label = { ...nativeLabel, description: nativeDescription === undefined ? description : nativeDescription };
  return { ...option, aria: { ...native, enabled: native?.enabled ?? enabled, label } };
}

export function isChartAriaLabelEnabled(value: unknown): boolean {
  const aria = readRecord(value);
  // ECharts still accepts the deprecated `show` as an alias for `enabled`.
  return aria !== undefined && Boolean(aria.show ?? aria.enabled ?? true) &&
    Boolean(readRecord(aria.label)?.enabled ?? true);
}
