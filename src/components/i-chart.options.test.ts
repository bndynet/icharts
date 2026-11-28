/** @vitest-environment jsdom */
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { switchTheme } from '../themes/index.js';
import './i-chart.js';

vi.mock('echarts', async (importOriginal) => {
  const echarts = await importOriginal<typeof import('echarts')>();
  echarts.setPlatformAPI({ measureText: (text) => ({ width: text.length * 7 }) });
  return {
    ...echarts,
    getInstanceByDom: () => undefined,
    init: (_container: HTMLElement, theme: string) =>
      echarts.init(null, theme, { renderer: 'svg', ssr: true, width: 640, height: 320 }),
  };
});

const data = { categories: ['Jan'], series: [{ name: 'Sales', data: [10] }] };

describe('<i-chart> options replacement', () => {
  beforeAll(() => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
  });

  afterAll(() => vi.restoreAllMocks());

  afterEach(() => {
    document.body.replaceChildren();
    switchTheme('light');
  });

  it.each(['default', 'race'] as const)('clears omitted options on a %s chart', async (variant) => {
    const element = document.createElement('i-chart');
    element.data = data;
    element.options = { variant, autoResize: false, title: 'Previous', dataZoom: true, theme: 'dark' };
    document.body.append(element);
    await element.updateComplete;

    const chart = element.getChartInstance()!;
    const getOptions = () => chart.getEChartsInstance().getOption();
    expect(getOptions().title).toMatchObject([{ text: 'Previous' }]);
    expect(getOptions().dataZoom).not.toHaveLength(0);
    expect(chart.getTheme().name).toBe('dark');

    element.options = { variant, autoResize: false };
    await element.updateComplete;

    expect(element.getChartInstance()).toBe(chart);
    expect(getOptions().title ?? []).toHaveLength(0);
    expect(getOptions().dataZoom ?? []).toHaveLength(0);
    expect(chart.getTheme().name).toBe('light');

    chart.updateOptions({ title: 'Imperative' });
    chart.updateOptions({ animation: false });
    expect(getOptions().title).toMatchObject([{ text: 'Imperative' }]);
  });

  it('applies an options replacement deferred until data is available again', async () => {
    const element = document.createElement('i-chart');
    element.data = data;
    element.options = { autoResize: false, title: 'Previous' };
    document.body.append(element);
    await element.updateComplete;

    element.data = null;
    element.options = { autoResize: false };
    await element.updateComplete;

    element.data = data;
    await element.updateComplete;

    expect(element.getChartInstance()?.getEChartsInstance().getOption().title ?? []).toHaveLength(0);
  });

  it('keeps appended data through an options assignment until data is assigned again', async () => {
    const element = document.createElement('i-chart');
    element.data = data;
    document.body.append(element);
    await element.updateComplete;
    const chart = element.getChartInstance()!;

    chart.appendData({ categories: ['Feb'], series: [{ name: 'Sales', data: [15] }] });
    element.options = { title: 'Sales' };
    await element.updateComplete;
    expect(chart.getEChartsInstance().getOption()).toMatchObject({
      title: [{ text: 'Sales' }],
      xAxis: [{ data: ['Jan', 'Feb'] }],
      series: [{ data: [10, 15] }],
    });

    element.data = { categories: ['Mar'], series: [{ name: 'Sales', data: [12] }] };
    await element.updateComplete;
    expect(chart.getEChartsInstance().getOption()).toMatchObject({
      xAxis: [{ data: ['Mar'] }],
      series: [{ data: [12] }],
    });
  });

  it('keeps the separate status property in charge when options.status is removed', async () => {
    const element = document.createElement('i-chart');
    element.data = data;
    element.status = { type: 'loading', message: 'Refreshing' };
    element.options = { autoResize: false, status: { type: 'empty' } };
    document.body.append(element);
    await element.updateComplete;

    element.options = { autoResize: false };
    await element.updateComplete;

    const status = element.shadowRoot!.querySelector<HTMLElement>('.ichart-container + .ichart-status-layer')!;
    expect(status.dataset.status).toBe('loading');
    expect(status.textContent).toContain('Refreshing');
  });

  it('restores the component status view when the custom renderer is removed', async () => {
    const element = document.createElement('i-chart');
    const cleanup = vi.fn();
    const renderer = vi.fn(() => cleanup);
    element.data = data;
    element.status = { type: 'loading', message: 'Refreshing' };
    element.options = { autoResize: false, statusRenderer: renderer };
    document.body.append(element);
    await element.updateComplete;

    const status = element.shadowRoot!.querySelector<HTMLElement>('.ichart-container + .ichart-status-layer')!;
    expect(renderer).toHaveBeenCalled();
    expect(status.hidden).toBe(true);

    element.options = { autoResize: false };
    await element.updateComplete;

    expect(cleanup).toHaveBeenCalledOnce();
    expect(status.hidden).toBe(false);
    expect(status.textContent).toContain('Refreshing');
  });

  it('clears a removed options.status before any data is available', async () => {
    const element = document.createElement('i-chart');
    element.options = { status: { type: 'loading' } };
    document.body.append(element);
    await element.updateComplete;

    const status = element.shadowRoot!.querySelector<HTMLElement>('.ichart-container + .ichart-status-layer')!;
    expect(status.dataset.status).toBe('loading');

    element.options = {};
    await element.updateComplete;

    expect(status.dataset.status).toBe('ready');
    expect(element.getChartInstance()).toBeNull();
  });
});
