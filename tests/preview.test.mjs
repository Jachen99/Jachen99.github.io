import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdir, mkdtemp, readFile, rm, writeFile} from 'node:fs/promises';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {join, resolve} from 'node:path';
import {tmpdir} from 'node:os';

test('local preview serves dotted document slugs as clean URLs and leaves other paths alone', async t => {
  const cwd = await mkdtemp(join(tmpdir(), 'preview-'));
  t.after(() => rm(cwd, {recursive: true, force: true}));
  const run = () => promisify(execFile)(process.execPath, [resolve('scripts/prepare-preview.mjs')], {cwd});
  const docs = join(cwd, 'node_modules', '.cache', 'local-docs', 'docs', '专题🌱');
  const page = join(docs, '说明_2024.01.02');
  await run(); // site without docs
  for (const name of ['普通', 'with.assets', '说明_2024.01.02']) {
    await mkdir(join(docs, name), {recursive: true});
    await writeFile(join(docs, name, 'index.html'), 'first');
  }
  await writeFile(join(docs, 'with.assets', 'image.png'), 'image');
  await run();
  await run();
  assert.equal(await readFile(page + '.html', 'utf8'), 'first');
  await assert.rejects(readFile(join(page, 'index.html')), {code: 'ENOENT'});
  assert.equal(await readFile(join(docs, '普通', 'index.html'), 'utf8'), 'first');
  assert.equal(await readFile(join(docs, 'with.assets', 'image.png'), 'utf8'), 'image');
  await mkdir(page);
  await writeFile(join(page, 'index.html'), 'second');
  await run();
  assert.equal(await readFile(page + '.html', 'utf8'), 'second');
});

test('refresh isolates superseded HTML and chunks, and rejects local documents in the source', async t => {
  const cwd = await mkdtemp(join(tmpdir(), 'public-preview-'));
  t.after(() => rm(cwd, {recursive: true, force: true}));
  const run = () => promisify(execFile)(process.execPath, [resolve('scripts/refresh-preview.mjs')], {cwd});
  const cache = join(cwd, 'node_modules', '.cache');
  const next = join(cache, 'blog-preview-next');
  const live = join(cwd, 'build');
  for (const root of [live, next]) {
    await mkdir(join(root, 'assets', 'js'), {recursive: true});
    await mkdir(join(root, 'docs'), {recursive: true});
    await writeFile(join(root, 'index.html'), root === live ? 'old' : 'new');
    await writeFile(join(root, 'docs', 'index.html'), 'local');
  }
  await writeFile(join(live, 'assets', 'js', 'old.js'), 'old chunk');
  await writeFile(join(next, 'assets', 'js', 'new.js'), 'new chunk');
  await assert.rejects(run(), /docs/);
  assert.equal(await readFile(join(live, 'index.html'), 'utf8'), 'old');
  await rm(join(next, 'docs'), {recursive: true});
  await run();
  await run();
  assert.equal(await readFile(join(live, 'index.html'), 'utf8'), 'new');
  assert.equal(await readFile(join(live, 'assets', 'js', 'new.js'), 'utf8'), 'new chunk');
  await assert.rejects(readFile(join(live, 'docs', 'index.html')), {code: 'ENOENT'});
  await assert.rejects(readFile(join(live, 'assets', 'js', 'old.js')), {code: 'ENOENT'});
});
