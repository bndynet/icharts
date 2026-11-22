import type { AnyChartOptions, LegendOptions, LegendSelectionOptions, RichTextInput, RichTextStyle } from './types.js';
import { alpha } from '@bndynet/color-hub';
import { getLegendReserve } from './adapters/common/legend.js';
import { getChartPadding } from './adapters/common/shared.js';
import { getTitleReserve } from './adapters/common/title.js';
import { getTheme, getThemeColors, resolveThemeName } from './themes/index.js';

type LegendChartOptions = AnyChartOptions & { legend?: LegendOptions };
interface LegendItem {
  button: HTMLButtonElement;
  icon: HTMLSpanElement;
  label: HTMLSpanElement;
}

function legendNames(data: unknown): string[] {
  if (!Array.isArray(data)) return [];
  return data.flatMap((item): string[] => {
    if (typeof item === 'string') return [item];
    if (item && typeof item === 'object' && typeof item.name === 'string') return [item.name];
    return [];
  });
}

function displayLabel(name: string, index: number, legend: LegendOptions): RichTextInput {
  if (!legend.formatLabel) return name;
  try {
    const value = legend.formatLabel(name, index);
    return typeof value === 'string' || Array.isArray(value?.segments) ? value : name;
  } catch {
    return name;
  }
}

function renderLabel(target: HTMLElement, input: RichTextInput): void {
  if (typeof input === 'string') {
    if (target.firstElementChild || target.textContent !== input) target.textContent = input;
    return;
  }
  target.replaceChildren();
  for (const segment of input.segments) {
    const span = target.ownerDocument.createElement('span');
    span.textContent = segment.text;
    const style: RichTextStyle = {
      ...(typeof segment.style === 'string' ? input.styles?.[segment.style] : segment.style),
    };
    if (segment.width !== undefined) style.width = segment.width;
    if (segment.align !== undefined) style.align = segment.align;
    if (segment.verticalAlign !== undefined) style.verticalAlign = segment.verticalAlign;
    if (style.color) span.style.color = style.color;
    if (style.fontFamily) span.style.fontFamily = style.fontFamily;
    if (style.fontStyle) span.style.fontStyle = style.fontStyle;
    if (style.fontWeight) span.style.fontWeight = String(style.fontWeight);
    if (style.fontSize !== undefined) span.style.fontSize = `${style.fontSize}px`;
    if (style.lineHeight !== undefined) span.style.lineHeight = `${style.lineHeight}px`;
    if (style.width !== undefined) {
      span.style.display = 'inline-block';
      span.style.width = `${style.width}px`;
    }
    if (style.align) span.style.textAlign = style.align;
    if (style.verticalAlign) span.style.verticalAlign = style.verticalAlign;
    if (typeof style.backgroundColor === 'string') span.style.backgroundColor = style.backgroundColor;
    target.appendChild(span);
  }
}

function swatchColors(option: Record<string, unknown>, names: string[], fallback: string[]): string[] {
  const colors = Array.isArray(option.color) ? option.color : fallback;
  const series = Array.isArray(option.series) ? option.series : [];
  const byName = new Map<string, string>();
  series.forEach((entry, seriesIndex) => {
    if (!entry || typeof entry !== 'object') return;
    const item = entry as { name?: unknown; data?: unknown };
    const color = colors[seriesIndex];
    if (typeof item.name === 'string' && typeof color === 'string') {
      byName.set(item.name, color);
    }
    if (!Array.isArray(item.data)) return;
    item.data.forEach((datum, dataIndex) => {
      if (!datum || typeof datum !== 'object' || typeof datum.name !== 'string') return;
      const dataColor = colors[dataIndex];
      if (typeof dataColor === 'string') byName.set(datum.name, dataColor);
    });
  });
  return names.map((name, index) => byName.get(name) ?? colors[index] ?? 'currentColor');
}

/** Per-chart custom highlight state and its accessible HTML legend. */
export class LegendSelectionController {
  private selected = new Set<string>();
  private names: string[] = [];
  private settings: LegendSelectionOptions | undefined;
  private legend: LegendOptions | undefined;
  private panel: HTMLDivElement | null = null;
  private readonly items = new Map<string, LegendItem>();
  private restoredPosition: string | null = null;
  private option: Record<string, unknown> | null = null;
  private nativeVisible = false;
  private activeColor: string | undefined;
  private wasEnabled = false;
  /** Theme the current chart renders with (per-chart `options.theme` wins). */
  private themeName: string | undefined;

  constructor(private readonly container: HTMLElement, options: AnyChartOptions) {
    this.setExplicitSelected(options);
  }

  /** An explicit selected list resets highlights; other updates retain clicks. */
  setExplicitSelected(options: AnyChartOptions): void {
    const selection = (options as LegendChartOptions).legend?.selection;
    if (selection && Object.prototype.hasOwnProperty.call(selection, 'selected')) {
      this.selected = new Set(selection.selected ?? []);
    }
  }

  /** Remember the active highlights before trying to render a different frame. */
  captureSelection(): () => void {
    const selected = this.selected;
    return () => { this.selected = selected; };
  }

  /** Hide ECharts' legend only when the independent selection feature is enabled. */
  prepare(option: Record<string, unknown>, options: AnyChartOptions): boolean {
    this.option = option;
    this.themeName = resolveThemeName(options.theme);
    this.legend = (options as LegendChartOptions).legend;
    this.settings = this.legend?.selection;
    const block = option.legend;
    const enabled = !!this.settings && !!block && typeof block === 'object' && !Array.isArray(block);
    const changed = enabled !== this.wasEnabled;
    this.wasEnabled = enabled;
    if (!enabled) {
      this.names = [];
      this.nativeVisible = false;
      return changed;
    }
    const native = block as Record<string, unknown>;
    this.nativeVisible = native.show !== false;
    this.names = [...new Set(legendNames(native.data))];
    this.selected = new Set(this.names.filter((name) => this.selected.has(name)));
    if (this.settings?.mode === 'single' && this.selected.size > 1) {
      this.selected = new Set(this.names.filter((name) => this.selected.has(name)).slice(0, 1));
    }
    // A caller may have supplied echarts.legend.selected. In custom mode it
    // must never hide a series or slice, including after a full setOption.
    native.selected = Object.fromEntries(this.names.map((name) => [name, true]));
    native.selectedMode = false;
    native.show = false;
    return changed;
  }

  render(options: AnyChartOptions): void {
    const legend = this.legend;
    const doc = this.container.ownerDocument;
    if (!this.settings || !this.nativeVisible || !this.names.length || !legend || !doc ||
        typeof this.container.appendChild !== 'function') {
      this.removePanel();
      return;
    }

    const panel = this.panel ?? this.createPanel(doc);
    if (panel.parentNode !== this.container) this.container.appendChild(panel);
    const root = panel.getRootNode();
    const focusRoot = 'activeElement' in root ? (root as Document | ShadowRoot) : null;
    const focused = focusRoot?.activeElement;
    const focusedName = focused && panel.contains(focused) ? focused.getAttribute('aria-label') : null;
    const position = legend.position ?? 'bottom';
    const side = position === 'left' || position === 'right';
    const scroll = side ? panel.scrollTop : panel.scrollLeft;
    const padding = getChartPadding(options);
    const titleTop = getTitleReserve(options).top;
    const reserve = getLegendReserve(options as LegendChartOptions, true, 0, this.names);
    Object.assign(panel.style, {
      flexDirection: side ? 'column' : 'row',
      alignItems: side ? 'stretch' : 'center',
      overflowX: side ? 'hidden' : 'auto',
      overflowY: side ? 'auto' : 'hidden',
      left: position === 'right' ? '' : `${padding}px`,
      right: position === 'left' ? '' : `${padding}px`,
      top: position === 'bottom' ? '' : `${padding + titleTop}px`,
      bottom: position === 'top' ? '' : `${padding}px`,
      width: side ? `${Math.max(0, reserve[position] - 8)}px` : '',
      height: side ? '' : `${Math.max(0, reserve[position])}px`,
    });

    const names = new Set(this.names);
    for (const [name, item] of this.items) {
      if (names.has(name)) continue;
      item.button.remove();
      this.items.delete(name);
    }

    const colors = getThemeColors(this.themeName);
    this.activeColor = colors.info;
    const palette = getTheme(this.themeName).palette ?? [];
    const swatches = swatchColors(this.option ?? {}, this.names, palette);
    let next = panel.firstChild;
    this.names.forEach((name, index) => {
      const { button, icon, label } = this.items.get(name) ?? this.createItem(doc, name);
      button.style.color = colors.textPrimary ?? 'inherit';
      icon.style.backgroundColor = swatches[index] ?? colors.info ?? 'currentColor';
      renderLabel(label, displayLabel(name, index, legend));
      this.paint(button);
      if (button !== next) panel.insertBefore(button, next);
      next = button.nextSibling;
    });

    // Moving a retained button with insertBefore can blur it in the browser.
    const retained = focusedName === null ? undefined : this.items.get(focusedName);
    if (retained && retained.button === focused && focusRoot?.activeElement !== focused) {
      retained.button.focus({ preventScroll: true });
    }
    panel.scrollLeft = side ? 0 : scroll;
    panel.scrollTop = side ? scroll : 0;
  }

  private createPanel(doc: Document): HTMLDivElement {
    if (doc.defaultView?.getComputedStyle(this.container).position === 'static') {
      this.restoredPosition = this.container.style.position;
      this.container.style.position = 'relative';
    }
    const panel = doc.createElement('div');
    panel.setAttribute('role', 'group');
    panel.setAttribute('aria-label', 'Chart legend selection');
    panel.className = 'icharts-legend-selection';
    Object.assign(panel.style, {
      position: 'absolute',
      zIndex: '10',
      display: 'flex',
      justifyContent: 'center',
      gap: '4px',
      boxSizing: 'border-box',
      pointerEvents: 'auto',
      scrollbarWidth: 'thin',
      whiteSpace: 'nowrap',
      fontFamily: 'inherit',
    });
    this.panel = panel;
    return panel;
  }

  private createItem(doc: Document, name: string): LegendItem {
    const button = doc.createElement('button');
    button.type = 'button';
    button.setAttribute('aria-label', name);
    button.title = name;
    Object.assign(button.style, {
      display: 'inline-flex',
      alignItems: 'center',
      flex: '0 0 auto',
      gap: '5px',
      minWidth: '0',
      maxWidth: '100%',
      padding: '2px 5px',
      border: '1px solid transparent',
      borderRadius: '4px',
      font: 'inherit',
      fontSize: '12px',
      lineHeight: '18px',
      cursor: 'pointer',
    });
    const icon = doc.createElement('span');
    Object.assign(icon.style, {
      display: 'inline-block',
      flex: '0 0 auto',
      width: '10px',
      height: '10px',
      borderRadius: '3px',
    });
    const label = doc.createElement('span');
    label.style.overflow = 'hidden';
    label.style.textOverflow = 'ellipsis';
    button.append(icon, label);
    button.addEventListener('click', () => {
      if (this.items.get(name)?.button !== button) return;
      if (this.settings?.mode === 'single') {
        this.selected = this.selected.has(name) ? new Set() : new Set([name]);
      } else if (this.selected.has(name)) {
        this.selected.delete(name);
      } else {
        this.selected.add(name);
      }
      for (const item of this.items.values()) this.paint(item.button);
      try {
        this.settings?.onChange?.({
          name,
          active: this.selected.has(name),
          selected: this.names.filter((entry) => this.selected.has(entry)),
        });
      } catch {
        // Consumer callbacks cannot break the chart's click handling.
      }
    });
    const item = { button, icon, label };
    this.items.set(name, item);
    return item;
  }

  dispose(): void {
    this.removePanel();
  }

  private paint(button: HTMLButtonElement): void {
    const active = this.selected.has(button.getAttribute('aria-label') ?? '');
    const info = this.activeColor;
    button.setAttribute('aria-pressed', String(active));
    button.style.background = active && info ? alpha(info, 0.18) : 'transparent';
    button.style.borderColor = active && info ? alpha(info, 0.4) : 'transparent';
  }

  private removePanel(): void {
    this.panel?.remove();
    this.panel = null;
    this.items.clear();
    if (this.restoredPosition !== null) {
      this.container.style.position = this.restoredPosition;
      this.restoredPosition = null;
    }
  }
}
