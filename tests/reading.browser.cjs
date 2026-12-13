// Run against a built site in the same environment as tests/home.browser.cjs.
const {after, before, test} = require('node:test');
const assert = require('node:assert/strict');
const {chromium} = require('playwright-core');

const baseURL = process.env.HOME_URL || 'http://127.0.0.1:3000';
const article = '/blog/spring-mvc-architecture';
const body = '#__blog-post-container';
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

test('font size persists, resets and only changes the article body', async t => {
  const page = await open(t);
  const font = selector => page.locator(selector).first().evaluate(el => parseFloat(getComputedStyle(el).fontSize));
  const original = await font(body + ' p');
  const heading = await font('article h1');
  await page.getByRole('button', {name: '放大字号'}).click();
  assert.ok(await font(body + ' p') > original);
  assert.equal(await font('article h1'), heading);
  await page.reload();
  await page.waitForSelector('html[data-has-hydrated="true"]');
  await page.getByRole('button', {name: '恢复默认字号'}).filter({hasText:'18'}).waitFor();
  assert.ok(await font(body + ' p') > original);
  await page.getByRole('button', {name: '恢复默认字号'}).click();
  assert.equal(await font(body + ' p'), original);
  await page.getByRole('button', {name: '缩小字号'}).click();
  assert.ok(await font(body + ' p') < original);
});

test('focus mode removes side columns, can be reversed, and article progress follows scrolling', async t => {
  const page = await open(t);
  const aside = page.getByRole('complementary', {name: '阅读导航'});
  const focus = page.getByRole('button', {name: '专注阅读'});
  await aside.waitFor();
  await focus.click();
  assert.equal(await aside.isVisible(), false);
  await focus.press('Enter');
  await aside.waitFor();
  const progress = page.getByRole('progressbar', {name: '阅读进度'});
  assert.equal(await progress.getAttribute('aria-valuenow'), '0');
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  await page.waitForSelector('[role="progressbar"][aria-valuenow="100"]');
});

test('mobile contents navigate to a visible heading, and the narrow page fits', async t => {
  const page = await open(t, 320);
  const contents = page.getByRole('button', {name: '文章目录'});
  await contents.tap();
  const link = page.locator('nav[aria-label="文章目录"] a').first();
  const hash = await link.getAttribute('href');
  await link.tap();
  assert.equal(await contents.getAttribute('aria-expanded'), 'false');
  await page.waitForFunction(anchor => {
    const heading = document.getElementById(decodeURIComponent(anchor.slice(1)));
    const top = heading.getBoundingClientRect().top;
    return top >= document.querySelector('[aria-label="阅读工具"]').getBoundingClientRect().bottom
      && top < innerHeight;
  }, hash);
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
});

test('copy shares the canonical article URL, with a selectable fallback on denial', async t => {
  const page = await open(t, 390, article + '?test=1#part');
  // Intercept the write so the test never reads or replaces the system clipboard.
  await page.evaluate(() => Object.defineProperty(navigator, 'clipboard', {
    value: {writeText: async url => {
      if (window.copied) throw Error('denied');
      window.copied = url;
    }},
  }));
  const copy = page.getByRole('button', {name: '复制文章链接'});
  await copy.tap();
  await page.getByText('已复制', {exact: true}).waitFor();
  const canonical = await page.locator('link[rel="canonical"]').getAttribute('href');
  assert.equal(await page.evaluate(() => window.copied), canonical);
  await copy.tap();
  const input = page.getByRole('textbox', {name: '文章链接'});
  assert.equal(await input.inputValue(), canonical);
  assert.ok(await input.evaluate(el => el.selectionEnd - el.selectionStart === el.value.length));
});

test('empty legacy posts link to their complete articles without polluting the index', async t => {
  const replacements = [
    ['data-encryption-in-security-testing', 'security-data-encryption-in-testing'],
    ['product-security-system-exit-jwt-invalid', 'security-jwt-logout-invalidation'],
  ];
  for (const [source, target] of replacements) {
    const page = await open(t, 390, '/blog/' + source);
    assert.equal((await page.locator(body).textContent()).trim(), '');
    await page.getByRole('link', {name: '阅读完整文章'}).click();
    await page.waitForURL('/blog/' + target);
    // Client-side navigation updates history before the new MDX has mounted.
    await page.locator(body).filter({hasText: /\S/}).waitFor();
    assert.ok((await page.locator(body).innerText()).trim());
  }
});

test('without JavaScript, the article is readable and inactive tools are hidden', async t => {
  const page = await open(t, 390, article, false);
  assert.ok((await page.locator(body).innerText()).trim());
  assert.equal(await page.locator('[aria-label="阅读工具"]').isVisible(), false);
});

test('article author photo loads even when external images are blocked', async t => {
  const page = await open(t, 390);
  const image = page.locator('article header .avatar__photo').first();
  assert.ok(await image.evaluate(el => el.complete && el.naturalWidth > 0));
});

test('article has a wide reading column, linked category, directory navigation and working contents', async t => {
  const page = await open(t);
  const links = page.getByRole('navigation', {name: '文章导航'});
  assert.deepEqual(await links.locator('a').evaluateAll(items => items.map(a => a.pathname.replace(/\/$/, ''))),
    ['/blog', '/blog/tags', '/blog/archive']);
  assert.equal(await page.locator('meta[property="og:type"]').getAttribute('content'), 'article');
  assert.ok(await page.locator('script[type="application/ld+json"]').count());
  const header = page.locator('article header');
  assert.match(await header.locator('h1').innerText(), /SpringMVC/);
  assert.ok(await header.locator('time[datetime]').isVisible());
  const area = await page.locator(body).boundingBox();
  assert.ok(area.width >= 710 && area.width < 860);
  const side = page.getByRole('complementary', {name: '阅读导航'});
  const toc = side.getByRole('navigation', {name: '文章目录'});
  await toc.locator('a').last().click();
  await page.waitForURL(/#/);
  await page.waitForFunction(() =>
    Number(document.querySelector('[role="progressbar"]').getAttribute('aria-valuenow')) > 0);
  await header.getByRole('link', {name: 'Java 与 Spring', exact: true}).click();
  await page.waitForURL(url => url.pathname === '/blog' && url.searchParams.get('category') === 'Java 与 Spring');
  await page.locator('main button[aria-pressed="true"]').filter({hasText: 'Java 与 Spring'}).waitFor();
});

test('articles without headings offer recent posts and retain adjacent article navigation', async t => {
  const page = await open(t, 1120, '/blog/os-zero-copy');
  const side = page.getByRole('complementary', {name: '阅读导航'});
  assert.ok(await side.getByRole('navigation', {name: '近期文章'}).isVisible());
  assert.equal(await page.locator('article nav[aria-label="文章目录"]').count(), 0);
  const next = page.locator('main .pagination-nav a').last();
  const url = await next.getAttribute('href');
  await next.click();
  await page.waitForURL(url);
  await page.locator(body).filter({hasText: /\S/}).waitFor();
});

test('mobile reading preserves long titles and tag links on short screens', async t => {
  const page = await open(t, 320, '/blog/bookmark-semantic-search');
  assert.equal(await page.locator('article header h1').count(), 1);
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await page.goto('/blog/redis-stream-consumer-retry-mechanism');
  await page.waitForSelector('html[data-has-hydrated="true"]');
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await page.locator('main article a[href="/blog/tags/redis"]').first().tap();
  await page.waitForURL(/\/blog\/tags\/redis\/?$/);
  await page.locator('main h1').filter({hasText: 'Redis'}).waitFor();
});

test('legacy paragraph labels render as emphasis without changing the original article text', async t => {
  const page = await open(t, 390, article, false);
  const intro = page.locator(body + ' p').first();
  assert.match(await intro.textContent(), /^\*\*起因：\*\*/);
  assert.match(await intro.innerText(), /^起因：SpringMVC/);
  assert.equal(await intro.locator('strong').first().innerText(), '起因：');
});

test('static headings and table of contents agree across every public article', async t => {
  const page = await open(t, 320, article, false);
  const catalog = require('../.docusaurus/blog-catalog/default/catalog.json');
  for (const [index, post] of catalog.entries()) {
    const response = await page.request.get(post.href);
    assert.equal(response.status(), 200, post.href);
    const html = await response.text();
    assert.ok(!html.includes('\0'), 'invalid character in ' + post.href);
    const report = await page.evaluate(html => {
      const doc = new DOMParser().parseFromString(html, 'text/html');
      const links = selector => Array.from(doc.querySelectorAll(selector));
      return {
        broken: links('aside nav[aria-label="文章目录"] a').some(a =>
          !doc.getElementById(decodeURIComponent(a.hash.slice(1)))),
        adjacent: links('main .pagination-nav a').map(a => a.getAttribute('href')),
        bodyCount: doc.querySelectorAll('#__blog-post-container').length,
      };
    }, html);
    assert.equal(report.bodyCount, 1, post.href);
    assert.equal(report.broken, false, post.href);
    assert.deepEqual(report.adjacent, [catalog[index - 1]?.href, catalog[index + 1]?.href].filter(Boolean), post.href);
  }
});
