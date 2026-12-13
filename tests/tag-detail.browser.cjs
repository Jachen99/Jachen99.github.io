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

async function openTag(t, slug, {width = 1360, javaScriptEnabled = true} = {}) {
  const page = await browser.newPage({baseURL, viewport: {width, height: 820},
    hasTouch: width < 768, reducedMotion: 'reduce', javaScriptEnabled});
  t.after(() => page.close());
  page.setDefaultTimeout(4000);
  await page.route('**/*', route => new URL(route.request().url()).origin === new URL(baseURL).origin
    ? route.continue() : route.abort());
  const response = await page.goto('/blog/tags/' + slug);
  assert.equal(response.status(), 200);
  if (javaScriptEnabled) await page.waitForSelector('html[data-has-hydrated="true"]');
  return page;
}

test('tag detail shows compact cards instead of the sidebar and full posts', async t => {
  const page = await openTag(t, 'redis');
  assert.match(await page.locator('main h1').innerText(), /#\s*Redis/);
  assert.match(await page.title(), /Redis/);
  assert.match(await page.locator('link[rel="canonical"]').getAttribute('href'), /\/blog\/tags\/redis\/?$/);
  assert.equal(await page.locator('aside.col, main article .markdown, main article pre').count(), 0);
  const cards = page.locator('main article > a:has(h2)');
  assert.ok(await cards.count() > 1);
  for (const card of await cards.all()) {
    assert.ok((await card.locator('time').getAttribute('datetime')).length);
    const excerpt = (await card.locator('p').textContent()).trim();
    assert.ok(excerpt.length > 0 && excerpt.length <= 140);
  }
  const href = await cards.first().getAttribute('href');
  await cards.first().press('Enter');
  await page.waitForURL(href);
  await page.waitForSelector('#__blog-post-container');
});

test('two 安全 tag URLs retain their distinct posts and bypass empty legacy articles without JS', async t => {
  const jwt = '/blog/security-jwt-logout-invalidation';
  const crypto = '/blog/security-data-encryption-in-testing';
  const jasypt = '/blog/springboot-jasypt-nacos-encryption';
  for (const [slug, expected] of [['secure', [jwt, crypto, jasypt]], ['安全', [jwt, crypto]], ['java', [jwt]]]) {
    const page = await openTag(t, slug, {javaScriptEnabled: false});
    const links = await page.locator('main article > a:has(h2)').evaluateAll(items =>
      items.map(item => item.pathname.replace(/\/$/, '')));
    for (const href of expected) assert.ok(links.includes(href), slug + ' should list ' + href);
    if (slug === '安全') assert.ok(!links.includes(jasypt));
    assert.equal(links.length, new Set(links).size);
    assert.ok(!links.includes('/blog/product-security-system-exit-jwt-invalid'));
    assert.ok(!links.includes('/blog/data-encryption-in-security-testing'));
    if (!await page.locator('.pagination-nav a').count()) {
      assert.equal(parseInt(await page.locator('main h1 + span').innerText(), 10), links.length);
    }
  }
});

test('nested tag pages fit narrow phones and lead back to tags or the library', async t => {
  const page = await openTag(t, 'sentinel/spring-security', {width: 320});
  assert.match(await page.locator('main h1').innerText(), /Spring Security/);
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  assert.ok(await page.locator('main a[href="/blog"]').isVisible());
  await page.locator('main a[href="/blog/tags"], main a[href="/blog/tags/"]').tap();
  await page.waitForURL(/\/blog\/tags\/?$/);
  await page.locator('main a[href="/blog/tags/redis"]').waitFor();
});
