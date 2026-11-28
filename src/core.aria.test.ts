/** @vitest-environment jsdom */
import { afterAll, beforeAll, expect, it, vi } from 'vitest';
import { createChart } from './api.js';
import './components/i-chart.js';

vi.mock('echarts', async (importOriginal) => {
  const actual = await importOriginal<typeof import('echarts')>();
  actual.setPlatformAPI({ measureText: (text) => ({ width: text.length * 7 }) });
  return {
    ...actual,
    init: (container: HTMLElement, theme: string) =>
      actual.init(container, theme, { renderer: 'svg', width: 640, height: 320 }),
  };
});

beforeAll(() => {
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
});

afterAll(() => vi.restoreAllMocks());

it('opts in to browser labels, clears stale text on a merged chart, and restores host attributes', () => {
  const container = document.createElement('div');
  container.setAttribute('role', 'group');
  container.setAttribute('aria-label', 'Monitoring panel');
  document.body.append(container);
  const chart = createChart(container, 'gauge', { value: 42 }, { title: 'CPU', autoResize: false });
  try {
    expect(container.getAttribute('role')).toBe('group');
    expect(container.getAttribute('aria-label')).toBe('Monitoring panel');

    const setOption = vi.spyOn(chart.getEChartsInstance(), 'setOption');
    const description = 'CPU 使用率 < 80%，过去 "60 秒"';
    chart.patchData({ value: 51 }, { options: { aria: { description } } });
    expect(container.getAttribute('role')).toBe('img');
    expect(container.getAttribute('aria-label')).toBe(description);

    chart.updateOptions({ aria: { enabled: true } });
    expect(container.getAttribute('aria-label')).toContain('CPU');
    expect(container.getAttribute('aria-label')).not.toBe(description);
    expect(setOption.mock.lastCall?.[1]).toBe(false);

    chart.updateOptions({ aria: undefined });
    expect(container.getAttribute('role')).toBe('group');
    expect(container.getAttribute('aria-label')).toBe('Monitoring panel');
    expect(setOption.mock.lastCall?.[1]).toBe(false);

    chart.updateOptions({ aria: { description } });
    chart.updateOptions({ aria: { enabled: false, description } });
    expect(container.getAttribute('aria-label')).toBe('Monitoring panel');

    chart.updateOptions({ aria: { description } });
    chart.dispose();
    expect(container.getAttribute('role')).toBe('group');
    expect(container.getAttribute('aria-label')).toBe('Monitoring panel');
  } finally {
    chart.dispose();
    container.remove();
  }
});

it('honors native ARIA overrides and clears the web component label on options replacement', async () => {
  const element = document.createElement('i-chart');
  element.data = { categories: ['Jan'], series: [{ name: 'CPU', data: [42] }] };
  element.options = {
    autoResize: false,
    variant: 'race',
    aria: { description: 'Shared description' },
    echarts: { aria: { label: { description: 'Native description' } } },
  };
  document.body.append(element);
  try {
    await element.updateComplete;
    const container = element.shadowRoot!.querySelector('.ichart-container')!;
    expect(container.getAttribute('aria-label')).toBe('Native description');

    element.options = {
      autoResize: false,
      variant: 'race',
      aria: { description: 'Shared description' },
      echarts: { aria: { label: { enabled: false } } },
    };
    await element.updateComplete;
    expect(container.hasAttribute('aria-label')).toBe(false);
    expect(container.hasAttribute('role')).toBe(false);

    element.options = { autoResize: false, variant: 'race', aria: { description: 'Shared description' } };
    await element.updateComplete;
    expect(container.getAttribute('aria-label')).toBe('Shared description');

    element.options = { autoResize: false, variant: 'race' };
    await element.updateComplete;
    expect(container.hasAttribute('aria-label')).toBe(false);
    expect(container.hasAttribute('role')).toBe(false);
  } finally {
    element.remove();
  }
});

it('clears an old description when automatic labeling has no series to describe', () => {
  const container = document.createElement('div');
  const chart = createChart(container, 'line', { categories: [], series: [] }, {
    autoResize: false,
    aria: { description: 'Waiting for readings' },
  });
  try {
    expect(container.getAttribute('aria-label')).toBe('Waiting for readings');
    chart.updateOptions({ aria: { enabled: true } });
    expect(container.hasAttribute('aria-label')).toBe(false);
  } finally {
    chart.dispose();
  }
});
