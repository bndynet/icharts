// ---------------------------------------------------------------------------
// Shared option types
//
// Small, focused interfaces that compose into `ChartOptions` and the per-chart
// `*ChartOptions` subtypes (e.g. `TitleOptions` is the type of
// `ChartOptions.title`, `AxisOptions` is the type of `XYChartOptions.xAxis`).
// They are not bound to any specific chart and have no other dependencies, so
// they sit at the bottom of the type dependency graph and can be imported
// from anywhere without creating cycles.
// ---------------------------------------------------------------------------

export interface TitleOptions {
  text: string;
  /** Horizontal alignment. Default: 'center' */
  align?: 'left' | 'center' | 'right';
  /** Font size in px. Default: 16 */
  fontSize?: number;
  /** Vertical whitespace above and below the title text in px. Default: 8 */
  padding?: number;
}

/** Runtime display state for the optional chart status layer. */
export type ChartStatus =
  | { type: 'ready' }
  | { type: 'loading'; message?: string }
  | { type: 'empty'; message?: string }
  | { type: 'error'; message?: string; error?: unknown };

/** Global fallback copy for built-in loading / empty / error status views. */
export interface ChartStatusMessages {
  loading?: string;
  empty?: string;
  error?: string;
}

/**
 * Render custom DOM inside the chart's status layer. The renderer can append
 * any trusted DOM, including images, icons, buttons, or a framework mount
 * point. Return a cleanup callback when mounting framework roots or external
 * resources.
 */
export type ChartStatusRenderer = (
  status: Exclude<ChartStatus, { type: 'ready' }>,
  layer: HTMLElement,
) => void | (() => void);

/**
 * Rich-text style object passed through to ECharts `*.rich.<key>`.
 *
 * Exposes common style keys as typed fields while keeping an index signature
 * so callers can use additional ECharts rich-text properties without waiting
 * for a library type update.
 */
export interface RichTextStyle {
  color?: string;
  fontStyle?: 'normal' | 'italic' | 'oblique';
  fontWeight?: string | number;
  fontFamily?: string;
  fontSize?: number;
  lineHeight?: number;
  overflow?: 'none' | 'truncate' | 'break' | 'breakAll';
  lineOverflow?: 'truncate';
  ellipsis?: string;
  width?: number;
  height?: number;
  align?: 'left' | 'center' | 'right';
  verticalAlign?: 'top' | 'middle' | 'bottom';
  padding?: number | number[];
  /** Shorthand for ECharts rich-text background image (`backgroundColor: { image }`). */
  backgroundImage?: string | Record<string, unknown>;
  backgroundColor?: string | Record<string, unknown>;
  borderColor?: string;
  borderWidth?: number;
  borderRadius?: number | number[];
  shadowColor?: string;
  shadowBlur?: number;
  shadowOffsetX?: number;
  shadowOffsetY?: number;
  [key: string]: unknown;
}

/**
 * One rich-text fragment. `text` is required; style is optional.
 *
 * - `style: string` references a key in `RichTextSpec.styles`.
 * - `style: RichTextStyle` inlines the style for this segment.
 * - `width` / `align` / `verticalAlign` are shorthand for the same rich style
 *   fields and merge on top of `style`.
 */
export interface RichTextSegment {
  text: string;
  style?: string | RichTextStyle;
  width?: number;
  align?: 'left' | 'center' | 'right';
  verticalAlign?: 'top' | 'middle' | 'bottom';
}

/**
 * Structured rich-text payload that the library compiles into ECharts'
 * `{key|text}` formatter string plus matching `rich` style map.
 */
export interface RichTextSpec {
  segments: RichTextSegment[];
  styles?: Record<string, RichTextStyle>;
}

/** Formatter input accepted by rich-text aware formatters. */
export type RichTextInput = string | RichTextSpec;

export interface LegendSelectionChangeEvent {
  /** Original legend name, independent of formatLabel. */
  name: string;
  /** Whether the clicked item is highlighted after the change. */
  active: boolean;
  /** All highlighted original names, in legend order. */
  selected: string[];
}

export interface LegendSelectionOptions {
  /** Highlight multiple entries by default, or at most one. */
  mode?: 'multiple' | 'single';
  /** Initial highlights; explicitly passing this again to updateOptions() resets them. */
  selected?: string[];
  onChange?: (event: LegendSelectionChangeEvent) => void;
}

export interface LegendOptions {
  show?: boolean;
  position?: 'top' | 'bottom' | 'left' | 'right';
  /** Enable independent background highlighting without hiding chart data. */
  selection?: LegendSelectionOptions;
  /**
   * Legend layout height in pixels.
   *
   * - `position: 'top' | 'bottom'`: used as the legend slot reserve height
   *   (fallback: `LEGEND_RESERVE`).
   * - `position: 'left' | 'right'`: forwarded to ECharts but reserve width is
   *   still controlled by `width` (or text measurement when `width` is unset).
   */
  height?: number;
  /**
   * Legend layout width in pixels.
   *
   * - `position: 'left' | 'right'`: used as the legend slot reserve width
   *   (fallback: measured widest label + non-text budget).
   * - `position: 'top' | 'bottom'`: forwarded to ECharts; reserve height is
   *   still controlled by `height` (or `LEGEND_RESERVE` when unset).
   */
  width?: number;
  /**
   * How the legend behaves when the entries don't fit on a single row/column.
   *
   * - `'scroll'` (default): one row/column with paging arrows. Keeps the
   *   layout reserve helpers (`getLegendReserve` / `buildGrid`) accurate
   *   because they assume a single-line slot — extra series add a "›" button,
   *   not extra rows that would overlap the chart body.
   * - `'plain'`: ECharts' native behavior — wraps onto extra rows/columns
   *   when overflowing. Callers must ensure the legend won't wrap (or bump
   *   `padding` / move the legend to a side edge), otherwise wrapped rows
   *   land on top of the plot area.
   */
  type?: 'scroll' | 'plain';
  /**
   * Customize the text rendered for each legend entry.
   *
   * Receives the **series / slice / node / category name** (the same string
   * the library passes as `legend.data[i]`) plus its zero-based index and
   * returns the display label. Accepts plain strings OR a structured
   * {@link RichTextSpec}; the latter is auto-compiled to ECharts rich text
   * (`{key|text}` + `legend.textStyle.rich`) by `buildLegend`.
   *
   * Common use cases:
   *  - append realtime values, units, or status to each entry, e.g.
   *    `(n) => `${n}  ${valueByName[n] ?? '—'}` `
   *  - localize / truncate long names
   *  - return {@link RichTextSpec} segments so callers can align columns /
   *    widths without hand-authoring rich-text keys
   *  - inject raw ECharts rich-text segments (`{key|text}`) manually when
   *    paired with `options.echarts.legend.textStyle.rich`
   *
   * Constraints:
   *  - Text-only (string or `RichTextSpec`) — no DOM / HTML. Legend text is
   *    rendered on canvas in ECharts; HTML belongs in `tooltip.customHtml`.
   *  - Newlines (`\n`) in the returned string DO render, but the layout
   *    reserve helpers (`getLegendReserve` / `buildGrid`) assume a single
   *    legend row (LEGEND_RESERVE = 36 px). Multi-line labels will overlap
   *    the chart body — increase `padding` or move the legend to a side
   *    edge in that case.
   *  - Side-edge legends (`position: 'left' | 'right'`) automatically
   *    re-measure with the **formatted** label width so long values don't
   *    bleed into the chart body.
   *  - When `formatLabel` throws, the entry falls back to the raw name
   *    (so a single bad lookup can't blank out the entire legend).
   */
  formatLabel?: (name: string, index: number) => RichTextInput;
}

export interface GridOptions {
  /** Whether to render the grid background/border. Default: true (race defaults to false). */
  show?: boolean;
  top?: number;
  right?: number;
  bottom?: number;
  left?: number;
}

export type AxisType = 'category' | 'time' | 'value';

export interface AxisOptions {
  /**
   * Axis coordinate type. When set on an XY x-axis this takes precedence over
   * time-category auto-detection. The heatmap adapter continues to use
   * category axes regardless of this shared field.
   */
  type?: AxisType;
  /**
   * Whether an automatically calculated value/time axis should include zero.
   * Omit to preserve the underlying ECharts default. Ignored by category
   * axes; explicit min/max bounds take precedence.
   */
  includeZero?: boolean;
  /**
   * Reserve room for edge shapes such as bars within the plot area.
   * Omit to use ECharts 6.1's default. Set false to restore the ECharts 6.0
   * edge-overflow layout. This controls shapes, not axis-label spacing.
   */
  containShape?: boolean;
  /**
   * Show the axis, including its name and grid lines. False hides all axis
   * elements. Omit to use the chart variant's default.
   */
  show?: boolean;
  /** Show the axis baseline. Omit to use the chart and theme default. */
  axisLine?: boolean;
  /** Show major tick marks. Omit to use the chart and theme default. */
  axisTick?: boolean;
  /** Show tick labels. Omit to use the chart and theme default. */
  axisLabel?: boolean;
  name?: string;
  /** Text appended to value-axis tick labels after formatting. Include any leading space. */
  unit?: string;
  /**
   * Rotation angle (degrees) applied to every tick label on this axis.
   *
   * Long category names overlap horizontally on dense category axes; set
   * e.g. `rotate: 45` (or `-45`) to angle the labels and keep them readable.
   * The grid already renders with `containLabel: true`, so ECharts reserves
   * space for the rotated labels automatically. Purely structural — label
   * color stays theme-owned. Maps to ECharts `axisLabel.rotate` and composes
   * with `formatLabel` / `dateFormat`.
   */
  rotate?: number;
  /**
   * Display interval for tick labels — maps to ECharts `axisLabel.interval`.
   *
   * - `'auto'` (default): hide labels that would overlap each other.
   * - `0`: force every tick label to render (dense category axes).
   * - `number`: show one label every `N + 1` ticks (ECharts semantics).
   *
   * Category-axis only. Composes with `formatLabel` and `rotate`.
   */
  labelInterval?: number | 'auto';
  /** Approximate number of divisions on value and time axes. Use a positive integer. */
  splitNumber?: number;
  /** Minimum automatic tick spacing on value and time axes, in milliseconds for time axes. */
  minInterval?: number;
  /** Fixed tick spacing on value axes. Takes precedence over automatic tick settings. */
  interval?: number;
  /** Reverse the axis direction. Omit to use the chart variant's default. */
  inverse?: boolean;
  /** Show grid lines at axis divisions. Omit to use the chart variant's default. */
  splitLine?: boolean;
  /**
   * Customize the text rendered for each axis tick label.
   *
   * Receives the **tick value** (category name for `type: 'category'`, raw
   * numeric value for `type: 'value'`, ms timestamp for `type: 'time'`) plus
   * its zero-based index and returns the display label. Accepts plain
   * strings OR a structured {@link RichTextSpec}; the latter is auto-
   * compiled to ECharts rich text (`{key|text}` + `axisLabel.rich`) by
   * `buildXAxis` / `buildYAxis`.
   *
   * Common use cases:
   *  - inject icons / images next to category names (flags, avatars,
   *    status pills) via `RichTextStyle.backgroundImage`
   *  - localize / abbreviate / truncate long values
   *  - return raw rich-text segments (`{key|text}`) when paired with
   *    `options.echarts.[xy]Axis.axisLabel.rich`
   *
   * **RichText support is currently limited to category axes** (vertical
   * bar / line / area x-axis with named `data.categories`, horizontal-bar
   * and bar-race y-axis). Value and time axes pick their tick values at
   * runtime, so we cannot pre-register the `axisLabel.rich` style map
   * upfront — `RichTextSpec` returns are rendered as plain concatenated
   * text in those cases (segment styles are dropped). Plain string returns
   * always work everywhere.
   *
   * Constraints:
   *  - Text-only (string or `RichTextSpec`) — no DOM / HTML. Axis labels
   *    are rendered on canvas; HTML belongs in `tooltip.customHtml`.
   *  - When `formatLabel` throws, the entry falls back to the raw value
   *    (so a single bad lookup can't blank out the whole axis).
   */
  formatLabel?: (value: string | number, index: number) => RichTextInput;
  /**
   * Date/time format for time-axis tick labels.
   * Uses dayjs / Moment.js compatible tokens:
   *   YYYY year (4-digit), YY year (2-digit),
   *   MM month, DD day, HH hour (24 h), mm minute, ss second
   * Example: 'YYYY-MM-DD', 'MM/DD', 'HH:mm', 'MM-DD HH:mm'
   */
  dateFormat?: string;
  /**
   * Date/time format for the axis-pointer cursor label (the callout shown on
   * the x-axis while hovering). Uses the same dayjs tokens as `dateFormat`.
   * Falls back to `dateFormat` when omitted.
   * Example: 'YYYY-MM-DD HH:mm' (more detail than the tick labels)
   */
  cursorFormat?: string;
  /**
   * Pin the axis lower bound. Accepts a number, a date-parseable string, or
   * one of ECharts' magic strings (`'dataMin'`, `'dataMax'`).
   *
   * Mainly useful for the `race` variant to lock the visible domain so the
   * line doesn't "compress" each frame as new categories arrive. Ignored by
   * category axes — those derive their domain from `data`.
   */
  min?: number | string;
  /** Pin the axis upper bound. See {@link AxisOptions.min}. */
  max?: number | string;
}

/** A series statistic or a fixed position on one Cartesian axis. */
export type SeriesMarkLine = 'average' | 'min' | 'max'
  | { xAxis: number | string; yAxis?: never; name?: string }
  | { yAxis: number | string; xAxis?: never; name?: string };

export interface SeriesOptions {
  type?: 'line' | 'bar';
  smooth?: boolean | number;
  /** Join the observed points on either side of a null. Defaults to false. */
  connectNulls?: boolean;
  /** Where a line changes value between points. A step takes precedence over `smooth`. */
  step?: false | 'start' | 'middle' | 'end';
  /** ECharts downsampling for dense line series. Defaults to 'none'. */
  sampling?: 'none' | 'lttb' | 'minmax' | 'average' | 'min' | 'max' | 'sum';
  lineWidth?: number;
  lineStyle?: 'solid' | 'dashed' | 'dotted';
  showLabel?: boolean;
  labelPosition?: 'inside' | 'outside' | 'center';
  showPoints?: boolean;
  /** Number of data items rendered in each progressive series chunk. */
  progressive?: number | false;
  /** Minimum series size before progressive rendering is considered. */
  progressiveThreshold?: number;
  /** ECharts progressive chunking mode. */
  progressiveChunkMode?: 'mod';
  yAxisIndex?: number;
  markLines?: SeriesMarkLine[];
  markPoints?: ('max' | 'min')[];
}

// ---------------------------------------------------------------------------
// Tooltip context types — normalized payload passed to `TooltipOptions.customHtml`
// ---------------------------------------------------------------------------

/**
 * Normalized context for {@link TooltipOptions.customHtml} across chart types.
 * Narrow with `ctx.kind` (`'axis'` | `'item'` | `'edge'`).
 */
export interface TooltipContextAxis {
  kind: 'axis';
  /**
   * Same label shown in the tooltip header — formatted with `dateFormat` when
   * the x-axis is time-based and `dateFormat` is set; otherwise the raw category.
   */
  axisValueLabel: string;
  /** Index along the x-axis for this hover. */
  dataIndex: number;
  /** Raw axis value (timestamp number, ISO string, etc.). */
  rawAxisValue: string | number | undefined;
  /** One entry per series at this axis position. */
  series: Array<{
    name: string;
    /** The Y value, or `null` for an explicitly missing observation. */
    value: number | string | null;
    /**
     * Original ECharts value. For a continuous-axis XY point this is `[x, y]`;
     * for a category axis it is normally the Y scalar.
     */
    rawValue?: number | string | null | [string | number, string | number | null];
    marker?: string;
    /**
     * Resolved hex/rgb color of this series at the current axis position —
     * the same value ECharts uses for the marker swatch. `undefined` only
     * when the underlying ECharts `params` entry didn't expose a color
     * (rare; mostly a defensive guard for custom adapters).
     */
    color?: string;
  }>;
}

/** Pie slice, Sankey / Chord / Network / Tree node, word-cloud word, and other single-item hovers. */
export interface TooltipContextItem {
  kind: 'item';
  dataIndex: number;
  name: string;
  value: number | string;
  /** Pie: ECharts percent of total. */
  percent?: number;
  marker?: string;
  /**
   * Resolved hex/rgb color of this item, taken from the chart's resolved
   * palette (respects `options.colors` / `options.colorMap` / `node.color` /
   * theme palette). `undefined` only when the chart type does not expose a
   * stable per-item color (e.g. gauge) or for custom adapters that haven't
   * threaded a `nameToColor` map into `sankeyChordParamsToTooltipContext`.
   */
  color?: string;
}

/** Sankey, Chord, or Network link / edge hover. */
export interface TooltipContextEdge {
  kind: 'edge';
  dataIndex: number;
  source: string;
  target: string;
  value: number | string;
  /**
   * Resolved color of the link's **source node**, looked up via the chart's
   * `name → color` map (NOT `params.color` — ECharts reports the literal
   * string `"gradient"` for sankey/chord links when the series uses a
   * source→target gradient, which is the default).
   *
   * Edge cases:
   *   - Per-link `lineStyle.color` overrides on `data.links[i]` are not
   *     reflected here; this field always reports the source node's color.
   *   - Network with categories: the category color the source node
   *     belongs to. Without categories: the per-node color from the
   *     resolved palette / `node.color`.
   *   - `undefined` for custom adapters that haven't threaded a
   *     `nameToColor` map into `sankeyChordParamsToTooltipContext`.
   */
  sourceColor?: string;
  /** See {@link sourceColor}. Resolved color of the link's **target node**. */
  targetColor?: string;
}

export type TooltipContext =
  | TooltipContextAxis
  | TooltipContextItem
  | TooltipContextEdge;

// ---------------------------------------------------------------------------
// Chart interaction events — typed onClick / hover handlers (ChartOptions.events)
// ---------------------------------------------------------------------------

/** Mouse interaction kinds forwarded to {@link ChartEventHandlers}. */
export type ChartEventType = 'click' | 'dblclick' | 'mouseover' | 'mouseout';

/**
 * Normalized payload passed to every {@link ChartEventHandlers} callback.
 *
 * The interaction layer mirrors the tooltip layer: `data` reuses the same
 * `TooltipContextItem` / `TooltipContextEdge` normalization, so a click on a
 * pie slice, a sankey node, or a sankey link surfaces the same shape your
 * `tooltip.customHtml` already receives. Axis-trigger has no click equivalent
 * in ECharts (clicks always land on a single data item), so `data` is never
 * the `'axis'` kind.
 *
 * `data` is `undefined` when the interaction didn't hit a data item — e.g. a
 * click on empty canvas, the legend, or a title. Use `componentType` /
 * `seriesType` to disambiguate, and `raw` for anything the normalized shape
 * doesn't cover.
 */
export interface ChartEventContext {
  /** Which handler fired this context. */
  type: ChartEventType;
  /**
   * Normalized data context, reusing the tooltip item/edge shapes. `undefined`
   * when the hit wasn't on a series data item (empty canvas, legend, title, …).
   */
  data?: TooltipContextItem | TooltipContextEdge;
  /** ECharts `params.componentType` — e.g. `'series'`, `'markPoint'`, `'title'`. */
  componentType?: string;
  /** ECharts `params.seriesType` — e.g. `'line'`, `'pie'`, `'sankey'`. */
  seriesType?: string;
  /** ECharts `params.seriesIndex`, when the hit was on a series. */
  seriesIndex?: number;
  /**
   * Raw ECharts event params — the escape hatch for fields the normalized
   * shape doesn't expose. Shape varies by `componentType`; treat as unknown
   * and narrow as needed.
   */
  raw: unknown;
}

/** A single chart interaction handler. */
export type ChartEventHandler = (ctx: ChartEventContext) => void;

/**
 * Typed mouse-event handlers, set via `ChartOptions.events`. Each maps to the
 * ECharts event of the same intent and receives a normalized
 * {@link ChartEventContext}. The engine binds/unbinds these on the underlying
 * instance across every render (and clears them on `dispose()`), so handlers
 * stay current with `updateOptions({ events })` without stacking listeners.
 *
 * For events not covered here (e.g. `legendselectchanged`, `datazoom`), reach
 * for `getEChartsInstance().on(...)` directly.
 */
export interface ChartEventHandlers {
  /** Fired on a single click. Maps to ECharts `'click'`. */
  onClick?: ChartEventHandler;
  /** Fired on a double click. Maps to ECharts `'dblclick'`. */
  onDoubleClick?: ChartEventHandler;
  /** Fired when the pointer enters an element. Maps to ECharts `'mouseover'`. */
  onMouseOver?: ChartEventHandler;
  /** Fired when the pointer leaves an element. Maps to ECharts `'mouseout'`. */
  onMouseOut?: ChartEventHandler;
}

/**
 * Target for the imperative `IChartInstance.highlight()` / `unhighlight()`
 * methods. A bare string is shorthand for `{ name }` — it highlights every
 * data item with that name across all series, which is the common case for
 * cross-chart hover linkage (`other.highlight(ctx.data?.name)`). The object
 * form is forwarded as-is to ECharts' `highlight` / `downplay` action payload
 * for finer targeting (a single point via `seriesIndex` + `dataIndex`, an
 * entire series via `seriesName`, …).
 */
export type ChartHighlightTarget =
  | string
  | {
      /** Highlight/downplay every data item with this name across all series. */
      name?: string;
      /** Restrict to a series by name. */
      seriesName?: string;
      /** Restrict to a series by index. */
      seriesIndex?: number;
      /** Restrict to a single data item by index (pair with a series selector). */
      dataIndex?: number;
    };

/**
 * Emphasis (hover / programmatic-highlight) behavior shared by every chart
 * type that renders multiple comparable items.
 *
 * By default ECharts only *emphasizes* the hovered / highlighted item, which
 * is easy to miss on a busy multi-series chart. Turning {@link blurOthers} on
 * additionally **fades every other item** so the focused one clearly stands
 * out — this applies both to real mouse hover and to programmatic
 * {@link import('./instance.js').IChartInstance.highlight} calls (the
 * mechanism is the same emphasis state, so cross-chart hover linkage gets the
 * fade for free).
 *
 * Off by default to preserve the plain emphasis-only hover behavior; opt in
 * per chart. The adapter picks the correct ECharts `focus` mode for its
 * series shape, so you don't have to.
 */
export interface EmphasisOptions {
  /**
   * Fade the non-highlighted items when one item is hovered or highlighted.
   * Default `false`.
   */
  blurOthers?: boolean;
  /**
   * Opacity (0–1) applied to the faded items when {@link blurOthers} is on.
   * Lower = stronger fade. Default `0.12`.
   */
  blurOpacity?: number;
}

/**
 * Options for `createAsyncTooltipFormatter` — chart-agnostic async tooltip
 * built on ECharts’ `(params, ticket, callback)` protocol.
 */
export interface CreateAsyncTooltipFormatterOptions {
  /** Synchronous tooltip body from raw ECharts `params` (axis array or single item). */
  formatSync: (params: unknown) => string;
  /**
   * Returns extra HTML appended below `formatSync` output (after a separator).
   * Receives the same `params` as ECharts passed to the formatter.
   */
  customHtml: (params: unknown) => Promise<string>;
  /**
   * Shown while `customHtml` is pending. Plain text; HTML special characters are escaped.
   * @default 'Loading…'
   */
  placeholder?: string;
  /**
   * Identity used to cache resolved tooltip HTML and dedupe concurrent
   * `customHtml` loads. ECharts re-invokes the formatter on every mouse
   * move — without caching, hovering inside a single slice / node / axis
   * column reruns `customHtml` continuously and the user sees a repeating
   * "loading" flicker.
   *
   * - Default extractor: keys axis-trigger payloads by `axisValue` and
   *   item / edge payloads by `(dataType, seriesIndex, dataIndex, name)`.
   *   This covers every built-in chart type that wires
   *   {@link TooltipOptions.customHtml}.
   * - Pass a function to customize (e.g. include extra fields the default
   *   key elides, or coarsen across series).
   * - Pass `false` to disable caching entirely — every formatter invocation
   *   will re-fire `customHtml`. Use only when the async result genuinely
   *   varies across mouse moves for the same data point.
   *
   * The cache lives for the lifetime of the formatter closure, which is
   * recreated on every `setOption` resolve in the adapter pipeline. Stale
   * data thus self-clears on chart updates.
   */
  cacheKey?: ((params: unknown) => string) | false;
}

export interface TooltipOptions {
  enabled?: boolean;
  /** Format the displayed value as plain text. Use the HTML hooks for markup. */
  formatValue?: (value: number | string, name: string) => string;
  /**
   * Date/time format for the tooltip header when using a time x-axis.
   * Uses dayjs / Moment.js compatible tokens:
   *   YYYY year (4-digit), YY year (2-digit),
   *   MM month, DD day, HH hour (24 h), mm minute, ss second
   * Example: 'YYYY-MM-DD', 'YYYY-MM-DD HH:mm'
   * If omitted, ECharts auto-selects a format based on data granularity.
   */
  dateFormat?: string;
  /**
   * Replace the chart's default synchronous tooltip body with custom
   * asynchronously loaded HTML. The user-supplied function fully owns the
   * tooltip body — the built-in name / value / percent / axis row is **not**
   * rendered when this hook is set. Use {@link appendHtml} instead when you
   * want to keep the default body and add extras below it.
   *
   * Receives a normalized {@link TooltipContext} — use `ctx.kind` to
   * distinguish axis (`line` / `bar` / `area`), item (`pie`, node in `sankey` /
   * `chord` / `network` / `tree`, word in `word-cloud`), or edge (link in
   * `sankey` / `chord` / `network`).
   *
   * Can be combined with {@link appendHtml}: `customHtml` provides the body,
   * `appendHtml` is rendered below it with a thin separator.
   *
   * Not applied to spark charts or when `tooltip.enabled` is false. If
   * `echarts.tooltip.formatter` is merged later and replaces `formatter`, this
   * hook has no effect.
   */
  customHtml?: (ctx: TooltipContext) => Promise<string>;
  /**
   * Append asynchronously loaded HTML below the synchronous tooltip body.
   *
   * The "synchronous body" is whichever of these the chart resolves to:
   *   - the chart's built-in default sync row (when {@link customHtml} is
   *     not set), or
   *   - the HTML returned by {@link customHtml} (when it is set).
   *
   * `appendHtml`'s output is rendered below that body, separated by a thin
   * dashed rule. This is the option to reach for when you want to keep the
   * default tooltip layout and just **add extras** (latency, owner, last-
   * updated timestamp, …) — unlike {@link customHtml} which fully replaces
   * the default body.
   *
   * Receives the same normalized {@link TooltipContext} as `customHtml` and
   * shares the same {@link placeholder} while pending.
   *
   * Not applied to spark charts or when `tooltip.enabled` is false. If
   * `echarts.tooltip.formatter` is merged later and replaces `formatter`,
   * this hook has no effect.
   */
  appendHtml?: (ctx: TooltipContext) => Promise<string>;
  /**
   * Shown while `customHtml` / `appendHtml` is pending.
   * @default 'Loading…'
   */
  placeholder?: string;
  /**
   * Pixel gap between the cursor (or anchored data point) and the
   * nearest edge of the tooltip box.
   *
   * **Defaults (when omitted):**
   *   - `variant: 'spark'` (line / area / bar) → 6 px — small enough
   *     for a 96×48 KPI card to feel "next to the cursor" rather
   *     than "in another zip code".
   *   - All other charts → ECharts' built-in 20 px (hardcoded in
   *     `refixTooltipPosition` inside ECharts' `TooltipView`). We do
   *     not override it so charts you've already styled keep the
   *     exact spacing they had.
   *
   * **When to set:** override either default when the chart's pixel
   * dimensions are unusual (e.g. very wide hero charts where 6 px
   * looks crowded, or non-spark charts on a small card where 20 px
   * is still too much). `0` is meaningful — tooltip sits right at
   * the cursor.
   *
   * **Implementation note:** the library translates this into a
   * `tooltip.position` callback that mirrors ECharts' built-in
   * edge-flip logic (tooltip flips to the opposite side of the cursor
   * when it would overflow the chart viewport), only with your `gap`
   * substituted for the hardcoded 20. Setting
   * `options.echarts.tooltip.position` (passthrough) still wins via
   * the final `deepMerge` if you need full custom positioning.
   */
  cursorGap?: number;
  /**
   * Attach the tooltip DOM to `<body>` instead of the chart container,
   * so it can escape ancestors with `overflow: hidden` (common with
   * card / KPI / dialog containers).
   *
   * **Defaults:**
   * - Light DOM containers (e.g. `createChart(divEl, ...)`): `true` —
   *   the tooltip can render anywhere on screen without being clipped
   *   by a parent card.
   * - Shadow DOM containers (e.g. the `<i-chart>` web component):
   *   `false` — keeping the tooltip inside the shadow root preserves
   *   the component's style encapsulation and keeps the tooltip in the
   *   same stacking context as the host element.
   *
   * Pass an explicit `true` / `false` to override the auto-detected
   * default. Most consumers should leave this unset.
   *
   * Edge cases where you may want to override:
   * - `<i-chart>` rendered inside a Vue `<Teleport>` / portal where
   *   you need the tooltip in `<body>` regardless of shadow — set
   *   `appendToBody: true`.
   * - Light-DOM chart inside a stacking-context that you want the
   *   tooltip to stay glued to (e.g. some custom popper logic) — set
   *   `appendToBody: false`.
   */
  appendToBody?: boolean;
}
