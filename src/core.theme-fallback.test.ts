import { describe, expect, it, vi } from 'vitest';
import { createChart } from './api.js';
import { getTheme, getThemeColors, switchTheme } from './themes/index.js';
import type { IChartInstance } from './types.js';

vi.mock('echarts', async (importOriginal) => {
  const actual = await importOriginal<typeof import('echarts')>();
  return {
    ...actual,
    getInstanceByDom: () => undefined,
    init: (_container: HTMLElement, theme: string) =>
      actual.init(null, theme, { renderer: 'svg', ssr: true, width: 640, height: 320 }),
  };
});

const data = {
  categories: ['A', 'B'],
  series: [{ name: 'Sales', data: [4, 9] }],
};

function expectRenderedTheme(chart: IChartInstance<'line'>, name: string): void {
  expect(chart.getTheme().name).toBe(name);
  expect(chart.getEChartsInstance().getOption()).toMatchObject({
    color: [getTheme(name).palette?.[0]],
    title: [{ textStyle: { color: getThemeColors(name).textPrimary } }],
  });
}

describe('IChart unknown theme fallback', () => {
  it.each(['creation', 'updateOptions', 'setTheme'] as const)(
    'follows later global themes after an unknown theme is requested through %s',
    (method) => {
      switchTheme('light');
      const missing = `unregistered-theme-through-${method}`;
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
      let chart: IChartInstance<'line'> | undefined;
      try {
        chart = createChart({} as HTMLElement, 'line', data, {
          title: 'Sales',
          theme: method === 'creation' ? missing : 'dark',
        });
        if (method !== 'creation') expectRenderedTheme(chart, 'dark');
        if (method === 'updateOptions') chart.updateOptions({ theme: missing });
        if (method === 'setTheme') chart.setTheme(missing);
        expectRenderedTheme(chart, 'light');

        switchTheme('dark');
        expectRenderedTheme(chart, 'dark');
        chart.setData({ ...data, series: [{ name: 'Sales', data: [5, 10] }] });
        expectRenderedTheme(chart, 'dark');
        chart.resize();
        expectRenderedTheme(chart, 'dark');

        switchTheme('light');
        expectRenderedTheme(chart, 'light');
        expect(warn).toHaveBeenCalledExactlyOnceWith(expect.stringContaining(missing));
      } finally {
        chart?.dispose();
        switchTheme('light');
        warn.mockRestore();
      }
    },
  );
});
