/** @vitest-environment jsdom */
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('echarts', () => ({
  init: vi.fn(() => ({
    dispose: vi.fn(),
    setOption: vi.fn(),
  })),
  getInstanceByDom: vi.fn(() => undefined),
  registerTheme: vi.fn(),
}));

import { init } from 'echarts';
import { registerAdapter } from '../adapters/index.js';
import './i-chart.js';

const teardown = vi.fn();
const onInit = vi.fn(() => teardown);

registerAdapter('component-lifecycle-test', {
  validate: () => true,
  resolve: () => ({ option: { series: [] }, onInit }),
});

function createElement() {
  const element = document.createElement('i-chart');
  element.type = 'component-lifecycle-test';
  element.data = { categories: ['Jan'], series: [{ name: 'Sales', data: [10] }] };
  element.options = { autoResize: false };
  return element;
}

describe('<i-chart> connection lifecycle', () => {
  afterEach(() => {
    document.body.replaceChildren();
    vi.clearAllMocks();
  });

  it('recreates a disposed chart on reconnect, preserving status and reattaching its listener', async () => {
    const element = createElement();
    document.body.append(element);
    await element.updateComplete;

    const firstChart = element.getChartInstance()!;
    expect(onInit).toHaveBeenCalledOnce();
    firstChart.setStatus({ type: 'loading', message: 'Refreshing data' });
    await element.updateComplete;

    element.remove();
    expect(element.getChartInstance()).toBeNull();
    expect(firstChart.getEChartsInstance().dispose).toHaveBeenCalledOnce();
    expect(teardown).toHaveBeenCalledOnce();

    document.body.append(element);
    await element.updateComplete;

    const nextChart = element.getChartInstance()!;
    expect(nextChart).toBeTruthy();
    expect(nextChart).not.toBe(firstChart);
    expect(init).toHaveBeenCalledTimes(2);
    expect(onInit).toHaveBeenCalledTimes(2);
    const status = element.shadowRoot!.querySelector<HTMLElement>('.ichart-container + .ichart-status-layer')!;
    expect(status.dataset.status).toBe('loading');
    expect(status.textContent).toContain('Refreshing data');

    nextChart.setStatus({ type: 'error', message: 'Data unavailable' });
    await element.updateComplete;
    expect(status.dataset.status).toBe('error');
    expect(status.textContent).toContain('Data unavailable');
  });

  it('waits until connected to construct, then uses the latest options', async () => {
    const element = createElement();
    document.body.append(element);
    element.remove();
    await element.updateComplete;

    expect(element.getChartInstance()).toBeNull();
    expect(init).not.toHaveBeenCalled();

    element.options = { autoResize: false, status: { type: 'empty', message: 'No results' } };
    document.body.append(element);
    await element.updateComplete;

    expect(init).toHaveBeenCalledOnce();
    expect(onInit).toHaveBeenCalledOnce();
    const status = element.shadowRoot!.querySelector<HTMLElement>('.ichart-container + .ichart-status-layer')!;
    expect(status.dataset.status).toBe('empty');
    expect(status.textContent).toContain('No results');
  });
});
