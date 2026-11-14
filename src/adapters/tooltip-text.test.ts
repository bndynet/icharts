import { describe, expect, it } from 'vitest';
import type { ChartData, ChartOptions } from '../types.js';
import { resolveEChartsOption } from './index.js';
import { resolveMapOptions } from './map.js';

type TooltipFormatter = (
  params: unknown,
  ticket?: string,
  callback?: (ticket: string, html: string) => void,
) => string;

const name = 'Sales < "plan" & target > 0';
const encodedName = 'Sales &lt; &quot;plan&quot; &amp; target &gt; 0';
const formattedValue = '8 < "target" & 12';
const encodedValue = '8 &lt; &quot;target&quot; &amp; 12';
const marker = '<span class="marker"></span>';
const item = { name, value: 8 };

const options = {
  tooltip: { formatValue: () => formattedValue },
};

function readFormatter(option: Record<string, unknown>): TooltipFormatter {
  return (option.tooltip as { formatter: TooltipFormatter }).formatter;
}

function resolveFormatter(
  type: string,
  data: ChartData,
  config: ChartOptions = options,
): TooltipFormatter {
  return readFormatter(resolveEChartsOption(type, data, config).option);
}

describe('HTML tooltip text', () => {
  it('escapes the pie series name, category and value while retaining the marker and layout', () => {
    const format = resolveFormatter('pie', [item]);
    const html = format({ ...item, seriesName: 'West & East', marker, percent: 50 });
    expect(html).toBe(`West &amp; East<br/>${marker}${encodedName}&nbsp;&nbsp;${encodedValue} (50%)`);
  });

  it('escapes the category and ring names in concentric pie tooltips', () => {
    const format = resolveFormatter('pie', {
      series: [
        { name: 'West & East', data: [item] },
        { name: '"Central"', data: [item] },
      ],
    });
    expect(format({ ...item, marker })).toBe(
      `${encodedName}<br/>${marker}West &amp; East&nbsp;&nbsp;${encodedValue}<br/>${marker}&quot;Central&quot;&nbsp;&nbsp;${encodedValue}`,
    );
  });

  it.each([
    { type: 'tree', data: item, params: item },
    { type: 'treemap', data: [item], params: item },
    { type: 'wordcloud', data: [item], params: { name, value: [name, 8] } },
    {
      type: 'heatmap',
      data: { xCategories: [name], yCategories: ['Q1'], data: [{ x: 0, y: 0, value: 8 }] },
      params: { name, value: [0, 0, 8] },
    },
  ] satisfies { type: string; data: ChartData; params: Record<string, unknown> }[])(
    'escapes item text and formatted values in $type',
    ({ type, data, params }) => {
      const format = resolveFormatter(type, data);
      const html = format({ ...params, marker });
      expect(html).toContain(marker);
      expect(html).toContain(encodedName);
      expect(html).toContain(encodedValue);
    },
  );

  it('escapes the formatted value in calendar heatmaps', () => {
    const date = '2026-11-14';
    const format = resolveFormatter('calendarheatmap', [{ date, value: 8 }]);
    expect(format({ value: [date, 8], marker })).toBe(`${marker}${date}: ${encodedValue}`);
  });

  it('escapes map names with or without a value', () => {
    const format = readFormatter(resolveMapOptions([item], { mapName: 'demo-map', ...options }));
    expect(format({ ...item, marker })).toBe(`${marker}${encodedName}: ${encodedValue}`);
    expect(format({ name, marker })).toBe(`${marker}${encodedName}`);
  });

  it.each(['sankey', 'chord', 'network'])('escapes edge and node labels in %s tooltips', (type) => {
    const link = { source: name, target: 'West & East', value: 8 };
    const format = resolveFormatter(type, {
      nodes: [{ name }, { name: link.target }],
      links: [link],
    });
    expect(format({ dataType: 'edge', data: link })).toBe(
      `${encodedName} → West &amp; East: ${encodedValue}`,
    );
    expect(format({ dataType: 'node', name })).toBe(encodedName);
  });

  it('escapes the time axis header, series name and formatted value', () => {
    const time = Date.UTC(2026, 10, 14, 12);
    const format = resolveFormatter(
      'line',
      { categories: [time], series: [{ name, data: [8] }] },
      { tooltip: { ...options.tooltip, dateFormat: 'YYYY & "total"' } },
    );
    expect(format([{ axisValue: time, value: [time, 8], seriesName: name, marker }])).toBe(
      `2026 &amp; &quot;total&quot;<br/>${marker}${encodedName}: ${encodedValue}`,
    );
  });

  it('keeps HTML returned by appendHtml while escaping the default axis body', async () => {
    const format = resolveFormatter(
      'bar',
      { categories: ['Q1 & Q2'], series: [{ name, data: [8] }] },
      { tooltip: { ...options.tooltip, appendHtml: async () => '<strong>Complete</strong>' } },
    );
    const html = await new Promise<string>((resolve) => {
      format(
        [{ axisValue: 'Q1 & Q2', value: 8, seriesName: name, marker }],
        'ticket',
        (_, content) => resolve(content),
      );
    });
    expect(html).toContain(`Q1 &amp; Q2<br/>${marker}${encodedName}: ${encodedValue}`);
    expect(html).toContain('<strong>Complete</strong>');
  });

  it('keeps HTML returned by customHtml and passes raw data to that hook', async () => {
    let nameFromContext: string | undefined;
    const format = resolveFormatter('pie', [item], {
      tooltip: {
        customHtml: async (context) => {
          if (context.kind === 'item') nameFromContext = context.name;
          return '<strong>Custom content</strong>';
        },
      },
    });
    const html = await new Promise<string>((resolve) => {
      format(item, 'ticket', (_, content) => resolve(content));
    });
    expect(nameFromContext).toBe(name);
    expect(html).toContain('<strong>Custom content</strong>');
    expect(html).not.toContain(encodedName);
  });
});
