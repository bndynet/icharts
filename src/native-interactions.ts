import type { ECharts } from 'echarts';
import type { AnyChartOptions } from './types.js';

type Option = Record<string, unknown>;
type Component = 'legend' | 'dataZoom';
type RangeMode = 'percent' | 'value';

interface LiveComponent {
  option?: unknown;
  settledOption?: unknown;
  componentIndex: number;
  getRangePropMode?(): readonly RangeMode[];
}

interface SnapshotEntry {
  index: number;
  configured: Option;
  live: Option;
  mode?: readonly RangeMode[];
}

export interface NativeInteractionSnapshot {
  legend?: SnapshotEntry[];
  dataZoom?: SnapshotEntry[];
  zoomAxisTypes?: string;
}

export interface NativeInteractionReset {
  legend?: boolean;
  dataZoom?: boolean;
}

function record(value: unknown): Option | undefined {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    ? value as Option : undefined;
}

function blocks(value: unknown): unknown[] {
  return Array.isArray(value) ? value : value == null ? [] : [value];
}

function zoomAxisTypes(option: Option): string {
  return JSON.stringify(['xAxis', 'yAxis'].map((axis) =>
    blocks(option[axis]).map((entry) => {
      const config = record(entry);
      return config?.type ?? (config?.data !== undefined ? 'category' : 'value');
    })));
}

export function nativeInteractionReset(
  previous: AnyChartOptions,
  patch?: AnyChartOptions,
): NativeInteractionReset {
  if (!patch) return {};
  const rawChanged = 'echarts' in patch;
  const hasSelection = (value: unknown) => blocks(value).some((block) =>
    Object.prototype.hasOwnProperty.call(record(block) ?? {}, 'selected'));
  return {
    legend: rawChanged && (hasSelection(patch.echarts?.legend) || hasSelection(previous.echarts?.legend)),
    dataZoom: 'dataZoom' in patch || (rawChanged &&
      (patch.echarts?.dataZoom !== undefined || previous.echarts?.dataZoom !== undefined)),
  };
}

/** Read only the live controls. ECharts' getOption() otherwise clones all series data. */
export function captureNativeInteractions(chart: ECharts, previous: Option): NativeInteractionSnapshot {
  const snapshot: NativeInteractionSnapshot = {};
  const controlTypes = (['legend', 'dataZoom'] as const).filter((key) => blocks(previous[key]).some(record));
  if (!controlTypes.length) return snapshot;
  if (controlTypes.includes('dataZoom')) snapshot.zoomAxisTypes = zoomAxisTypes(previous);

  // ECharts 6 exposes its component models at runtime but omits getModel from
  // its public types. Fall back to getOption if that access is unavailable.
  const model = (chart as unknown as {
    getModel?(): { queryComponents?(query: { mainType: Component }): LiveComponent[] } | undefined;
  }).getModel?.();
  const liveOption = !model?.queryComponents ? chart.getOption?.() : undefined;
  for (const key of controlTypes) {
    const liveComponents = model?.queryComponents
      ? new Map(model.queryComponents({ mainType: key }).map((component) => [component.componentIndex, component]))
      : undefined;
    const liveBlocks = blocks(liveOption?.[key]);
    snapshot[key] = blocks(previous[key]).flatMap((entry, index) => {
      const configured = record(entry);
      const component = liveComponents?.get(index);
      const live = record(component?.option ?? liveBlocks[index]);
      if (!configured || !live) return [];
      const mode = component?.getRangePropMode?.();
      // Keep the requested range, which can extend beyond today's axis bounds.
      const range = record(component?.settledOption) ?? live;
      // The next theme application can mutate the live models before setOption.
      const saved = key === 'legend'
        ? { selectedMode: live.selectedMode, selected: { ...record(live.selected) } }
        : { start: range.start, end: range.end, startValue: range.startValue, endValue: range.endValue, rangeMode: live.rangeMode };
      return [{ index, configured, live: saved, mode: mode?.slice() }];
    });
  }
  return snapshot;
}

const AXIS_TARGETS = ['xAxis', 'yAxis', 'radiusAxis', 'angleAxis', 'singleAxis'] as const;

function sameTargets(previous: Option, next: Option): boolean {
  return previous.type === next.type && previous.orient === next.orient &&
    AXIS_TARGETS.every((axis) => ['Id', 'Index'].every((suffix) => {
      const before = blocks(previous[axis + suffix]);
      const after = blocks(next[axis + suffix]);
      return before.length === after.length && before.every((value, i) => value === after[i]);
    }));
}

function availableLegendNames(legend: Option): Set<string> | undefined {
  if (!Array.isArray(legend.data)) return undefined;
  return new Set(legend.data.flatMap((item: unknown) => {
    const name = typeof item === 'string' ? item : record(item)?.name;
    return typeof name === 'string' ? [name] : [];
  }));
}

function applyLegend(next: Option, previous: Option, reset: boolean, fullReplace: boolean): Option {
  // The independent HTML legend controls highlighting rather than visibility.
  if (!reset && (next.selectedMode === false || previous.selectedMode === false)) return next;
  const names = availableLegendNames(next);
  const selection = record(previous.selected);
  if (!selection || (reset && fullReplace)) return next;

  const retained = Object.entries(selection).flatMap(([name, selected]) =>
    (!names || names.has(name)) && typeof selected === 'boolean' ? [[name, reset || selected]] : []);
  if (!retained.length) return next;
  const carried = Object.fromEntries(retained);
  const configured = record(next.selected);
  return { ...next, selected: reset ? { ...carried, ...configured } : { ...configured, ...carried } };
}

function applyZoom(
  next: Option,
  previous: SnapshotEntry,
  reset: boolean,
  fullReplace: boolean,
): Option {
  if (reset && fullReplace) return next;

  const zoom = { ...next };
  for (const [index, field] of (['start', 'end'] as const).entries()) {
    const valueField = `${field}Value`;
    if (reset) {
      // An explicit reconfiguration also resets omitted bounds in ECharts merge mode.
      if (zoom[field] == null && zoom[valueField] == null) {
        zoom[field] = index === 0 ? 0 : 100;
        zoom[valueField] = null;
      }
    } else {
      const fallbackMode = Array.isArray(previous.live.rangeMode)
        ? previous.live.rangeMode[index] : undefined;
      const useValue = (previous.mode?.[index] ?? fallbackMode) === 'value';
      const value = previous.live[useValue ? valueField : field];
      if (!(typeof value === 'number' && Number.isFinite(value)) &&
          !(useValue && (typeof value === 'string' || value instanceof Date))) continue;
      zoom[useValue ? valueField : field] = value;
      delete zoom[useValue ? field : valueField];
    }
  }
  return zoom;
}

/** Restore controls in this setOption call, without another render or an action event. */
export function preserveNativeInteractions(
  option: Option,
  state: NativeInteractionSnapshot,
  reset: NativeInteractionReset,
  fullReplace: boolean,
): Option {
  let outgoing = option;
  for (const key of ['legend', 'dataZoom'] as const) {
    const previous = state[key];
    if (!previous?.length) continue;
    const resetControl = !!reset[key] || (key === 'dataZoom' &&
      state.zoomAxisTypes !== undefined && state.zoomAxisTypes !== zoomAxisTypes(option));
    if (resetControl && fullReplace) continue;
    const current = option[key];
    const restored = blocks(current).map((block, index) => {
      const next = record(block);
      if (!next) return block;
      const entry = next.id === undefined
        ? previous.find((entry) => entry.index === index && entry.configured.id === undefined)
        : previous.find(({ configured }) => configured.id === next.id);
      if (!entry) return block;
      if (key === 'legend') return applyLegend(next, entry.live, resetControl, fullReplace);
      return resetControl || sameTargets(entry.configured, next)
        ? applyZoom(next, entry, resetControl, fullReplace) : next;
    });
    if (restored.length) outgoing = { ...outgoing, [key]: Array.isArray(current) ? restored : restored[0] };
  }
  return outgoing;
}
