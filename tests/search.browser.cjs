const {after, before, test} = require('node:test');
const assert = require('node:assert/strict');
const {chromium} = require('playwright-core');

const baseURL = process.env.HOME_URL || 'http://127.0.0.1:3000';
let browser;
before(async () => {
  browser = await chromium.launch(process.env.CHROME_PATH
    ? {executablePath: process.env.CHROME_PATH} : {channel: 'chrome'});
});
after(() => browser?.close());

async function openPage(t, path, width = 1360) {
  const page = await browser.newPage({baseURL, viewport: {width, height: 800},
    hasTouch: width < 768, reducedMotion: 'reduce'});
  t.after(() => page.close());
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.route('**/*', route => new URL(route.request().url()).origin === new URL(baseURL).origin
    ? route.continue() : route.abort());
  page.setDefaultTimeout(4000);
  await page.goto(path);
  await page.waitForSelector('html[data-has-hydrated="true"]');
  t.after(() => assert.deepEqual(errors, []));
  return page;
}

const openDialog = async page => {
  await page.getByRole('link', {name: '站内搜索'}).click();
  const dialog = page.getByRole('dialog', {name: '站内搜索'});
  await dialog.waitFor();
  return dialog;
};

test('the search dialog can open full results or a selected result, and dismiss in one keystroke', async t => {
  const page = await openPage(t, '/blog/archive');
  const dialog = await openDialog(page);
  const input = dialog.getByRole('searchbox');
  await input.fill('Redis');
  await input.press('Enter');
  await page.waitForURL(url => url.pathname.startsWith('/search') && url.searchParams.get('q') === 'Redis');
  await page.locator('main article mark').first().waitFor();
  assert.equal(await page.locator('main h1').innerText(), '站内搜索');
  await openDialog(page);
  await input.fill('Java');
  await input.press('Escape');
  await dialog.waitFor({state: 'hidden'});
  await page.locator('.navbar__inner a[aria-label="站内搜索"]:focus').waitFor();
  await openDialog(page);
  assert.equal(await input.inputValue(), '');
  await input.fill('书签 语义检索');
  await input.press('ArrowDown');
  await page.keyboard.press('Enter');
  await page.waitForURL('/blog/bookmark-semantic-search');
});

test('search shortcuts, mobile empty state and link to all hits are usable on a narrow screen', async t => {
  const page = await openPage(t, '/', 320);
  const dialog = await openDialog(page);
  const input = dialog.getByRole('searchbox');
  await dialog.getByRole('link', {name: '文章归档', exact: true}).tap();
  await page.waitForURL(/\/blog\/archive\/?$/);
  await openDialog(page);
  await input.fill('absent-query-12830123');
  await dialog.getByText(/没有找到/).waitFor();
  assert.equal(await dialog.getByRole('link', {name: /查看全部结果/}).count(), 0);
  await dialog.getByRole('button', {name:'Redis', exact: true}).tap();
  assert.equal(await input.inputValue(), 'Redis');
  await dialog.getByRole('link', {name: /查看全部结果/}).tap();
  await page.waitForURL(/\/search\?q=Redis/);
  await page.getByRole('main').getByRole('searchbox').waitFor();
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
});

test('category counts follow the keyword and year, and search filters can be removed independently', async t => {
  const page = await openPage(t, '/search?q=Redis');
  const main = page.getByRole('main');
  const catalog = require('../.docusaurus/blog-catalog/default/catalog.json');
  const bodies = require('../.docusaurus/blog-catalog/default/bodies.json');
  const {findArticles} = await import('../src/components/Library/search.mjs');
  const hits = findArticles(catalog, bodies, {q: 'Redis'});
  const total = main.getByRole('button', {name: /全部文章/});
  const summary = main.getByText('找到 ' + hits.length + ' 篇文章');
  await summary.waitFor();
  assert.equal(Number(await total.locator('span').innerText()), hits.length);
  assert.equal(await main.locator('article:not(:has(mark))').count(), 0);
  const category = main.getByRole('button', {name: /中间件与服务治理/});
  await category.click();
  const selected = await category.innerText();
  const n = Number(selected.match(/\d+$/)[0]);
  assert.equal(n, hits.filter(item => item.category === '中间件与服务治理').length);
  assert.equal(await main.locator('article').count(), Math.min(10, n));
  await main.getByLabel('按年份筛选').selectOption('2024');
  assert.equal(Number(await category.locator('span').innerText()),
    hits.filter(item => item.category === '中间件与服务治理' && item.date.startsWith('2024')).length);
  await page.reload();
  await category.waitFor();
  assert.equal(await category.getAttribute('aria-pressed'), 'true');
  assert.equal(await main.getByLabel('按年份筛选').inputValue(), '2024');
  await main.getByRole('button', {name: '清空搜索'}).click();
  assert.equal(await main.getByLabel('按年份筛选').inputValue(), '2024');
  await main.getByRole('button', {name: '清除筛选'}).click();
  await page.waitForURL(/\/search\/?$/);
  await main.getByRole('button', {name: 'Redis', exact: true}).click();
  await summary.waitFor();
});

test('the public UI has no feed actions and static browsing still paginates without JavaScript', async t => {
  const page = await browser.newPage({baseURL, javaScriptEnabled: false, viewport: {width: 390, height: 740}});
  t.after(() => page.close());
  await page.route('**/*', r => new URL(r.request().url()).origin === new URL(baseURL).origin ? r.continue() : r.abort());
  for (const path of ['/blog', '/search']) {
    await page.goto(path);
    assert.equal(await page.locator('a[href$="rss.xml"], a[href$="atom.xml"]').count(), 0);
  }
  const first = () => page.locator('main article a').first().getAttribute('href');
  const initial = await first();
  await page.getByRole('link', {name: '下一页'}).click();
  await page.waitForURL(/\/blog\/page\/2\/?$/);
  assert.notEqual(await first(), initial);
});

test('plain Enter never jumps from an empty dialog, and shortcuts work without article matches', async t => {
  const page = await openPage(t, '/blog');
  const dialog = await openDialog(page);
  const input = dialog.getByRole('searchbox');
  await input.press('Enter');
  assert.ok(await dialog.isVisible());
  await input.press('ArrowUp');
  await dialog.locator('[data-search-option]:last-child:focus').waitFor();
  await page.keyboard.press('ArrowDown');
  assert.ok(await input.evaluate(el => el === document.activeElement));
  await input.fill('代码之外');
  await dialog.getByRole('button', {name: '重新搜索'}).waitFor();
  await input.press('Enter');
  await page.waitForURL(/\/#human$/);
});

test('empty filtered results can drop the restrictions without losing the original keyword', async t => {
  const page = await openPage(t, '/search?q=609&category=' + encodeURIComponent('数据库与数据处理') + '&year=2018');
  const main = page.getByRole('main');
  await main.getByRole('button', {name:'仅按关键词搜索'}).click();
  await main.locator('article a[href="/blog/bookmark-semantic-search"] mark').filter({hasText: '609'}).waitFor();
  assert.equal(new URL(page.url()).search, '?q=609');
});
