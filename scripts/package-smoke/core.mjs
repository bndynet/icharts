import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const data = {
  nodes: [{ name: 'Gateway', x: 20, y: 40 }, { name: 'Worker', x: 160, y: 90 }],
  links: [{ source: 'Gateway', target: 'Worker' }],
};
for (const [format, core] of [
  ['ESM', await import('@bndynet/icharts/core')],
  ['CJS', require('@bndynet/icharts/core')],
]) {
  assert.equal(typeof core.createChart, 'function');
  const size = { width: 480, height: 320 };
  const graph = core.renderChartToSVGString('network', data, size, { variant: 'manual' });
  assert.match(graph, /^<svg/);
  assert.match(graph, /Gateway/);
  assert.match(graph, /Worker/);
  core.installLiquidProgress();
  const liquid = core.renderChartToSVGString('liquidprogress', { value: 0.65 }, size);
  assert.match(liquid, /<(path|circle)\b/);
  console.log(`${format} core: import, plugin opt-in, and SVG rendering passed.`);
}
