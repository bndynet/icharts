import type {
  TitleOptions,
  TooltipOptions,
  ChartEventHandlers,
  EmphasisOptions,
  ChartStatus,
  ChartStatusRenderer,
} from './shared.js';

// ---------------------------------------------------------------------------
// Chart type enum
// ---------------------------------------------------------------------------

export enum ChartType {
  Line = 'line',
  Bar = 'bar',
  Area = 'area',
  Map = 'map',
  Pie = 'pie',
  Gauge = 'gauge',
  LiquidProgress = 'liquidprogress',
  Sankey = 'sankey',
  Chord = 'chord',
  Radar = 'radar',
  Network = 'network',
  Tree = 'tree',
  Treemap = 'treemap',
  Heatmap = 'heatmap',
  CalendarHeatmap = 'calendarheatmap',
  WordCloud = 'wordcloud',
}

// ---------------------------------------------------------------------------
// ChartOptions — base for every per-chart subtype
// ---------------------------------------------------------------------------

/**
 * Cross-cutting options shared by every chart type.
 *
 * Only fields with chart-independent behavior live here. Anything
 * chart-specific (axes, stacking, variants, slice/gauge/race namespaces,
 * legend/grid for charts that don't render them) belongs on the per-chart
 * `XxxChartOptions` subtype.
 *
 * See [AGENTS.md](../../AGENTS.md) for the rule and rationale.
 */
export interface ChartOptions {
  /**
   * Automatically resize the chart when its container changes size.
   * Enabled by default. Set to `false` when managing `chart.resize()` yourself.
   */
  autoResize?: boolean;

  /** Enable or disable ECharts animation. Omit to use the chart's default. */
  animation?: boolean;
  /** Entry animation duration in milliseconds, including the first render. `0` skips it. */
  animationDuration?: number;
  /** Update animation duration in milliseconds. `0` skips it. Race variants can override it. */
  animationDurationUpdate?: number;

  /** Browser screen-reader labeling via ECharts. Omit to leave it off. */
  aria?: {
    /** Defaults to `true` when `aria` is supplied. */
    enabled?: boolean;
    /** Plain-text description. Omit to let ECharts generate one. */
    description?: string;
  };

  /** Registered theme to pin. An unknown name falls back to following the global theme. */
  theme?: string;
  /** Chart background color, including SVG output. Omit to use the theme's background. */
  backgroundColor?: string;
  /** Chart title. Pass a plain string as shorthand or a TitleOptions object for full control. */
  title?: string | TitleOptions;
  /**
   * Outer whitespace (px) between chart content and all canvas edges.
   * Applies to title, legend, and the plot area. Default: 12.
   */
  padding?: number;
  colors?: string[];
  colorMap?: Record<string, string>;

  /**
   * Global font size (px) for data labels and edge labels across every
   * chart type that renders them.
   *
   * **Applies to:**
   * - line / bar / area `series.label` (when `showLabel: true`) and
   *   line-race `endLabel`
   * - pie slice labels
   * - sankey / chord / tree node labels (parent + leaf for tree)
   * - network node `series.label` and `series.edgeLabel`
   *
   * **Does NOT apply to:**
   * - gauge `title` / `detail` inner text (container-auto-sized by the
   *   gauge `percentage` variant)
   * - radar `axisName` (indicator labels, not data labels)
   * - `markPoint.label`
   *
   * Default: 12.
   */
  labelFontSize?: number;

  tooltip?: TooltipOptions;

  /**
   * Emphasis (hover / highlight) behavior. Set `emphasis.blurOthers` to fade
   * non-highlighted items so the focused one stands out — applies to real
   * hover and to programmatic {@link import('./instance.js').IChartInstance.highlight}
   * calls alike. Off by default. Honored by line / area / bar / pie / radar;
   * graph charts (sankey / chord / network) already blur via their own
   * adjacency focus.
   */
  emphasis?: EmphasisOptions;

  /**
   * Typed mouse-interaction handlers (`onClick` / `onDoubleClick` /
   * `onMouseOver` / `onMouseOut`). Each receives a normalized
   * {@link ChartEventHandlers} `ChartEventContext` — the same item/edge shape
   * the tooltip hooks get — instead of raw ECharts `params`. The engine binds
   * them on the live instance and keeps them in sync across renders.
   */
  events?: ChartEventHandlers;

  /** Initial display state. Use `chart.setStatus()` to change it at runtime. */
  status?: ChartStatus;
  /** Optional custom DOM renderer for loading / empty / error states. */
  statusRenderer?: ChartStatusRenderer;

  /** Raw ECharts options merged last — escape hatch for advanced users */
  echarts?: Record<string, unknown>;
}
