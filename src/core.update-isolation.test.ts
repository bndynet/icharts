import { describe, expect, it, vi } from 'vitest';
import { registerAdapter, unregisterAdapter } from './adapters/index.js';
import { createChart } from './api.js';
import { IChart } from './core.js';
import { onThemeChange } from './theme-events.js';
import { switchTheme } from './themes/index.js';
import type { LineData } from './types.js';

vi.mock('echarts', async (importOriginal) => {
  const actual = await importOriginal<typeof import('echarts')>();
  return {
    ...actual,
    getInstanceByDom: () => undefined,
    init: (_container: HTMLElement, theme: string) =>
      actual.init(null, theme, { renderer: 'svg', ssr: true, width: 640, height: 320 }),
  };
});

const frame = { categories: ['A', 'B'], series: [{ name: 'Sales', data: [4, 9] }] };
const badFrame = { categories: ['Bad'], series: null } as unknown as LineData;
const container = () => ({}) as HTMLElement;

it('restores the native gauge timing after clearing duration options', () => {
  const chart = createChart(container(), 'gauge', { value: 10 });
  try {
    const ec = chart.getEChartsInstance();
    const { animationDuration, animationDurationUpdate } = ec.getOption();

    chart.patchData({ value: 15 }, { options: { animationDuration: 140, animationDurationUpdate: 170 } });
    expect(ec.getOption()).toMatchObject({ animationDuration: 140, animationDurationUpdate: 170 });

    chart.updateOptions({ animationDuration: undefined, animationDurationUpdate: undefined });
    expect(ec.getOption()).toMatchObject({ animationDuration, animationDurationUpdate });
  } finally {
    chart.dispose();
  }
});

describe('isolating chart update failures', () => {
  it('keeps the previous frame and leaves healthy charts eligible for global theme changes', () => {
    switchTheme('light');
    const first = createChart(container(), 'line', frame, { title: 'Previous' });
    const second = createChart(container(), 'line', frame);
    try {
      const ec = first.getEChartsInstance();
      const setOption = vi.spyOn(ec, 'setOption');
      const setTheme = vi.spyOn(ec, 'setTheme');
      expect(() => first.setData(badFrame, { options: { title: 'Rejected', theme: 'dark' } })).toThrow(/Invalid data/);
      expect(setOption).not.toHaveBeenCalled();
      expect(setTheme).not.toHaveBeenCalled();
      expect(first.getTheme().name).toBe('light');

      expect(() => first.resize()).not.toThrow();
      expect(() => switchTheme('dark')).not.toThrow();
      expect(first.getTheme().name).toBe('dark');
      expect(second.getTheme().name).toBe('dark');
      expect(ec.getOption()).toMatchObject({
        title: [expect.objectContaining({ text: 'Previous' })],
        series: [expect.objectContaining({ data: [4, 9] })],
      });
    } finally {
      first.dispose();
      second.dispose();
      switchTheme('light');
    }
  });

  it('keeps rendering the accepted type until new data can render the staged type', () => {
    const chart = new IChart(container(), 'line', frame);
    try {
      chart.setType('pie');
      expect(() => chart.setData(frame)).toThrow(/Invalid data for chart type "pie"/);
      chart.resize();
      expect(chart.getEChartsInstance().getOption()).toMatchObject({ series: [{ type: 'line' }] });

      chart.setData([{ name: 'Sales', value: 13 }]);
      expect(chart.getEChartsInstance().getOption()).toMatchObject({ series: [{ type: 'pie' }] });
    } finally {
      chart.dispose();
    }
  });

  it('replays the previous accepted inputs after a late renderer failure', () => {
    const chart = createChart(container(), 'line', frame, { title: 'Previous' });
    try {
      const ec = chart.getEChartsInstance();
      const renderError = new Error('renderer failed after writing the new option');
      const apply = ec.setOption.bind(ec);
      vi.spyOn(ec, 'setOption').mockImplementationOnce((option) => {
        apply(option, true);
        throw renderError;
      });
      const next = { ...frame, series: [{ name: 'Sales', data: [1, 2] }] };
      expect(() => chart.setData(next, { options: { title: 'Rejected', theme: 'dark' } })).toThrow(renderError);
      expect(chart.getTheme().name).toBe('light');
      expect(ec.getOption()).toMatchObject({
        title: [expect.objectContaining({ text: 'Previous' })],
        series: [expect.objectContaining({ data: [4, 9] })],
      });
      chart.setData(next);
      expect(ec.getOption()).toMatchObject({
        title: [expect.objectContaining({ text: 'Previous' })],
        series: [expect.objectContaining({ data: [1, 2] })],
      });
    } finally {
      chart.dispose();
    }
  });

  it.each([1, 2])('continues a global theme switch after %i chart errors', (failures) => {
    switchTheme('light');
    const types = Array.from({ length: failures }, (_, i) => `reject-theme-update-${i}`);
    const errors = types.map((type) => new Error(type));
    for (let i = 0; i < types.length; i += 1) {
      registerAdapter(types[i], {
        validate: () => true,
        resolve: (_data, options) => {
          if (options.theme === 'dark') throw errors[i];
          return { option: { series: [] } };
        },
      });
    }
    const broken = types.map((type) => createChart(container(), type, frame));
    const healthy = createChart(container(), 'line', frame);
    const notify = vi.fn();
    const unsubscribe = onThemeChange(notify);
    try {
      if (failures === 1) {
        expect(() => switchTheme('dark')).toThrow(errors[0]);
      } else {
        expect(() => switchTheme('dark')).toThrow(expect.objectContaining({ errors }));
      }
      expect(healthy.getTheme().name).toBe('dark');
      expect(broken.map((chart) => chart.getTheme().name)).toEqual(types.map(() => 'light'));
      expect(notify).toHaveBeenCalledExactlyOnceWith({ name: 'dark', previous: 'light', colorMode: 'dark' });
    } finally {
      unsubscribe();
      healthy.dispose();
      broken.forEach((chart) => chart.dispose());
      types.forEach((type) => unregisterAdapter(type));
      switchTheme('light');
    }
  });
});
