import * as echarts from 'echarts';
import type {
  AnyChartOptions,
  ChartAppendOptions,
  ChartData,
  ChartDataUpdateOptions,
  IChartInstance,
  XYData,
} from './types.js';
import {
  resolveEChartsOption,
  getAdapter,
  type RenderContext,
} from './adapters/index.js';
import { getConfig } from './config.js';
import { buildChartEventContext } from './tooltip-context.js';
import type {
  ChartEventType,
  ChartEventHandler,
  ChartHighlightTarget,
  ChartStatus,
} from './types.js';
import { applyConfiguredFontFamilyToOption } from './adapters/common/font-family.js';
import { ANIMATION_OPTION_KEYS } from './adapters/common/animation.js';
import { isChartAriaLabelEnabled } from './adapters/common/aria.js';
import {
  ensureThemesRegistered,
  resolveThemeName,
  getTheme as resolveThemeDefinition,
  getThemeColors,
  beginColorRender,
  endColorRender,
  releaseColorOwner,
  type ChartTheme,
} from './themes/index.js';
import { chartRegistry } from './registry.js';
import { installSentinel, type SentinelHandle } from './disconnect-sentinel.js';
import { LegendSelectionController } from './legend-selection.js';
import { ChartStatusOverlay } from './status-overlay.js';
import {
  captureNativeInteractions,
  nativeInteractionReset,
  preserveNativeInteractions,
  type NativeInteractionReset,
  type NativeInteractionSnapshot,
} from './native-interactions.js';

// Replacing an ancillary component can clear its previous settings without
// resetting the series models needed for animations between data frames.
const MERGEABLE_COMPONENTS = ['title', 'legend', 'grid', 'xAxis', 'yAxis', 'tooltip', 'dataZoom', 'toolbox'] as const;

interface ChartInput {
  type?: string;
  data: ChartData;
  options: AnyChartOptions;
  optionsPatch?: AnyChartOptions;
  updatedAt?: number;
  theme?: { name: string; pin: string | undefined };
}

/** Resolve both the render theme and whether the request can pin the chart. */
function resolveChartTheme(options: AnyChartOptions) {
  const requested = options.theme;
  const name = resolveThemeName(requested);
  return {
    options: requested !== undefined && requested !== name ? { ...options, theme: name } : options,
    theme: { name, pin: requested === name ? name : undefined },
  };
}

// NOTE: `@echarts-x/custom-word-cloud` + `@echarts-x/custom-liquid-fill`
// are NOT imported here. Both packages touch `window` / `document` at
// module-load time, which would break the SSR-safe
// `@bndynet/icharts/core` subpath. Their `echarts.use(...)`
// registration is performed by `./installers/index.ts`, which is
// imported as a side-effect *only* from the browser-first main entry
// (`src/index.ts`). `echarts.use(...)` is idempotent, so this engine
// happily renders wordcloud / liquid-progress charts whenever the
// installers have been registered ahead of time on the active
// `echarts` global.

/**
 * Core chart engine that manages an ECharts instance and provides the
 * full {@link IChartInstance} contract.  Used by both the `<i-chart>`
 * web component and the imperative `createChart` helper.
 */
export class IChart implements IChartInstance {
  private ecInstance: echarts.ECharts;
  private _appliedComponents: Record<string, unknown> = {};
  private _appliedAnimationOptions: (typeof ANIMATION_OPTION_KEYS)[number][] = [];
  private _hasAppliedBackgroundColor = false;
  private _appliedAriaOption: unknown;
  private _restoreAriaAttributes?: () => void;
  private _type: string;
  private _pendingType: string | undefined;
  private _data: ChartData;
  private _options: AnyChartOptions;
  private _container: HTMLElement;
  private _legendSelection: LegendSelectionController;
  private _statusOverlay: ChartStatusOverlay;
  private _activeTheme: string;
  /**
   * Theme this chart pins for itself (`options.theme` at construction,
   * `updateOptions({ theme })`, or `setTheme()`). `undefined` means the chart
   * follows global theme switches.
   *
   * This is what gives `options.theme` precedence over `switchTheme()` /
   * `configure({ theme })`: `applyGlobalTheme()` skips charts whose
   * `_explicitTheme` is set unless the caller forces the switch. It also
   * keeps that precedence intact while `_options.theme` is injected with
   * the active theme name for non-pinned charts (so custom adapters can
   * keep reading `options.theme`).
   */
  private _explicitTheme: string | undefined;
  private _resizeObserver: ResizeObserver | null = null;
  private _resizeWindow: Window | null = null;
  private _cancelAutoResizeTask: (() => void) | null = null;
  private _pendingAutoResizeSize: { width: number; height: number } | null = null;
  private _lastAutoResizeSize: { width: number; height: number } | null = null;
  /**
   * Wall-clock time (ms since page-load) of the previous data update.
   * Used to compute `RenderContext.observedFrameMs` so race / streaming
   * adapters can auto-size their animation duration to the consumer's
   * actual tick cadence — no need for the caller to mirror their
   * `setInterval` value as `race.frameDuration`.
   *
   * `null` until the first data update. Theme switches and options-only
   * updates do not affect the measured cadence.
   */
  private _lastUpdateAt: number | null = null;
  /**
   * Largest `grid.right` (px) any frame's resolved option has emitted on
   * this chart. Fed to the adapter via `RenderContext.maxRaceGridRight` so
   * race adapters can keep the value/end-label headroom monotonic across
   * frames (see `resolveRaceLabelHeadroom`). Without this, every tick that
   * grew or shrank a digit would relayout the plot area and jitter the
   * line/bar positions.
   *
   * Tracked for every chart type (not just race) because the field lives
   * on the resolved option, not on the adapter contract — non-race
   * adapters simply emit the same value each frame, so the high-water
   * mark equals the current value, and nothing changes.
   */
  private _maxGridRight = 0;
  /**
   * `true` when the chart container's root is a `ShadowRoot` (i.e. the
   * `<i-chart>` web component path; plain `createChart(divEl, ...)`
   * leaves this `false`).
   *
   * Sampled once at construction time because:
   *   - `getRootNode()` is the only cheap way to ask this question
   *     ("am I in shadow DOM?") and the answer doesn't change for a
   *     given mounted instance — moving the host element between
   *     shadow / light DOM after `echarts.init` isn't a supported
   *     scenario (ECharts would need a re-init anyway).
   *   - Doing it once avoids paying the cost every data update or
   *     `setTheme()` call when the value can never change.
   *
   * Threaded through every `_apply()` call via {@link RenderContext}.
   * Adapters consume it from `buildTooltip` / `buildSparkTooltip` (and
   * the inline tooltip blocks in pie / sankey / chord / radar) to
   * default `tooltip.appendToBody`: `true` in light DOM so the tooltip
   * escapes `overflow: hidden` ancestors like cards / dialogs, `false`
   * inside shadow DOM so the tooltip stays inside the web component
   * for style encapsulation. Users can still override via
   * `options.tooltip.appendToBody`.
   *
   * Conservative on non-DOM platforms (SSR / tests without
   * `ShadowRoot`): when the `ShadowRoot` global is undefined we treat
   * the container as light DOM, which matches the dominant CSR path
   * and keeps tooltips functional.
   */
  private _inShadowDom: boolean;
  /**
   * Set to `true` by the first successful {@link dispose} call. Guards
   * the dispose body against double-execution — necessary because the
   * `<i-chart>` web component's `disconnectedCallback` and our own
   * sentinel-driven auto-dispose can both race to tear down the same
   * instance when an `<i-chart>` element is removed from the document.
   * ECharts' own dispose is idempotent internally but emits a console
   * warning on the second call; skipping the redundant work is cleaner.
   */
  private _disposed = false;
  /**
   * Sentinel handle returned by {@link installSentinel}; held so
   * {@link dispose} can detach the sentinel without triggering its own
   * disconnect callback (which would re-enter dispose). `null` in
   * environments without `customElements` / `document` — those rely on
   * the registry's `pruneDetachedCharts` walk during the next theme or
   * `consistentColors` change.
   */
  private _sentinel: SentinelHandle | null = null;
  /**
   * Reference to the async-tooltip `dismiss` callback currently bound to
   * the ECharts `hideTip` event. Re-bound on every `_apply()` because the
   * adapter pipeline creates a fresh formatter closure (and a fresh
   * `dismiss`) each resolve — we have to `off()` the previous reference
   * before `on()`-ing the new one to avoid stacking listeners.
   *
   * When set, ECharts fires this on every tooltip dismissal so the
   * formatter's HTML cache lives exactly for the duration of one
   * tooltip session — a new hover after dismissal re-fetches fresh
   * data, while rapid cursor motion within a session still dedupes
   * down to a single `customHtml` call.
   *
   * `null` when the resolved option has no async-tooltip formatter
   * (e.g. spark charts, gauge, or chart types whose adapter doesn't
   * call `createAsyncTooltipFormatter`).
   */
  private _asyncTooltipDismiss: (() => void) | null = null;
  /**
   * Teardown callback returned by the adapter's most recent `onInit`
   * (see {@link ChartTeardown}). The engine owns its lifecycle so adapters
   * that wire `ResizeObserver` / listeners / timers in `onInit` get a
   * deterministic cleanup point: we run it before the next `_apply()`'s
   * `onInit` and once more on `dispose()`. `null` when the last `onInit`
   * returned nothing (or no adapter wires one).
   */
  private _applyCleanup: (() => void) | null = null;
  /**
   * ECharts event wrappers currently bound for `options.events` handlers.
   * Re-derived on every `_apply()` (handlers can change via `update`), so we
   * detach the previous wrappers before attaching new ones to avoid stacking
   * listeners. Each entry pairs the ECharts event name with the wrapper we
   * registered so we can `off()` exactly what we `on()`-ed.
   */
  private _boundEvents: Array<{
    event: ChartEventType;
    handler: (params: unknown) => void;
  }> = [];

  constructor(
    container: HTMLElement,
    type: string,
    data: ChartData,
    options: AnyChartOptions = {},
  ) {
    ensureThemesRegistered();
    const resolvedTheme = resolveChartTheme(options);
    this._type = type;
    this._data = data;
    this._options = resolvedTheme.options;
    this._container = container;
    this._legendSelection = new LegendSelectionController(container, this._options);
    this._explicitTheme = resolvedTheme.theme.pin;
    this._activeTheme = resolvedTheme.theme.name;
    this._inShadowDom =
      typeof ShadowRoot !== 'undefined' &&
      container.getRootNode() instanceof ShadowRoot;
    this._statusOverlay = new ChartStatusOverlay(
      container,
      options.statusRenderer ?? getConfig().statusRenderer,
    );

    // ECharts can reuse an instance already attached to this container.
    // Failed construction must only dispose an instance it created.
    const existingInstance = echarts.getInstanceByDom(container);
    let instance: echarts.ECharts | undefined;
    try {
      instance = echarts.init(container, this._activeTheme);
      this.ecInstance = instance;
      this._apply();
      this.setStatus(options.status ?? { type: 'ready' });
      this._sentinel = installSentinel(container, () => this.dispose());
      this._syncAutoResize();
      // Hooks can switch the global theme while this chart is still outside
      // the registry. Catch up before exposing it as a live chart.
      const activeTheme = resolveThemeName();
      if (this._explicitTheme === undefined && this._activeTheme !== activeTheme) {
        this.applyGlobalTheme(activeTheme);
      }
      chartRegistry.add(this);
    } catch (error) {
      try {
        if (instance) {
          this._dispose(instance !== existingInstance);
        } else {
          // ECharts registers its instance before running afterinit hooks.
          const created = echarts.getInstanceByDom(container);
          if (created && created !== existingInstance) created.dispose();
        }
      } catch {
        // Preserve the initialization error even if cleanup also fails.
      }
      throw error;
    }
  }

  setData(data: ChartData, { options }: ChartDataUpdateOptions = {}): void {
    this._updateFrame(options, () => data, this._pendingType ?? this._type);
  }

  appendData(batch: XYData, { maxPoints, options }: ChartAppendOptions = {}): void {
    this._updateFrame(options, (mergedOptions) => {
      const adapter = this._getDataUpdateAdapter();
      if (!adapter?.appendData) {
        throw new TypeError(`The "${this._type}" chart adapter does not support appendData().`);
      }
      return adapter.appendData(this._data, batch, maxPoints, mergedOptions);
    });
  }

  patchData(data: ChartData, { options }: ChartDataUpdateOptions = {}): void {
    this._updateFrame(options, () => {
      const adapter = this._getDataUpdateAdapter();
      if (!adapter?.mergeData) {
        throw new TypeError(`The "${this._type}" chart adapter does not support patchData().`);
      }
      if (!adapter.validate(this._data) || !adapter.validate(data)) {
        throw new TypeError(`Invalid data for chart type "${this._type}" in patchData().`);
      }
      return adapter.mergeData(this._data, data);
    });
  }

  updateOptions(options: AnyChartOptions): void {
    this._updateFrame(options);
  }

  private _getDataUpdateAdapter() {
    if (this._pendingType !== undefined && this._pendingType !== this._type) {
      throw new TypeError('Changing chart type requires a complete frame via setData().');
    }
    return getAdapter(this._type);
  }

  private _updateFrame(
    newOptions?: AnyChartOptions,
    resolveData?: (options: AnyChartOptions) => ChartData,
    type = this._type,
  ): void {
    if (this._disposed) return;
    const options = newOptions ? { ...this._options, ...newOptions } : this._options;
    const data = resolveData ? resolveData(options) : this._data;
    const renderOptions = newOptions && 'theme' in newOptions ? resolveChartTheme(options) : { options };

    // Measure the gap between accepted updates for streaming animation.
    const updatedAt = resolveData ? performance.now() : undefined;
    const observedFrameMs = updatedAt !== undefined && this._lastUpdateAt !== null
      ? updatedAt - this._lastUpdateAt
      : undefined;
    this._applyInput({ type, data, ...renderOptions, optionsPatch: newOptions, updatedAt }, {
      observedFrameMs,
      maxRaceGridRight: this._maxGridRight || undefined,
    });
    if (this._pendingType === type) this._pendingType = undefined;

    if (newOptions) {
      if ('autoResize' in newOptions) this._syncAutoResize();
      if ('statusRenderer' in newOptions) {
        this._statusOverlay.setRenderer(newOptions.statusRenderer ?? getConfig().statusRenderer);
      }
      if ('status' in newOptions) this.setStatus(newOptions.status ?? { type: 'ready' });
    }
  }

  private _applyInput(input: ChartInput, ctx?: RenderContext): void {
    // Validate and resolve first so rejected inputs never reach the instance.
    const type = input.type ?? this._type;
    const resolved = this._resolve(ctx, input.data, input.options, type);
    const previous = {
      type: this._type,
      data: this._data,
      options: this._options,
      activeTheme: this._activeTheme,
      explicitTheme: this._explicitTheme,
      lastUpdateAt: this._lastUpdateAt,
      maxGridRight: this._maxGridRight,
    };
    const restoreSelection = this._legendSelection.captureSelection();
    const nativeState = captureNativeInteractions(this.ecInstance, this._appliedComponents);

    try {
      this._type = type;
      this._data = input.data;
      this._options = input.options;
      if (input.updatedAt !== undefined) this._lastUpdateAt = input.updatedAt;
      if (input.optionsPatch) this._legendSelection.setExplicitSelected(input.optionsPatch);
      if (input.theme) {
        this._explicitTheme = input.theme.pin;
        this._applyThemeName(input.theme.name);
      }
      this._apply(ctx, resolved, false, {
        state: previous.type === type ? nativeState : {},
        reset: nativeInteractionReset(previous.options, input.optionsPatch),
      });
    } catch (error) {
      this._type = previous.type;
      this._data = previous.data;
      this._options = previous.options;
      this._explicitTheme = previous.explicitTheme;
      this._lastUpdateAt = previous.lastUpdateAt;
      this._maxGridRight = previous.maxGridRight;
      restoreSelection();
      try {
        this._applyThemeName(previous.activeTheme);
        this._apply(undefined, undefined, true, { state: nativeState });
      } catch {
        // ECharts can fail after changing its own model. Keep the last
        // accepted chart input and expose the original render error.
      }
      throw error;
    }
  }

  setStatus(status: ChartStatus): void {
    if (this._disposed) return;
    this._statusOverlay.setStatus(status);
    if (
      typeof CustomEvent !== 'undefined' &&
      typeof this._container.dispatchEvent === 'function'
    ) {
      this._container.dispatchEvent(
        new CustomEvent<ChartStatus>('ichartstatuschange', { detail: status }),
      );
    }
  }

  /** @internal Re-resolve the inherited renderer after global configuration changes. */
  refreshStatusRenderer(): void {
    if (this._disposed) return;
    this._statusOverlay.setRenderer(
      this._options.statusRenderer ?? getConfig().statusRenderer,
    );
    if (
      typeof CustomEvent !== 'undefined' &&
      typeof this._container.dispatchEvent === 'function'
    ) {
      this._container.dispatchEvent(
        new CustomEvent<ChartStatus>('ichartstatuschange', {
          detail: this._statusOverlay.getStatus(),
        }),
      );
    }
  }

  setTheme(theme: string): void {
    this._applyInput({
      data: this._data,
      ...resolveChartTheme({ ...this._options, theme }),
    });
  }

  /**
   * @internal Apply a global theme switch initiated by `switchTheme()`.
   *
   * Charts that pin their own theme (`options.theme` / `setTheme()`) are
   * left untouched unless `force` is set — that is what gives
   * `options.theme` precedence over the global theme. For unpinned charts
   * the active theme name is also written into `_options.theme` (the
   * historical behaviour) so custom adapters that read `options.theme`
   * keep seeing the effective theme.
   *
   * The global theme must already be active: `switchTheme()` updates it
   * and resets the palette registry before asking live charts to repaint.
   */
  private applyGlobalTheme(theme: string, force = false): void {
    if (!force && this._explicitTheme !== undefined) return;
    this._applyInput({
      data: this._data,
      options: { ...this._options, theme },
      theme: { name: resolveThemeName(theme), pin: undefined },
    });
  }

  /** Theme the chart is currently rendering with. */
  getTheme(): ChartTheme {
    return resolveThemeDefinition(this._activeTheme);
  }

  /**
   * Stop pinning a per-chart `theme` and follow global theme switches again.
   *
   * Shorthand for `updateOptions({ theme: undefined })` that also
   * repaints immediately against the active theme.
   */
  clearTheme(): void {
    this._applyInput({
      data: this._data,
      ...resolveChartTheme({ ...this._options, theme: undefined }),
    });
  }

  /**
   * Point the live ECharts instance at `name` (no-op when it already is).
   *
   * ECharts' theme is instance state, so every path that changes the
   * effective theme — `setTheme()` and `updateOptions({ theme })` — has to go
   * through here, otherwise the adapter repaints with the new palette while
   * the instance keeps the old theme's axis/title/tooltip chrome.
   */
  private _applyThemeName(name: string): void {
    if (this._activeTheme === name) return;
    this._activeTheme = name;
    // Some custom-series renderers (e.g. wordcloud) leave stale display
    // elements in place during ECharts' diff/merge on a theme switch,
    // which shows up as duplicated/overlapped marks. Adapters opt into a
    // pre-repaint clear via `clearOnThemeChange`; the engine no longer
    // hardcodes per-type behavior here.
    if (getAdapter(this._type)?.clearOnThemeChange) {
      this.ecInstance.clear?.();
    }
    this.ecInstance.setTheme(name);
  }

  resize(): void {
    this.ecInstance.resize();
    this._rememberCurrentSize();
    // Re-invoke the adapter so container-aware sizing (e.g. gauge
    // `percentage` ring thickness / inner font size, both computed from
    // `min(containerWidth, containerHeight)` in `RenderContext`) re-flows
    // against the new viewport. Other adapters' resolved options don't
    // depend on container dims, so this is a deterministic no-op for
    // them. Race-frame timing (`_lastUpdateAt`) is intentionally
    // untouched — only data updates advance it — so a flurry of resize
    // events can't poison `observedFrameMs`.
    this._apply();
  }

  dispose(): void {
    this._dispose(true);
  }

  private _dispose(disposeInstance: boolean): void {
    // Idempotent: see `_disposed` above. Both `<i-chart>`'s Lit
    // disconnect path and our sentinel can fire dispose for the same
    // instance during the same teardown — exit early on the second
    // call rather than asking ECharts to dispose twice.
    if (this._disposed) return;
    this._disposed = true;
    // Detach the sentinel first, *before* anything else can throw —
    // its `remove()` clears the callback so the synchronous
    // `disconnectedCallback` it triggers is a no-op. If we did this
    // last, an `ecInstance.dispose()` throw would leak the sentinel
    // (still living in `container`, still holding a closure over a
    // disposed-but-still-registered chart).
    try {
      this._sentinel?.remove();
      this._sentinel = null;
      this._disconnectAutoResize();
      this._clearAriaAttributes();
      this._legendSelection.dispose();
      // Run the adapter's final teardown before ECharts disposes its instance.
      this._runApplyCleanup();
      this._statusOverlay.dispose();
    } finally {
      releaseColorOwner(this);
      chartRegistry.delete(this);
      // ECharts clears its own listeners when disposed. If a failed build
      // shared an existing instance, detach only the handlers it installed.
      if (disposeInstance) {
        this._boundEvents = [];
        this._invalidateAsyncTooltip();
        this._asyncTooltipDismiss = null;
        this.ecInstance.dispose();
      } else {
        this._rebindAsyncTooltipDismiss(undefined);
        this._unbindEvents();
      }
    }
  }

  /** Install the shared container observer used by createChart() and <i-chart>. */
  private _syncAutoResize(): void {
    this._disconnectAutoResize();
    if (this._options.autoResize === false || this._disposed) return;

    if (typeof ResizeObserver !== 'undefined') {
      this._resizeObserver = new ResizeObserver((entries) => {
        const entry = entries.find((item) => item.target === this._container);
        if (!entry) return;
        this._queueAutoResize(entry.contentRect.width, entry.contentRect.height);
      });
      this._resizeObserver.observe(this._container);
      return;
    }

    const view = this._container.ownerDocument?.defaultView;
    if (view) {
      this._resizeWindow = view;
      view.addEventListener('resize', this._onWindowResize);
    }
  }

  private readonly _onWindowResize = (): void => {
    const { width, height } = this._readContainerSize();
    this._queueAutoResize(width, height);
  };

  private _disconnectAutoResize(): void {
    this._resizeObserver?.disconnect();
    this._resizeObserver = null;
    if (this._resizeWindow) {
      this._resizeWindow.removeEventListener('resize', this._onWindowResize);
      this._resizeWindow = null;
    }
    this._cancelAutoResizeTask?.();
    this._cancelAutoResizeTask = null;
    this._pendingAutoResizeSize = null;
    this._lastAutoResizeSize = null;
  }

  private _queueAutoResize(width: number, height: number): void {
    if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) {
      return;
    }
    if (
      this._lastAutoResizeSize?.width === width &&
      this._lastAutoResizeSize.height === height
    ) {
      return;
    }
    this._pendingAutoResizeSize = { width, height };
    if (this._cancelAutoResizeTask) return;

    const view = this._container.ownerDocument?.defaultView;
    if (view?.requestAnimationFrame) {
      const frame = view.requestAnimationFrame(() => this._flushAutoResize());
      this._cancelAutoResizeTask = () => view.cancelAnimationFrame(frame);
    } else {
      const timer = setTimeout(() => this._flushAutoResize(), 0);
      this._cancelAutoResizeTask = () => clearTimeout(timer);
    }
  }

  private _flushAutoResize(): void {
    this._cancelAutoResizeTask = null;
    const requestedSize = this._pendingAutoResizeSize;
    this._pendingAutoResizeSize = null;
    if (!requestedSize || this._disposed) return;

    // A chart may have become hidden between the observer notification and
    // this frame. Keep the last good dimensions so the next visible size
    // notification can resize it again.
    const currentSize = this._readContainerSize();
    const size = currentSize.width > 0 && currentSize.height > 0
      ? currentSize
      : requestedSize;
    if (currentSize.width === 0 || currentSize.height === 0) return;
    if (
      this._lastAutoResizeSize?.width === size.width &&
      this._lastAutoResizeSize.height === size.height
    ) {
      return;
    }
    this.resize();
    this._lastAutoResizeSize = size;
  }

  private _readContainerSize(): { width: number; height: number } {
    return {
      width: this._container.clientWidth,
      height: this._container.clientHeight,
    };
  }

  private _rememberCurrentSize(): void {
    const size = this._readContainerSize();
    if (size.width > 0 && size.height > 0) this._lastAutoResizeSize = size;
  }

  getEChartsInstance(): echarts.ECharts {
    return this.ecInstance;
  }

  highlight(target: ChartHighlightTarget): void {
    if (this._disposed) return;
    this.ecInstance.dispatchAction({
      type: 'highlight',
      ...normalizeHighlightTarget(target),
    });
  }

  unhighlight(target?: ChartHighlightTarget): void {
    if (this._disposed) return;
    this.ecInstance.dispatchAction({
      type: 'downplay',
      ...normalizeHighlightTarget(target),
    });
  }

  /** Stage a chart type change for the next setData() call (used by the web component). */
  setType(type: string): void {
    this._pendingType = type;
  }

  private _resolve(ctx?: RenderContext, data = this._data, options = this._options, type = this._type) {
    // `inShadowDom` and container dims are engine-owned: every render
    // path must see them, even the ones (constructor, `setTheme`,
    // `resize`) that pass no caller ctx. Merging here keeps each call
    // site terse and prevents the flags from being silently dropped
    // when a future code path forgets to forward them.
    //
    // Container dims are sampled fresh each render so resize-triggered
    // re-renders pick up the new viewport. Non-finite / zero readings
    // (SSR, `display:none` ancestor, jsdom without layout) are
    // surfaced as `undefined` so adapters can fall back to their
    // static defaults rather than emit garbage sizes. `getWidth` /
    // `getHeight` are probed defensively (optional call) so test
    // doubles that don't bother implementing the full ECharts surface
    // — see `src/core.test.ts` — keep working; real ECharts instances
    // always implement them.
    const w = this.ecInstance.getWidth?.();
    const h = this.ecInstance.getHeight?.();
    const fullCtx: RenderContext = {
      ...ctx,
      inShadowDom: this._inShadowDom,
      containerWidth:
        typeof w === 'number' && Number.isFinite(w) && w > 0 ? w : undefined,
      containerHeight:
        typeof h === 'number' && Number.isFinite(h) && h > 0 ? h : undefined,
    };
    // Bracket the adapter resolve with a color render session so the names it
    // resolves (via `resolveColors`, when `consistentColors` is on) become a
    // refcounted lease owned by this chart. `dispose()` releases the lease and
    // recycles freed palette slots — see `releaseColorOwner` below and
    // `PaletteRegistry`. The session wraps only the resolve (where colors are
    // computed); `try/finally` guarantees the session closes even if an
    // adapter throws, and keeps `onInit` / `setOption` outside the session so
    // a re-entrant render (e.g. an `onInit` calling `resize()`) can't nest.
    const renderThemeName = resolveThemeName(options.theme);
    let success = false;
    beginColorRender(this, renderThemeName);
    try {
      const resolved = resolveEChartsOption(type, data, options, fullCtx);
      success = true;
      return resolved;
    } finally {
      endColorRender(this, success);
    }
  }

  private _apply(
    ctx?: RenderContext,
    resolved = this._resolve(ctx),
    replacePrevious = false,
    interaction: { state: NativeInteractionSnapshot; reset?: NativeInteractionReset } = {
      state: captureNativeInteractions(this.ecInstance, this._appliedComponents),
    },
  ): void {
    const { option, onInit, notMerge } = resolved;
    const legendModeChanged = this._legendSelection.prepare(option, this._options);
    applyConfiguredFontFamilyToOption(option, getConfig().fontFamily);
    this._observeGridRight(option);
    // ECharts keeps omitted top-level fields when merging options.
    const animationRemoved = this._appliedAnimationOptions.some((key) => option[key] === undefined);
    const aria = option.aria ?? undefined;
    // Clear the shared fields in place so toggling ARIA preserves live series.
    const ariaReset = aria === undefined && this._appliedAriaOption !== undefined
      ? { enabled: false, label: { description: null } }
      : undefined;
    const ariaRemoved = hasRemovedOptionField(this._appliedAriaOption, aria ?? ariaReset);
    const replaceAll = replacePrevious || legendModeChanged || animationRemoved || ariaRemoved || (notMerge ?? true);
    const replaceMerge = replaceAll ? [] : MERGEABLE_COMPONENTS.filter((key) =>
      hasRemovedComponentOptions(this._appliedComponents[key], option[key]));
    let next = !replaceAll && ariaReset ? { ...option, aria: ariaReset } : option;
    // A merge retains an old fill when the next option omits it. Submit the
    // active theme's fill so live series can keep their models.
    if (!replaceAll && this._hasAppliedBackgroundColor && option.backgroundColor == null) {
      const backgroundColor = getThemeColors(this._activeTheme).background ?? 'transparent';
      next = { ...next, backgroundColor };
    }
    const outgoing = preserveNativeInteractions(next, interaction.state, interaction.reset ?? {}, replaceAll);
    const ariaLabelEnabled = isChartAriaLabelEnabled(aria);
    if (ariaLabelEnabled) {
      this._restoreAriaAttributes ??= captureAriaAttributes(this._container);
      const series = outgoing.series;
      // ECharts may leave the previous label in place if there are no series.
      if (series == null || (Array.isArray(series) && series.length === 0)) this._restoreAriaAttributes?.();
    }
    if (replaceMerge.length > 0) {
      this.ecInstance.setOption(outgoing, { notMerge: false, replaceMerge });
    } else {
      this.ecInstance.setOption(outgoing, replaceAll);
    }
    // ECharts sets the attributes on enable, but leaves them on disable.
    if (!ariaLabelEnabled) this._clearAriaAttributes();
    this._appliedAriaOption = aria;
    this._hasAppliedBackgroundColor = next.backgroundColor != null;
    this._appliedComponents = Object.fromEntries(MERGEABLE_COMPONENTS.map((key) => [key, option[key]]));
    this._appliedAnimationOptions = ANIMATION_OPTION_KEYS.filter((key) => option[key] !== undefined);
    this._legendSelection.render(this._options);
    this._rebindAsyncTooltipDismiss(option);
    this._rebindEvents();
    // Tear down the previous render's adapter effect before re-running
    // `onInit` so each pass starts from a clean slate (no stacked
    // observers / listeners). The adapter may return a fresh teardown.
    this._runApplyCleanup();
    const cleanup = onInit?.(this.ecInstance);
    this._applyCleanup = typeof cleanup === 'function' ? cleanup : null;
  }

  private _clearAriaAttributes(): void {
    this._restoreAriaAttributes?.();
    this._restoreAriaAttributes = undefined;
  }

  /**
   * Bind `options.events` handlers to the underlying ECharts instance,
   * normalizing each raw `params` into a {@link ChartEventContext} via
   * {@link buildChartEventContext}. Mirrors `_rebindAsyncTooltipDismiss`:
   * re-derived on every `_apply()` (handlers can change via `update`), so we
   * detach the previous wrappers first and never stack listeners. A throwing
   * user handler is swallowed so one bad callback can't break ECharts'
   * internal event dispatch.
   */
  private _rebindEvents(): void {
    this._unbindEvents();
    const ec = this.ecInstance as unknown as {
      on?: (event: string, handler: (...args: unknown[]) => void) => void;
    };

    const events = this._options.events;
    if (!events || typeof ec.on !== 'function') return;

    const mapping: Array<[ChartEventType, ChartEventHandler | undefined]> = [
      ['click', events.onClick],
      ['dblclick', events.onDoubleClick],
      ['mouseover', events.onMouseOver],
      ['mouseout', events.onMouseOut],
    ];

    for (const [event, fn] of mapping) {
      if (typeof fn !== 'function') continue;
      const wrapper = (params: unknown): void => {
        try {
          fn(buildChartEventContext(event, params));
        } catch {
          // A user event handler must never break ECharts' event dispatch.
        }
      };
      ec.on(event, wrapper);
      this._boundEvents.push({ event, handler: wrapper });
    }
  }

  private _unbindEvents(): void {
    const events = this._boundEvents;
    this._boundEvents = [];
    if (events.length && typeof this.ecInstance.off === 'function') {
      for (const { event, handler } of events) {
        this.ecInstance.off(event, handler);
      }
    }
  }

  /** Run and clear the pending adapter teardown, swallowing its errors. */
  private _runApplyCleanup(): void {
    if (!this._applyCleanup) return;
    const cleanup = this._applyCleanup;
    this._applyCleanup = null;
    try {
      cleanup();
    } catch {
      // A misbehaving adapter teardown must never break the render /
      // dispose path. Swallow — the engine has already dropped its
      // reference, so a throwing cleanup can't wedge subsequent passes.
    }
  }

  /**
   * Wire `formatter.dismiss` (from {@link createAsyncTooltipFormatter}) to
   * ECharts' `hideTip` event so the formatter's per-slice HTML cache is
   * cleared whenever the tooltip closes. The cache then only deduplicates
   * `customHtml` calls *within* a single tooltip session — next hover
   * re-fetches fresh data.
   *
   * Idempotent across repeated `_apply()` calls: we detach and invalidate
   * the previous formatter before attaching the new one.
   */
  private _rebindAsyncTooltipDismiss(option: unknown): void {
    const next = extractAsyncTooltipDismiss(option);
    if (next === this._asyncTooltipDismiss) return;
    const ec = this.ecInstance as unknown as {
      off?: (event: string, handler: (...args: unknown[]) => void) => void;
      on?: (event: string, handler: (...args: unknown[]) => void) => void;
    };
    if (this._asyncTooltipDismiss && typeof ec.off === 'function') {
      ec.off('hideTip', this._asyncTooltipDismiss);
    }
    this._invalidateAsyncTooltip();
    this._asyncTooltipDismiss = next;
    if (next && typeof ec.on === 'function') {
      ec.on('hideTip', next);
    }
  }

  private _invalidateAsyncTooltip(): void {
    try {
      this._asyncTooltipDismiss?.();
    } catch {
      // A user-supplied formatter's dismiss must not interrupt chart cleanup.
    }
  }

  /**
   * Lift the high-water mark for `grid.right` from the resolved option so
   * the next data update can feed it back via {@link RenderContext}. Race
   * adapters use this to keep label headroom monotonic — see
   * `resolveRaceLabelHeadroom`. Tolerant of options without a grid (e.g.
   * pie, gauge) and of `grid` being either an object or an array.
   */
  private _observeGridRight(option: unknown): void {
    const grid = (option as { grid?: unknown }).grid;
    const first = Array.isArray(grid) ? grid[0] : grid;
    const right = (first as { right?: unknown } | undefined)?.right;
    if (typeof right === 'number' && right > this._maxGridRight) {
      this._maxGridRight = right;
    }
  }
}

function captureAriaAttributes(container: HTMLElement): (() => void) | undefined {
  if (typeof container.getAttribute !== 'function') return undefined;
  const attributes = (['role', 'aria-label'] as const).map((name) => [name, container.getAttribute(name)] as const);
  return () => {
    for (const [name, value] of attributes) {
      if (value === null) container.removeAttribute(name);
      else container.setAttribute(name, value);
    }
  };
}

function hasRemovedComponentOptions(previous: unknown, next: unknown): boolean {
  const previousBlocks = Array.isArray(previous) ? previous : [previous];
  const nextBlocks = next == null ? [] : Array.isArray(next) ? next : [next];
  return previousBlocks.some((block, index) => hasRemovedOptionField(block, nextBlocks[index]));
}

function hasRemovedOptionField(previous: unknown, next: unknown): boolean {
  if (previous == null) return false;
  if (next === undefined) return true;
  // Nested arrays (for example category data) are replaced by ECharts as a unit.
  if (!isOptionRecord(previous) || !isOptionRecord(next)) return false;
  return Object.keys(previous).some((key) => hasRemovedOptionField(previous[key], next[key]));
}

function isOptionRecord(value: unknown): value is Record<string, unknown> {
  if (value === null || typeof value !== 'object') return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

/**
 * Walk a resolved ECharts option for a `tooltip.formatter` produced by
 * {@link createAsyncTooltipFormatter} (identified by the `dismiss`
 * function property attached to the formatter callable). Tolerant of:
 *
 *   - `tooltip` being either an object (typical) or an array (when the
 *     user passes multiple tooltip configurations through
 *     `echarts.tooltip`),
 *   - `formatter` being a plain string, undefined, or a function without
 *     a `dismiss` property (e.g. a user-supplied formatter that bypasses
 *     the async pipeline).
 *
 * Returns the first matching `dismiss` callback, or `null` when nothing
 * async-tooltip-shaped is present.
 */
function extractAsyncTooltipDismiss(option: unknown): (() => void) | null {
  const tooltip = (option as { tooltip?: unknown } | undefined)?.tooltip;
  if (!tooltip) return null;
  const candidates = Array.isArray(tooltip) ? tooltip : [tooltip];
  for (const t of candidates) {
    const fmt = (t as { formatter?: unknown } | undefined)?.formatter;
    if (typeof fmt !== 'function') continue;
    const maybeDismiss = (fmt as { dismiss?: unknown }).dismiss;
    if (typeof maybeDismiss === 'function') {
      return maybeDismiss as () => void;
    }
  }
  return null;
}

/**
 * Normalize a {@link ChartHighlightTarget} into the selector fields ECharts'
 * `highlight` / `downplay` action payloads accept. A bare string becomes
 * `{ name }`; `undefined` becomes `{}` (no selector = act on the whole
 * chart); an object is passed through unchanged.
 */
function normalizeHighlightTarget(
  target?: ChartHighlightTarget,
): Record<string, unknown> {
  if (target === undefined) return {};
  if (typeof target === 'string') return { name: target };
  return { ...target };
}
