// Use the catalog from the same production build as HOME_URL.
const {after, before, test} = require('node:test');
const assert = require('node:assert/strict');
const {chromium} = require('playwright-core');
const catalog = require('../.docusaurus/blog-catalog/default/catalog.json');

const baseURL = process.env.HOME_URL || 'http://127.0.0.1:3000';
const years = [...new Set(catalog.map(post => post.date.slice(0, 4)))].sort().reverse();
const rows = 'main section[id] ul li a';
let browser;
before(async () => {
  browser = await chromium.launch(process.env.CHROME_PATH
    ? {executablePath: process.env.CHROME_PATH} : {channel: 'chrome'});
});
after(() => browser?.close());

async function open(t, path, width = 1360, javaScriptEnabled = true) {
  const page = await browser.newPage({baseURL, javaScriptEnabled, reducedMotion: 'reduce',
    viewport: {width, height: 800}, hasTouch: width < 768});
  t.after(() => page.close());
  page.setDefaultTimeout(4000);
  await page.route('**/*', route => new URL(route.request().url()).origin === new URL(baseURL).origin
    ? route.continue() : route.abort());
  const response = await page.goto(path);
  assert.equal(response.status(), 200);
  if (javaScriptEnabled) await page.waitForSelector('html[data-has-hydrated="true"]');
  return page;
}

async function checkYear(page, year) {
  await page.waitForURL(url => url.hash === '#' + year);
  const heading = page.locator('main section[id="' + year + '"] h2');
  assert.ok((await heading.innerText()).includes(year));
  const {y, height} = await heading.boundingBox();
  const nav = await page.locator('.navbar').boundingBox();
  const years = await page.locator('main nav[aria-label="按年份浏览"]').boundingBox();
  if (page.viewportSize().width <= 800) {
    assert.ok(y >= years.y + years.height - 1, 'the year menu obscures its heading');
  }
  assert.ok(y >= nav.y + nav.height - 1 && y + height <= page.viewportSize().height,
    'year heading should be visible below the navigation bar');
}

test('the blog archive lists the complete catalog in descending UTC date order', async t => {
  const page = await open(t, '/blog');
  const main = page.locator('main');
  await main.getByRole('link', {name: '文章归档'}).click();
  await page.waitForURL(/\/blog\/archive\/?$/);
  await main.locator('h1').filter({hasText: '文章归档'}).waitFor();
  assert.match(await main.getByRole('link', {name: /博客库$/}).getAttribute('href'), /^\/blog\/?$/);
  assert.match(await main.getByRole('link', {name: '标签', exact: true}).getAttribute('href'), /^\/blog\/tags\/?$/);

  const posts = await page.locator(rows).evaluateAll(links => links.map(link => ({
    href: link.pathname.replace(/\/$/, ''),
    date: link.querySelector('time[datetime]').dateTime,
    year: link.closest('section').id,
    label: link.textContent,
  })));
  const byHref = new Map(catalog.map(post => [post.href.replace(/\/$/, ''), post]));
  assert.deepEqual(posts.map(p => p.href).sort(), [...byHref.keys()].sort());
  for (const old of ['/blog/product-security-system-exit-jwt-invalid', '/blog/data-encryption-in-security-testing']) {
    assert.ok(!posts.some(p => p.href === old), old);
  }
  assert.deepEqual(posts.map(p => p.date), catalog.map(p => p.date).sort().reverse());
  for (const post of posts) {
    const expected = byHref.get(post.href);
    assert.equal(post.date, expected.date, post.href);
    assert.equal(post.year, expected.date.slice(0, 4));
    assert.ok(post.label.includes(expected.title) && post.label.includes(expected.category), post.href);
  }
  const anchors = main.locator('nav[aria-label="按年份浏览"] a');
  assert.deepEqual(await anchors.evaluateAll(items => items.map(a => a.hash)), years.map(y => '#' + y));
  await main.locator('nav[aria-label="按年份浏览"] a[href="#2022"]').click();
  await checkYear(page, '2022');
});

test('mobile archive filters by keyword, clears and recovers from no matches', async t => {
  const page = await open(t, '/blog/archive', 320);
  const main = page.locator('main');
  const input = main.getByRole('searchbox', {name: '搜索归档'});
  const links = page.locator(rows);
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await input.fill('Redis');
  const hits = await links.evaluateAll(items => items.map(a => a.pathname.replace(/\/$/, '')));
  assert.ok(hits.length > 0 && hits.length < catalog.length);
  for (const post of catalog.filter(p => /redis/i.test(p.title))) {
    assert.ok(hits.includes(post.href.replace(/\/$/, '')), post.href);
  }
  await main.getByRole('button', {name: '清空搜索'}).tap();
  assert.equal(await input.inputValue(), '');
  assert.equal(await links.count(), catalog.length);
  await input.fill('no-such-archive-entry-8275xyz');
  await main.getByRole('status').filter({hasText: '没有匹配'}).waitFor();
  assert.equal(await links.count(), 0);
  await input.press('Escape');
  assert.equal(await input.inputValue(), '');
  assert.equal(await links.count(), catalog.length);
  await links.first().tap();
  await page.waitForSelector('article h1');
});

for (const js of [true, false]) {
  test('direct year links work at 320px ' + (js ? 'with JS' : 'without JS'), async t => {
    const page = await open(t, '/blog/archive#2022', 320, js);
    await checkYear(page, '2022');
    assert.equal(await page.locator(rows).count(), catalog.length);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    if (!js) assert.equal(await page.locator('main').getByRole('searchbox').count(), 0);
  });
}

test('filtered year stays selected near the bottom, and Back restores the same results', async t => {
  const page = await open(t, '/blog/archive');
  const input = page.getByRole('searchbox', {name: '搜索归档'});
  await input.fill('Redis');
  const before = await page.locator(rows).count();
  await page.locator('main nav a[href="#2022"]').click();
  await checkYear(page, '2022');
  await page.locator('main nav a[href="#2022"][aria-current="location"]').waitFor();
  await page.locator('section[id="2022"] a').first().click();
  await page.waitForSelector('article h1');
  await page.goBack();
  await page.waitForSelector('main section[id="2022"]');
  assert.equal(await input.inputValue(), 'Redis');
  assert.equal(await page.locator(rows).count(), before);
  await checkYear(page, '2022');
  // A smooth history restoration can stop a few pixels short of the bottom.
  const selected = page.locator('main nav a[href="#2022"][aria-current="location"]');
  await page.evaluate(() => window.scrollBy(0, -4));
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  await selected.waitFor();
  await page.reload();
  await page.waitForSelector('html[data-has-hydrated="true"]');
  await selected.waitFor();
  assert.equal(await input.inputValue(), 'Redis');
  assert.equal(await page.locator(rows).count(), before);
  await checkYear(page, '2022');
  await input.press('Escape');
  assert.equal(await page.locator(rows).count(), catalog.length);
  assert.equal(new URL(page.url()).hash, '');
});
