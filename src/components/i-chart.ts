import { LitElement, html, css, type PropertyValues } from 'lit';
import { property, state } from 'lit/decorators.js';
import type {
  ChartData,
  AnyChartOptions,
  IChartInstance,
  ChartStatus,
} from '../types.js';
import { IChart } from '../core.js';
import { getConfig } from '../config.js';

/**
 * `<i-chart>` web component backed by ECharts.
 *
 * @example
 * ```html
 * <i-chart
 *   type="line"
 *   .data=${{ categories: ['A','B','C'], series: [{ name: 'S1', data: [1,2,3] }] }}
 *   .options=${{ title: 'My Chart' }}
 * ></i-chart>
 * ```
 */
export class IChartElement extends LitElement {
  static override styles = css`
    :host {
      display: block;
      width: 100%;
      height: 100%;
      position: relative;
    }
    .ichart-container {
      width: 100%;
      height: 100%;
    }
    .ichart-status-layer {
      position: absolute;
      inset: 0;
      z-index: 10;
      display: flex;
      align-items: center;
      justify-content: center;
      box-sizing: border-box;
      padding: 16px;
      text-align: center;
      color: var(--ichart-status-color, CanvasText);
      background: var(--ichart-status-background, color-mix(in srgb, Canvas 84%, transparent));
      backdrop-filter: blur(1px);
    }
    .ichart-status-layer[hidden] {
      display: none;
    }
    .ichart-status-view {
      display: none;
      pointer-events: auto;
    }
    .ichart-global-status-content {
      display: contents;
      pointer-events: auto;
    }
    .ichart-global-status-content[hidden] {
      display: none;
    }
    .ichart-status-layer[data-status='loading'] [data-view='loading'],
    .ichart-status-layer[data-status='empty'] [data-view='empty'],
    .ichart-status-layer[data-status='error'] [data-view='error'] {
      display: block;
    }
    .ichart-status-fallback {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 8px;
    }
    .ichart-status-spinner {
      width: 22px;
      height: 22px;
      box-sizing: border-box;
      border: 2px solid currentColor;
      border-right-color: transparent;
      border-radius: 50%;
      animation: ichart-status-spin 0.8s linear infinite;
    }
    @keyframes ichart-status-spin {
      to { transform: rotate(360deg); }
    }
  `;

  @property({ type: String })
  type: string = 'line';

  @property({ type: Object })
  data: ChartData | null = null;

  @property({ type: Object })
  options: AnyChartOptions = {};

  /** Set the loading / empty / error display. Named slots can replace each view. */
  @property({ attribute: false })
  status: ChartStatus | null = null;

  @state()
  private engineStatus: ChartStatus = { type: 'ready' };
  private hasEngineStatus = false;

  private engine: IChart | null = null;
  private appliedOptions?: { value: AnyChartOptions; keys: string[] };
  private globalStatusCleanup: (() => void) | null = null;
  private statusContainer: HTMLElement | null = null;
  private readonly statusChangeListener = (event: Event): void => {
    this.engineStatus = (event as CustomEvent<ChartStatus>).detail;
    this.hasEngineStatus = true;
  };
  private readonly globalConfigChangeListener = (): void => {
    this.requestUpdate();
  };

  override render() {
    const status = this.currentStatus();
    const localRenderer = Boolean(this.options.statusRenderer);
    const hasStatusSlot = this.hasStatusSlot(status.type);
    const globalRenderer = Boolean(getConfig().statusRenderer) && !localRenderer && !hasStatusSlot;
    const hidden = status.type === 'ready' || localRenderer;
    return html`
      <div class="ichart-container"></div>
      <div
        class="ichart-status-layer"
        data-status=${status.type}
        role=${status.type === 'error' ? 'alert' : 'status'}
        aria-live="polite"
        ?hidden=${hidden}
      >
        <div
          class="ichart-global-status-content"
          ?hidden=${!globalRenderer}
        ></div>
        <div class="ichart-status-view" data-view="loading" ?hidden=${globalRenderer}>
          <slot name="loading">
            <div class="ichart-status-fallback">
              <span class="ichart-status-spinner" aria-hidden="true"></span>
              <span>${status.type === 'loading' ? status.message ?? getConfig().statusMessages?.loading ?? 'Loading…' : getConfig().statusMessages?.loading ?? 'Loading…'}</span>
            </div>
          </slot>
        </div>
        <div class="ichart-status-view" data-view="empty" ?hidden=${globalRenderer}>
          <slot name="empty">
            <div class="ichart-status-fallback">
              <span>${status.type === 'empty' ? status.message ?? getConfig().statusMessages?.empty ?? 'No data available' : getConfig().statusMessages?.empty ?? 'No data available'}</span>
            </div>
          </slot>
        </div>
        <div class="ichart-status-view" data-view="error" ?hidden=${globalRenderer}>
          <slot name="error">
            <div class="ichart-status-fallback">
              <span>${status.type === 'error' ? status.message ?? getConfig().statusMessages?.error ?? 'Unable to load chart' : getConfig().statusMessages?.error ?? 'Unable to load chart'}</span>
            </div>
          </slot>
        </div>
      </div>
    `;
  }

  override connectedCallback(): void {
    super.connectedCallback();
    if (typeof window !== 'undefined') {
      window.addEventListener('ichartconfigchange', this.globalConfigChangeListener);
    }
    // Lit does not request an update for a reconnect with unchanged properties.
    if (this.hasUpdated) this.requestUpdate();
  }

  protected override willUpdate(changed: PropertyValues): void {
    if (!this.engine && changed.has('options')) {
      const previous = changed.get('options') as AnyChartOptions | undefined;
      if ('status' in this.options || (previous && 'status' in previous)) {
        this.engineStatus = this.options.status ?? { type: 'ready' };
      }
    }
  }

  override updated(changed: PropertyValues): void {
    if (!this.isConnected) return;

    if (
      !this.statusContainer ||
      changed.has('type') ||
      changed.has('data') ||
      changed.has('options')
    ) {
      this.renderChart(changed.has('type') || changed.has('data'));
    } else if (changed.has('status')) {
      const status = this.currentStatus();
      this.engine?.setStatus(status);
      this.engineStatus = status;
    }
    this.renderGlobalStatus();
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    if (typeof window !== 'undefined') {
      window.removeEventListener('ichartconfigchange', this.globalConfigChangeListener);
    }
    this.clearGlobalStatus();
    this.statusContainer?.removeEventListener('ichartstatuschange', this.statusChangeListener);
    this.statusContainer = null;
    this.engine?.dispose();
    this.engine = null;
    this.appliedOptions = undefined;
  }

  /** Expose the underlying chart instance for advanced usage. */
  getChartInstance(): IChartInstance | null {
    return this.engine;
  }

  private renderChart(replaceData: boolean): void {
    const container = this.shadowRoot?.querySelector(
      '.ichart-container',
    ) as HTMLElement | null;
    if (!container) return;
    this.bindStatusListener(container);

    const options = this.options;
    const patch = this.engine ? this.optionsPatch(options) : undefined;
    if (!this.data) {
      const status: ChartStatus = patch && 'status' in patch
        ? patch.status ?? { type: 'ready' }
        : this.currentStatus();
      this.engine?.setStatus(status);
      this.engineStatus = status;
      return;
    }

    if (!this.engine) {
      this.engine = new IChart(container, this.type, this.data, {
        ...this.optionsWithStatusRenderer(options),
        status: this.currentStatus(),
      });
    } else {
      if (replaceData) {
        this.engine.setType(this.type);
        this.engine.setData(this.data, { options: patch });
      } else {
        this.engine.updateOptions(patch ?? {});
      }
      this.engine.setStatus(this.currentStatus());
    }
    if (this.appliedOptions?.value !== options) {
      this.appliedOptions = { value: options, keys: Object.keys(options) };
    }
  }

  private currentStatus(): ChartStatus {
    if (this.status) return this.status;
    if (this.hasEngineStatus) return this.engineStatus;
    return this.options.status ?? this.engineStatus;
  }

  private bindStatusListener(container: HTMLElement): void {
    if (this.statusContainer === container) return;
    this.statusContainer?.removeEventListener('ichartstatuschange', this.statusChangeListener);
    this.statusContainer = container;
    this.statusContainer.addEventListener('ichartstatuschange', this.statusChangeListener);
  }

  private optionsPatch(options: AnyChartOptions): AnyChartOptions | undefined {
    if (this.appliedOptions?.value === options) return undefined;

    // Assigning the component property replaces its options. Translate keys
    // that were removed into clears for the imperative update's patch API.
    const removed = Object.fromEntries((this.appliedOptions?.keys ?? [])
      .filter((key) => !Object.prototype.hasOwnProperty.call(options, key))
      .map((key) => [key, undefined]));
    const patch = { ...removed, ...this.optionsWithStatusRenderer(options) };
    if (this.status && 'status' in patch) patch.status = this.status;
    return patch;
  }

  private optionsWithStatusRenderer(options: AnyChartOptions): AnyChartOptions {
    if (options.statusRenderer) return options;
    return {
      ...options,
      statusRenderer: (_status, layer) => {
        // The Web Component renders its named slots in Lit's static template;
        // keep the imperative overlay hidden while still using the shared
        // instance state/event lifecycle.
        layer.style.display = 'none';
      },
    };
  }

  private renderGlobalStatus(): void {
    const renderer = getConfig().statusRenderer;
    const status = this.currentStatus();
    const layer = this.shadowRoot?.querySelector(
      '.ichart-global-status-content',
    ) as HTMLElement | null;
    this.clearGlobalStatus();
    if (
      !renderer ||
      this.options.statusRenderer ||
      status.type === 'ready' ||
      this.hasStatusSlot(status.type) ||
      !layer
    ) return;

    try {
      const cleanup = renderer(status, layer);
      this.globalStatusCleanup = typeof cleanup === 'function' ? cleanup : null;
    } catch {
      layer.replaceChildren();
      const message = layer.ownerDocument.createElement('span');
      message.textContent = status.message ?? (
        status.type === 'loading'
          ? getConfig().statusMessages?.loading ?? 'Loading…'
          : status.type === 'empty'
            ? getConfig().statusMessages?.empty ?? 'No data available'
            : getConfig().statusMessages?.error ?? 'Unable to load chart'
      );
      layer.appendChild(message);
    }
  }

  private clearGlobalStatus(): void {
    const cleanup = this.globalStatusCleanup;
    this.globalStatusCleanup = null;
    try {
      cleanup?.();
    } catch {
      // Ignore renderer cleanup errors during status transitions or disposal.
    }
    this.shadowRoot
      ?.querySelector('.ichart-global-status-content')
      ?.replaceChildren();
  }

  private hasStatusSlot(type: ChartStatus['type']): boolean {
    if (type === 'ready') return false;
    return Array.from(this.children).some((child) => child.getAttribute('slot') === type);
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'i-chart': IChartElement;
  }
}

// Register the custom element only when a `customElements` registry is
// available (browsers, jsdom, Lit's `@lit-labs/ssr-dom-shim`). In pure
// Node SSR runtimes without the shim, this is a deliberate no-op so
// `import '@bndynet/icharts'` doesn't throw — the chart is created
// client-side via `createChart()` / mounting `<i-chart>` regardless.
// The `customElements.get('i-chart')` check also handles HMR /
// multi-bundle scenarios where the tag may already be registered.
if (
  typeof customElements !== 'undefined' &&
  !customElements.get('i-chart')
) {
  customElements.define('i-chart', IChartElement);
}
