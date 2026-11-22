// @vitest-environment jsdom
import { afterAll, beforeAll, describe, it, expect, vi } from 'vitest';
import { LegendSelectionController } from './legend-selection.js';
import type { LineChartOptions } from './types.js';

beforeAll(() => { vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null); });
afterAll(() => { vi.restoreAllMocks(); });

function setup(options: LineChartOptions, container = document.createElement('div')) {
  if (!container.isConnected) document.body.appendChild(container);
  const controller = new LegendSelectionController(container, options);
  const option: Record<string, unknown> = {
    legend: { show: true, data: ['Revenue', 'Expenses'], selected: { Expenses: false } },
    color: ['red', 'blue'],
  };
  controller.prepare(option, options);
  controller.render(options);
  return { container, controller, option };
}

describe('independent legend selection', () => {
  it('defaults to multiple, keeps data visible, and retains clicks across redraws', () => {
    const onChange = vi.fn();
    const options: LineChartOptions = {
      legend: { selection: { selected: ['Revenue'], onChange } },
    };
    const { container, controller, option } = setup(options);
    const buttons = container.querySelectorAll('button');
    expect(buttons[0].getAttribute('aria-pressed')).toBe('true');
    expect(buttons[1].getAttribute('aria-pressed')).toBe('false');
    expect(buttons[0].style.background).not.toBe('transparent');
    expect(buttons[1].style.background).toBe('transparent');
    buttons[1].click();
    expect([...container.querySelectorAll('button')].map((item) => item.getAttribute('aria-pressed')))
      .toEqual(['true', 'true']);
    expect(container.querySelectorAll('button')[1].style.background).not.toBe('transparent');
    expect(onChange).toHaveBeenCalledWith({
      name: 'Expenses', active: true, selected: ['Revenue', 'Expenses'],
    });
    expect(option.legend).toMatchObject({
      show: false, selectedMode: false, selected: { Revenue: true, Expenses: true },
    });

    const next = { legend: { show: true, data: ['Revenue', 'Expenses', 'Profit'] } };
    controller.prepare(next, options);
    controller.render(options);
    expect([...container.querySelectorAll('button')].map((item) => item.getAttribute('aria-pressed')))
      .toEqual(['true', 'true', 'false']);
    controller.dispose();
    expect(container.querySelector('button')).toBeNull();
    container.remove();
  });

  it('single mode moves or clears the highlight and explicit selected resets it', () => {
    const options: LineChartOptions = {
      legend: { selection: { mode: 'single', selected: ['Revenue'] } },
    };
    const { container, controller } = setup(options);
    container.querySelectorAll('button')[1].click();
    expect([...container.querySelectorAll('button')].map((item) => item.getAttribute('aria-pressed')))
      .toEqual(['false', 'true']);
    container.querySelectorAll('button')[1].click();
    expect([...container.querySelectorAll('button')].map((item) => item.getAttribute('aria-pressed')))
      .toEqual(['false', 'false']);

    const reset: LineChartOptions = {
      legend: { selection: { mode: 'single', selected: ['Revenue'] } },
    };
    controller.setExplicitSelected(reset);
    controller.prepare({ legend: { show: true, data: ['Revenue', 'Expenses'] } }, reset);
    controller.render(reset);
    expect(container.querySelector('button')?.getAttribute('aria-pressed')).toBe('true');
    controller.dispose();
    container.remove();
  });

  it('keeps slice swatches paired with names when data order differs from legend order', () => {
    const options: LineChartOptions = { legend: { selection: {} } };
    const container = document.createElement('div');
    document.body.appendChild(container);
    const controller = new LegendSelectionController(container, options);
    const option = {
      legend: { show: true, data: ['A', 'B'] },
      color: ['red', 'blue'],
      series: [{ data: [{ name: 'B', value: 8 }, { name: 'A', value: 2 }] }],
    };
    controller.prepare(option, options);
    controller.render(options);
    const icons = container.querySelectorAll('button > span:first-child');
    expect((icons[0] as HTMLElement).style.backgroundColor).toBe('blue');
    expect((icons[1] as HTMLElement).style.backgroundColor).toBe('red');
    controller.dispose();
    container.remove();
  });

  it('retains the focused button and scroll during updates and uses the latest options', () => {
    const onOldChange = vi.fn();
    const onNewChange = vi.fn();
    const { container, controller } = setup({ legend: { selection: { onChange: onOldChange } } });
    try {
      const panel = container.querySelector<HTMLElement>('.icharts-legend-selection')!;
      const button = panel.querySelector<HTMLButtonElement>('button[aria-label="Expenses"]')!;
      button.focus();
      panel.scrollLeft = 42;
      expect(document.activeElement).toBe(button);

      const nextOptions: LineChartOptions = {
        legend: {
          selection: { selected: ['Expenses'], onChange: onNewChange },
          formatLabel: (name) => ({ segments: [{ text: `${name} updated` }] }),
        },
      };
      controller.setExplicitSelected(nextOptions);
      controller.prepare({ legend: { show: true, data: ['Revenue', 'Expenses'] }, color: ['green', 'purple'] }, nextOptions);
      controller.render(nextOptions);
      controller.prepare({ legend: { show: true, data: ['Revenue', 'Expenses'] }, color: ['green', 'purple'] }, nextOptions);
      controller.render(nextOptions);

      expect(container.querySelector('.icharts-legend-selection')).toBe(panel);
      expect(panel.querySelector('button[aria-label="Expenses"]')).toBe(button);
      expect(document.activeElement).toBe(button);
      expect(panel.scrollLeft).toBe(42);
      expect(button.textContent).toBe('Expenses updated');
      expect(button.querySelector('span')?.style.backgroundColor).toBe('purple');
      expect(button.getAttribute('aria-pressed')).toBe('true');
      button.click();
      expect(onOldChange).not.toHaveBeenCalled();
      expect(onNewChange).toHaveBeenCalledExactlyOnceWith({ name: 'Expenses', active: false, selected: [] });
    } finally {
      controller.dispose();
      container.remove();
    }
  });

  it('restores focus after a retained button moves within a shadow root', () => {
    const host = document.createElement('div');
    const root = host.attachShadow({ mode: 'open' });
    const container = document.createElement('div');
    root.appendChild(container);
    document.body.appendChild(host);
    const options: LineChartOptions = { legend: { position: 'left', selection: {} } };
    const { controller } = setup(options, container);
    try {
      const panel = container.querySelector<HTMLElement>('.icharts-legend-selection')!;
      const button = panel.querySelector<HTMLButtonElement>('button[aria-label="Expenses"]')!;
      const oldButton = panel.querySelector<HTMLButtonElement>('button[aria-label="Revenue"]')!;
      button.focus();
      panel.scrollTop = 38;
      expect(root.activeElement).toBe(button);

      controller.prepare({ legend: { show: true, data: ['Expenses', 'Profit', 'Revenue'] } }, options);
      controller.render(options);
      expect([...panel.querySelectorAll('button')].map((item) => item.getAttribute('aria-label')))
        .toEqual(['Expenses', 'Profit', 'Revenue']);
      expect(panel.firstElementChild).toBe(button);
      expect(panel.lastElementChild).toBe(oldButton);
      expect(root.activeElement).toBe(button);
      expect(panel.scrollTop).toBe(38);

      controller.prepare({ legend: { show: true, data: ['Profit', 'Revenue'] } }, options);
      controller.render(options);
      expect(button.isConnected).toBe(false);
      expect(root.activeElement).not.toBe(button);
    } finally {
      controller.dispose();
      host.remove();
    }
  });

  it('updates panel layout in place and clears the overlay when selection mode is disabled', () => {
    const container = document.createElement('div');
    container.style.position = 'static';
    const { controller } = setup({ legend: { position: 'right', selection: {} } }, container);
    try {
      const panel = container.querySelector<HTMLElement>('.icharts-legend-selection')!;
      expect(container.style.position).toBe('relative');
      expect(panel.style.width).not.toBe('');
      expect(panel.style.left).toBe('');
      panel.scrollTop = 27;

      const nextOptions: LineChartOptions = { legend: { position: 'top', selection: {} } };
      controller.prepare({ legend: { show: true, data: ['Revenue', 'Expenses'] } }, nextOptions);
      controller.render(nextOptions);
      expect(container.querySelector('.icharts-legend-selection')).toBe(panel);
      expect(panel.style.width).toBe('');
      expect(panel.style.bottom).toBe('');
      expect(panel.style.left).not.toBe('');
      expect(panel.scrollTop).toBe(0);

      controller.prepare({ legend: { show: true, data: ['Revenue', 'Expenses'] } }, {});
      controller.render({});
      expect(container.querySelector('.icharts-legend-selection')).toBeNull();
      expect(container.style.position).toBe('static');
    } finally {
      controller.dispose();
      container.remove();
    }
  });
});
