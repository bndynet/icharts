/** @vitest-environment jsdom */
import { init } from 'echarts';
import { describe, expect, it, vi } from 'vitest';

describe('documented browser entry', () => {
  it('loads the web component and both plugin installers', async () => {
    const canvas = vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(() => ({
      measureText: (text: string) => ({ width: text.length * 8 }),
    }) as CanvasRenderingContext2D);
    const warning = vi.spyOn(console, 'warn');
    try {
      const browser = await import('./index.js');
      expect(customElements.get('i-chart')).toBe(browser.IChartElement);

      const svg = browser.renderChartToSVGString('liquidprogress', { value: 0.65 }, { width: 320, height: 320 });
      expect(svg).toMatch(/<(path|circle)\b/);

      // ECharts looks up the named renderer even for an empty series. This
      // checks registration without running the wordcloud canvas algorithm.
      const chart = init(null, undefined, { renderer: 'svg', ssr: true, width: 320, height: 240 });
      try {
        chart.setOption({ series: [{ type: 'custom', coordinateSystem: 'none', renderItem: 'wordCloud', data: [] }] });
        expect(warning).not.toHaveBeenCalledWith(expect.stringContaining("Custom series renderItem 'wordCloud' not found"));
      } finally {
        chart.dispose();
      }
    } finally {
      warning.mockRestore();
      canvas.mockRestore();
    }
  });
});
