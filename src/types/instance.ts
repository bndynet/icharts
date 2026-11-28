import type * as echarts from 'echarts';
import type { ChartOptions } from './base.js';
import type { ChartTheme } from '../themes/types.js';
import type { XYData, XYChartOptions } from './xy.js';
import type { LineVariant, LineData, LineChartOptions } from './line.js';
import type { BarVariant, BarData, BarChartOptions } from './bar.js';
import type { AreaVariant, AreaData, AreaChartOptions } from './area.js';
import type { MapData, MapChartOptions } from './map.js';
import type { PieVariant, PieData, PieConcentricData, PieChartOptions } from './pie.js';
import type { GaugeVariant, GaugeData, GaugeChartOptions } from './gauge.js';
import type {
  LiquidProgressVariant,
  LiquidProgressData,
  LiquidProgressChartOptions,
} from './liquid-progress.js';
import type { SankeyVariant, SankeyData, SankeyChartOptions } from './sankey.js';
import type { ChordData, ChordChartOptions } from './chord.js';
import type { RadarVariant, RadarData, RadarChartOptions } from './radar.js';
import type { NetworkVariant, NetworkData, NetworkChartOptions } from './network.js';
import type { TreeData, TreeChartOptions } from './tree.js';
import type { TreemapData, TreemapChartOptions } from './treemap.js';
import type { HeatmapData, HeatmapChartOptions } from './heatmap.js';
import type {
  CalendarHeatmapData,
  CalendarHeatmapChartOptions,
} from './calendar-heatmap.js';
import type {
  WordCloudVariant,
  WordCloudData,
  WordCloudChartOptions,
} from './word-cloud.js';
import type { ChartHighlightTarget, ChartStatus } from './shared.js';

// ---------------------------------------------------------------------------
// Aggregate unions
//
// These compose the per-chart types into the public surface used by the
// adapter registry, the imperative API, and the web component.
// ---------------------------------------------------------------------------

export type ChartVariant =
  | LineVariant
  | BarVariant
  | AreaVariant
  | PieVariant
  | GaugeVariant
  | LiquidProgressVariant
  | SankeyVariant
  | RadarVariant
  | NetworkVariant
  | WordCloudVariant;

export type ChartData =
  | XYData
  | MapData
  | PieData
  | PieConcentricData
  | GaugeData
  | LiquidProgressData
  | SankeyData
  | ChordData
  | RadarData
  | NetworkData
  | TreeData
  | TreemapData
  | HeatmapData
  | CalendarHeatmapData
  | WordCloudData;

/**
 * Discriminated union of every built-in chart's options type.
 *
 * Used as the public parameter type for `createChart`, the `IChart`
 * constructor, and the `<i-chart>` web component's `options` property so that
 * a chart-specific literal (e.g. `{ innerRadius: '50%' }`) type-checks as
 * `PieChartOptions` without forcing the caller to import and annotate the
 * subtype explicitly.
 */
export type AnyChartOptions =
  | ChartOptions
  | XYChartOptions
  | LineChartOptions
  | BarChartOptions
  | AreaChartOptions
  | MapChartOptions
  | PieChartOptions
  | GaugeChartOptions
  | LiquidProgressChartOptions
  | SankeyChartOptions
  | ChordChartOptions
  | RadarChartOptions
  | NetworkChartOptions
  | TreeChartOptions
  | TreemapChartOptions
  | HeatmapChartOptions
  | CalendarHeatmapChartOptions
  | WordCloudChartOptions;

// ---------------------------------------------------------------------------
// Chart type registry — type-level map from `type` string to its data/options
// ---------------------------------------------------------------------------

/**
 * Open registry mapping each chart `type` string to its `data` + `options`
 * pair. This is the single source of truth that lets `createChart` and
 * `IChartInstance` infer the exact data / options / variant types from the
 * `type` argument alone.
 *
 * Built-in types are declared below. Consumers who add a custom type via
 * {@link registerAdapter} can fold it into this map with TypeScript
 * declaration merging so `createChart('myType', data, options)` type-checks
 * with full inference — no `as any` casts:
 *
 * ```ts
 * declare module '@bndynet/icharts' {
 *   interface ChartTypeRegistry {
 *     scatter: { data: ScatterData; options: ScatterChartOptions };
 *   }
 * }
 * ```
 */
export interface ChartTypeRegistry {
  line: { data: LineData; options: LineChartOptions };
  bar: { data: BarData; options: BarChartOptions };
  area: { data: AreaData; options: AreaChartOptions };
  map: { data: MapData; options: MapChartOptions };
  pie: { data: PieData | PieConcentricData; options: PieChartOptions };
  gauge: { data: GaugeData; options: GaugeChartOptions };
  liquidprogress: { data: LiquidProgressData; options: LiquidProgressChartOptions };
  sankey: { data: SankeyData; options: SankeyChartOptions };
  chord: { data: ChordData; options: ChordChartOptions };
  radar: { data: RadarData; options: RadarChartOptions };
  network: { data: NetworkData; options: NetworkChartOptions };
  tree: { data: TreeData; options: TreeChartOptions };
  treemap: { data: TreemapData; options: TreemapChartOptions };
  heatmap: { data: HeatmapData; options: HeatmapChartOptions };
  calendarheatmap: { data: CalendarHeatmapData; options: CalendarHeatmapChartOptions };
  wordcloud: { data: WordCloudData; options: WordCloudChartOptions };
}

/** Union of every registered chart `type` string (built-in + augmented). */
export type RegisteredChartType = keyof ChartTypeRegistry;

/**
 * Data type for a given chart `type`. Resolves to the registered shape for a
 * known key, or the broad {@link ChartData} union for an arbitrary string
 * (dynamic types / custom types not folded into {@link ChartTypeRegistry}).
 */
export type ChartDataFor<T> = T extends keyof ChartTypeRegistry
  ? ChartTypeRegistry[T]['data']
  : ChartData;

/**
 * Options type for a given chart `type`. Resolves to the registered shape for
 * a known key, or the broad {@link AnyChartOptions} union otherwise.
 */
export type ChartOptionsFor<T> = T extends keyof ChartTypeRegistry
  ? ChartTypeRegistry[T]['options']
  : AnyChartOptions;

// ---------------------------------------------------------------------------
// Chart instance interface (returned by createChart)
// ---------------------------------------------------------------------------

/** Apply chart options in the same render as a data change. */
export interface ChartDataUpdateOptions<T extends string = string> {
  options?: ChartOptionsFor<T>;
}

export interface ChartAppendOptions<T extends string = string> extends ChartDataUpdateOptions<T> {
  /** Keep at most this many X coordinates after this append. A positive safe integer. */
  maxPoints?: number;
}

/**
 * Chart instance contract. The optional `T` type parameter (the chart `type`
 * string) narrows the data and options to the matching registered
 * shapes. Defaults to `string`, which resolves the broad
 * {@link ChartData} / {@link AnyChartOptions} unions.
 */
export interface IChartInstance<T extends string = string> {
  /** Replace the chart's data with a complete frame. */
  setData(data: ChartDataFor<T>, config?: ChartDataUpdateOptions<T>): void;
  /** Append observations to existing XY series by name. */
  appendData(data: Extract<ChartDataFor<T>, XYData>, config?: ChartAppendOptions<T>): void;
  /** Merge a new reading into the current data using the chart's adapter. */
  patchData(data: ChartDataFor<T>, config?: ChartDataUpdateOptions<T>): void;
  /** Apply a shallow patch to the chart options. */
  updateOptions(options: ChartOptionsFor<T>): void;
  /** Show or clear a loading / empty / error layer without replacing chart options. */
  setStatus(status: ChartStatus): void;
  /**
   * Pin this chart to a registered theme (ECharts 6+) without re-creating
   * the instance. Pinned charts keep this theme when `switchTheme()` /
   * `configure({ theme })` run; call {@link clearTheme} to follow the global
   * theme again.
   */
  setTheme(theme: string): void;
  /** Theme the chart is currently rendering with (pinned or active global). */
  getTheme(): ChartTheme;
  /** Drop a pinned per-chart theme and follow global theme switches again. */
  clearTheme(): void;
  resize(): void;
  dispose(): void;
  getEChartsInstance(): echarts.ECharts;
  /**
   * Programmatically put data into the highlight (emphasis) state — the same
   * visual state ECharts applies on hover. A bare string is shorthand for
   * `{ name }` (highlights every same-named item across all series), which is
   * the common case for cross-chart hover linkage:
   *
   * ```ts
   * createChart(elA, 'pie', dataA, {
   *   events: {
   *     onMouseOver: (ctx) => { if (ctx.data?.kind === 'item') chartB.highlight(ctx.data.name); },
   *     onMouseOut:  () => chartB.unhighlight(),
   *   },
   * });
   * ```
   *
   * Wraps ECharts' `dispatchAction({ type: 'highlight' })`. The highlight
   * persists until {@link IChartInstance.unhighlight} (or a real hover-out)
   * clears it, so always pair `highlight` on enter with `unhighlight` on
   * leave. No-op after `dispose()`.
   */
  highlight(target: ChartHighlightTarget): void;
  /**
   * Clear a highlight set by {@link IChartInstance.highlight} (or by hover),
   * returning the data to its normal state. Call with no argument to clear
   * every highlight on the chart. Wraps ECharts' `dispatchAction` with the
   * `downplay` action (the counterpart to `highlight`). No-op after
   * `dispose()`.
   */
  unhighlight(target?: ChartHighlightTarget): void;
}
