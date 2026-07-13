import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';

const read = (path) => readFile(new URL(`../${path}`, import.meta.url), 'utf8');

test('home page composes all V1 sections', async () => {
  const source = await read('src/pages/index.js');
  for (const component of ['ProfileHero', 'CapabilityGrid', 'OfflineMode', 'SelectedNotes']) {
    assert.match(source, new RegExp(`<${component}`));
  }
  for (const anchor of ['skills', 'human', 'notes']) {
    assert.match(source, new RegExp(`id=["']${anchor}["']`));
  }
});

test('home page exposes the approved Chinese description without duplicating the site title', async () => {
  const source = await read('src/pages/index.js');
  assert.match(source, /Java 后端、搜索、数据与 AI 工程/);
  assert.doesNotMatch(source, /title="季冠臣 · 个人数字名片"/);
});

test('digital avatar exposes five accessible trait buttons', async () => {
  const source = await read('src/components/Home/DigitalAvatar.js');
  assert.match(source, /traits\.map/);
  assert.match(source, /aria-pressed/);
  assert.match(source, /type="button"/);
  assert.match(source, /setActiveTrait/);
});

test('profile hero keeps contact and skills actions', async () => {
  const source = await read('src/components/Home/ProfileHero.js');
  assert.match(source, /href="#skills"/);
  assert.match(source, /mailto:/);
  assert.match(source, /<DigitalAvatar/);
});

test('home styles include responsive and reduced-motion contracts', async () => {
  const css = await read('src/components/Home/home.module.css');
  assert.match(css, /@media \(max-width: 760px\)/);
  assert.match(css, /prefers-reduced-motion: reduce/);
});

test('site config exposes personal-card navigation and light default', async () => {
  const config = await read('docusaurus.config.js');
  assert.match(config, /title: '季冠臣 · 个人数字名片'/);
  assert.match(config, /defaultMode: 'light'/);
  assert.match(config, /respectPrefersColorScheme: false/);
  for (const label of ['关于我', '能力矩阵', '生活之外', '精选随笔']) {
    assert.match(config, new RegExp(label));
  }
});

test('global theme defines light and dark personal-card tokens', async () => {
  const css = await read('src/css/custom.css');
  assert.match(css, /--jgc-page-bg:/);
  assert.match(css, /\[data-theme='dark'\]/);
  assert.match(css, /--jgc-avatar-bg:/);
});

test('GitHub Pages deployment targets the active static branch and keeps the custom domain', async () => {
  const config = await read('docusaurus.config.js');
  const cname = await read('static/CNAME');
  assert.match(config, /deploymentBranch: 'gh-pages-V4'/);
  assert.equal(cname.trim(), 'blog.jiguanchen.space');
});
