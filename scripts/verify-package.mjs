import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { copyFileSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const manifest = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
const scratch = mkdtempSync(join(tmpdir(), 'icharts-package-'));
const consumer = join(scratch, 'consumer');
const cache = join(scratch, 'cache');
const npmCli = process.env.npm_execpath;
const npm = npmCli ? process.execPath : 'npm';
const npmPrefix = npmCli ? [npmCli] : [];

try {
  const [archive] = JSON.parse(execFileSync(npm, [
    ...npmPrefix, 'pack', '--json', '--ignore-scripts', '--cache', cache, '--pack-destination', scratch,
  ], { cwd: root, encoding: 'utf8' }));
  const files = new Set(archive.files.map(({ path }) => path));
  assert.ok(files.has('dist/index.global.js'), 'standalone browser bundle must be packed');
  assert.ok(!files.has('dist/index.global.js.map'), 'standalone browser map must be omitted');
  for (const entry of Object.values(manifest.exports)) {
    for (const target of Object.values(entry)) {
      assert.ok(files.has(target.slice(2)), `missing packaged export: ${target}`);
      if (target.endsWith('.js') || target.endsWith('.cjs')) {
        assert.ok(files.has(`${target.slice(2)}.map`), `missing module map for ${target}`);
      }
    }
  }

  // Link already installed test/runtime dependencies so the fixture can run
  // offline. npm installs icharts itself from the packed file, never a link.
  const dependencies = Object.fromEntries([...Object.keys(manifest.dependencies), 'jsdom'].map((name) => [
    name, pathToFileURL(join(root, 'node_modules', name)).href,
  ]));
  dependencies[manifest.name] = pathToFileURL(join(scratch, archive.filename)).href;
  mkdirSync(consumer);
  writeFileSync(join(consumer, 'package.json'), JSON.stringify({ private: true, dependencies }));
  execFileSync(npm, [...npmPrefix, 'install', '--offline', '--ignore-scripts', '--no-audit', '--no-fund', '--no-package-lock', '--cache', cache], {
    cwd: consumer,
    stdio: 'inherit',
  });
  assert.ok(lstatSync(join(consumer, 'node_modules', manifest.name)).isDirectory(), 'consumer must use an unpacked tarball');

  const coreSmoke = 'core.mjs';
  const browserSmoke = 'browser.mjs';
  for (const file of [coreSmoke, browserSmoke]) {
    copyFileSync(new URL(`./package-smoke/${file}`, import.meta.url), join(consumer, file));
  }
  execFileSync(process.execPath, [coreSmoke], { cwd: consumer, stdio: 'inherit' });
  for (const format of ['esm', 'cjs', 'global']) {
    execFileSync(process.execPath, [browserSmoke, format], { cwd: consumer, stdio: 'inherit' });
  }
  console.log(`Verified ${archive.filename}: ${archive.size} bytes packed, ${archive.unpackedSize} bytes installed.`);
} finally {
  rmSync(scratch, { recursive: true, force: true });
}
