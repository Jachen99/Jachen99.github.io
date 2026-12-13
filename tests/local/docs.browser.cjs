// Run against a built site in the same environment as tests/home.browser.cjs.
const {after, before, test} = require('node:test');
const assert = require('node:assert/strict');
const {chromium} = require('playwright-core');

const baseURL = process.env.HOME_URL || 'http://127.0.0.1:3000';
const article = '/docs/open-source-project☕/system-design';
const body = 'main .theme-doc-markdown';
let browser;

before(async () => {
  browser = await chromium.launch(process.env.CHROME_PATH
    ? {executablePath: process.env.CHROME_PATH} : {channel: 'chrome'});
});
after(() => browser?.close());

async function open(t, width = 1360, path = article, javaScriptEnabled = true) {
  const page = await browser.newPage({
    baseURL, javaScriptEnabled, viewport: {width, height: 760}, hasTouch: width < 768, reducedMotion: 'reduce',
  });
  t.after(() => page.close());
  page.setDefaultTimeout(4000);
  await page.route('**/*', route => new URL(route.request().url()).origin === new URL(baseURL).origin
    ? route.continue() : route.abort());
  await page.goto(path);
  if (javaScriptEnabled) await page.waitForSelector('html[data-has-hydrated="true"]');
  return page;
}

test('local-only document library supports topic filtering and empty-state recovery', async t => {
  const page = await open(t, 1360, '/docs/');
  const input = page.getByRole('searchbox', {name: '搜索文档'});
  await input.fill('开源 系统设计');
  assert.equal(await page.locator('main [data-doc-link]').count(), 1);
  await input.fill('no-match-z3');
  await page.getByText('没有找到匹配的文档').waitFor();
  await input.press('Escape');
  assert.equal(await input.inputValue(), '');
  assert.ok(await page.locator('main [data-doc-link]').count() >= 17);
  await page.locator('main h2 a').filter({hasText: '开源项目'}).click();
  await page.locator('main h1').filter({hasText: '开源项目'}).waitFor();
  await input.fill('系统设计');
  await page.locator('main [data-doc-link][href$="/system-design"]').click();
  await page.locator('article h1').filter({hasText: '系统设计'}).waitFor();
  assert.equal(await page.locator('main h1').count(), 1);
  assert.equal(await page.locator('#__blog-post-container').count(), 0);
  assert.ok(await page.locator('main .pagination-nav a').count());
});

async function selectSection(page) {
  const nav = page.getByRole('navigation', {name: '文档目录', exact: true});
  const links = nav.locator('a[href^="#"]');
  await links.first().waitFor();
  const index = await links.evaluateAll(nodes => nodes.findIndex((a, i) =>
    i > 3 && /[\u3400-\u9fff]/.test(decodeURIComponent(a.hash))));
  assert.ok(index >= 0);
  const hash = await links.nth(index).getAttribute('href');
  await links.nth(index).click();
  await page.waitForFunction(hash => decodeURIComponent(location.hash) === decodeURIComponent(hash), hash);
  await checkHeading(page);
}

async function checkHeading(page) {
  await page.waitForFunction(() => {
    const heading = document.querySelector('main :target');
    const bar = document.querySelector('[aria-label="阅读工具"]');
    const top = heading?.getBoundingClientRect().top;
    return top >= bar.getBoundingClientRect().bottom - 1 && top < innerHeight;
  });
}

test('Chinese document fragments survive clicks, a cold deep link and reading mode', async t => {
  const page = await open(t);
  await selectSection(page);
  const url = page.url();
  await page.goto('about:blank');
  await page.goto(url);
  await page.waitForSelector('html[data-has-hydrated="true"]');
  await checkHeading(page);
  await page.getByRole('button', {name: '专注阅读'}).click();
  assert.equal(await page.locator('main aside').isVisible(), false);
  await page.getByRole('button', {name: '文档目录'}).click();
  await page.keyboard.press('Escape');
  assert.equal(await page.getByRole('button', {name: '文档目录'}).getAttribute('aria-expanded'), 'false');
  await page.evaluate(() => Object.defineProperty(navigator, 'clipboard', {
    value: {writeText: async value => { window.copied = value; }},
  }));
  await page.getByRole('button', {name: '复制文档链接'}).click();
  assert.ok(await page.evaluate(() => window.copied === document.querySelector('link[rel="canonical"]').href));
});

test('narrow screen reader can switch chapters, adjust text and open the docs menu', async t => {
  const page = await open(t, 320);
  const size = () => page.locator(body).evaluate(node => parseFloat(getComputedStyle(node).fontSize));
  const before = await size();
  await page.getByRole('button', {name: '放大字号'}).click();
  assert.ok(await size() > before);
  await page.getByRole('button', {name: '文档目录'}).click();
  await selectSection(page);
  assert.equal(await page.getByRole('button', {name: '文档目录'}).getAttribute('aria-expanded'), 'false');
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await page.waitForFunction(() => Number(document.querySelector('[role="progressbar"]').ariaValueNow) > 0);
  await page.locator('.navbar__toggle').click();
  await page.locator('.navbar-sidebar a[href$="/system-design"]').first().waitFor();
});

test('document browsing works with scripts disabled', async t => {
  const page = await open(t, 390, '/docs/', false);
  assert.equal(await page.getByRole('searchbox', {name: '搜索文档'}).count(), 0);
  await page.locator('main [data-doc-link][href$="/system-design"]').click();
  await page.locator('main .table-of-contents a').first().waitFor();
  assert.equal(await page.getByRole('button', {name: '放大字号'}).count(), 0);
});
