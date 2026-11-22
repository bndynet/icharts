import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { Script } from 'node:vm';
import { JSDOM } from 'jsdom';

const format = process.argv[2];
const dom = new JSDOM('<!doctype html><body></body>', { runScripts: 'outside-only' });
const { window } = dom;
window.HTMLCanvasElement.prototype.getContext = () => ({
  measureText: (text) => ({ width: String(text).length * 8 }),
});
try {
  let entry;
  if (format === 'global') {
    const bundle = readFileSync(new URL('./node_modules/@bndynet/icharts/dist/index.global.js', import.meta.url), 'utf8');
    assert.doesNotMatch(bundle, /sourceMappingURL=index\.global\.js\.map/);
    new Script(bundle, { filename: 'index.global.js' }).runInContext(dom.getInternalVMContext());
    entry = window.iCharts;
  } else {
    for (const key of ['window', 'document', 'Document', 'HTMLElement', 'Element', 'CSSStyleSheet', 'ShadowRoot', 'customElements', 'CustomEvent', 'Node']) {
      globalThis[key] = window[key];
    }
    entry = format === 'cjs' ? createRequire(import.meta.url)('@bndynet/icharts') : await import('@bndynet/icharts');
  }

  assert.equal(typeof entry.createChart, 'function');
  assert.equal(window.customElements.get('i-chart'), entry.IChartElement);
  const liquid = entry.renderChartToSVGString('liquidprogress', { value: 0.65 }, { width: 320, height: 320 });
  assert.match(liquid, /<(path|circle)\b/);
  console.log(`${format} browser entry: web component and plugin autoload passed.`);
} finally {
  window.close();
}
