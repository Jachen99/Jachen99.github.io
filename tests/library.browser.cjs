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

test('Ctrl K searches articles with all external requests blocked and Enter opens a result', async t => {
  const page = await openPage(t, '/');
  await page.keyboard.press('Control+k');
  const dialog = page.getByRole('dialog', {name: '站内搜索'});
  const input = dialog.getByRole('searchbox');
  await input.fill('书签 语义检索');
  await dialog.locator('a[href="/blog/bookmark-semantic-search"]').waitFor();
  await input.press('ArrowDown');
  await page.keyboard.press('Enter');
  await page.waitForURL('/blog/bookmark-semantic-search');
  await page.waitForSelector('article h1');
  assert.equal(await dialog.count(), 0);
});

test('mobile search has an empty state, a clear action and keyboard dismissal', async t => {
  const page = await openPage(t, '/', 320);
  const trigger = page.getByRole('link', {name:'站内搜索'});
  await trigger.tap();
  const dialog = page.getByRole('dialog', {name:'站内搜索'});
  await dialog.getByRole('searchbox').fill('qzx-no-article-223');
  await dialog.getByText(/没有找到/).waitFor();
  await dialog.getByRole('button', {name:'清空搜索'}).tap();
  assert.equal(await dialog.getByRole('searchbox').inputValue(), '');
  assert.ok(await dialog.evaluate(el => el.scrollWidth <= el.clientWidth));
  await page.keyboard.press('Escape');
  assert.equal(await dialog.count(), 0);
});

test('library intersects category, year and keyword across old pages, preserves URL on reload and resets', async t => {
  const page = await openPage(t, '/blog');
  const main = page.locator('main');
  await main.getByRole('button', {name:/Java 与 Spring/}).click();
  await main.getByLabel('按年份筛选').selectOption('2018');
  await main.getByRole('searchbox').fill('集合');
  const results = main.locator('article');
  await results.first().waitFor();
  assert.ok(await results.count() > 0);
  const url = page.url();
  assert.equal(new URL(url).searchParams.get('year'), '2018');
  await page.reload();
  await page.waitForSelector('html[data-has-hydrated="true"]');
  await main.locator('article').first().waitFor();
  assert.equal(await main.getByRole('searchbox').inputValue(), '集合');
  for (const card of await results.all()) {
    assert.match(await card.innerText(), /2018/);
    assert.match(await card.innerText(), /Java 与 Spring/);
  }
  await main.getByRole('searchbox').fill('qzx-no-article-223');
  await main.getByText(/没有找到/).waitFor();
  await main.getByRole('button', {name:'清除筛选'}).click();
  assert.equal(await results.count(), 10);
  assert.equal(new URL(page.url()).search, '');
});

test('mobile year, sort, paging and old search links reach working articles', async t => {
  const page = await openPage(t, '/blog', 320);
  const main = page.locator('main');
  await main.getByLabel('排序方式').selectOption('oldest');
  assert.match(await main.locator('article').first().innerText(), /2018/);
  await main.getByRole('link', {name:'下一页'}).click();
  await page.waitForURL(url => url.searchParams.get('page') === '2');
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await page.goto('/search?q=Elasticsearch');
  await main.locator('article a[href="/blog/es-advanced-syntax-and-sharding-strategy"]').click();
  await page.waitForSelector('article h1');
  await page.goBack();
  await page.waitForFunction(() => document.querySelector('main input')?.value === 'Elasticsearch');
});

test('an unavailable full-text chunk keeps titles searchable and can be retried', async t => {
  const page = await openPage(t, '/blog');
  let blocked = 0;
  const offline = route => { blocked++; return route.abort(); };
  await page.route('**/assets/js/*article-text*.js', offline);
  await page.locator('main input').fill('书签');
  const retry = page.getByRole('button', {name:'重试'});
  await retry.waitFor();
  assert.ok(blocked > 0);
  assert.equal(await page.locator('main article a[href="/blog/bookmark-semantic-search"]').count(), 1);
  await page.unroute('**/assets/js/*article-text*.js', offline);
  await retry.click();
  await retry.waitFor({state:'hidden'});
  await page.locator('main input').fill('609');
  await page.locator('main article a[href="/blog/bookmark-semantic-search"] mark').filter({hasText: '609'}).waitFor();
  await page.waitForFunction(() => !document.querySelector('main')?.textContent.includes('正在搜索正文'));
  assert.equal(await retry.count(), 0);
});

test('without scripts the library has a full-width list and usable pagination', async t => {
  const page = await browser.newPage({baseURL, javaScriptEnabled: false});
  t.after(() => page.close());
  await page.goto('/blog');
  assert.ok((await page.locator('main article').first().boundingBox()).width > 600);
  await page.getByRole('link', {name:'下一页'}).click();
  await page.waitForURL(/\/blog\/page\/2\/?$/);
  assert.ok(await page.locator('main article').count());
});

test('URL filtering works without URLSearchParams.size or native dialogs', async t => {
  const page = await openPage(t, '/blog');
  await page.addInitScript(() => {
    delete URLSearchParams.prototype.size;
    delete HTMLDialogElement.prototype.close;
    delete HTMLDialogElement.prototype.showModal;
  });
  await page.reload();
  await page.waitForSelector('html[data-has-hydrated="true"]');
  await page.locator('main input').fill('MySQL');
  assert.equal(new URL(page.url()).searchParams.get('q'), 'MySQL');
  await page.getByRole('link', {name:'站内搜索'}).click();
  await page.waitForURL(/\/search\/?$/);
});

test('typing on a later archive page keeps focus and searches the entire catalog', async t => {
  const page = await openPage(t, '/blog/page/3');
  const field = page.locator('main input');
  await field.pressSequentially('Elasticsearch', {delay: 50});
  assert.equal(await field.inputValue(), 'Elasticsearch');
  assert.ok(await field.evaluate(el => el === document.activeElement));
  await page.locator('main article a[href="/blog/es-advanced-syntax-and-sharding-strategy"]').waitFor();
});

test('blog tags open, reload and hydrate in Chinese and English browsers', async t => {
  for (const locale of ['zh-CN', 'en-US']) {
    const page = await browser.newPage({baseURL, locale, viewport: {width: 390, height: 800}});
    t.after(() => page.close());
    page.setDefaultTimeout(6000);
    const errors = [];
    page.on('console', message => {
      if (message.type() === 'error' && /React Root|hydration|ChunkLoadError/i.test(message.text())) {
        errors.push(message.text().slice(0, 80));
      }
    });
    await page.route('**/*', route => new URL(route.request().url()).origin === new URL(baseURL).origin
      ? route.continue() : route.abort());
    await page.goto('/blog');
    await page.waitForSelector('html[data-has-hydrated="true"]');
    await page.getByRole('link', {name: '标签', exact: true}).click();
    await page.waitForURL(/\/blog\/tags\/?$/);
    await page.getByRole('heading', {name: '标签', exact: true}).waitFor();
    for (const path of ['/blog/tags', '/blog/tags/']) {
      const response = await page.goto(path);
      assert.equal(response.status(), 200);
      await page.waitForSelector('html[data-has-hydrated="true"]');
      const tags = page.locator('main a[href^="/blog/tags/"]');
      assert.ok(await tags.count() > 0);
      assert.equal(errors.length, 0, errors[0]);
    }
    await page.reload();
    await page.waitForSelector('html[data-has-hydrated="true"]');
    await page.locator('main a[href="/blog/tags/redis"]').click();
    await page.waitForURL(/\/blog\/tags\/redis\/?$/);
    await page.locator('main h1').filter({hasText: 'Redis'}).waitFor();
    await page.locator('main article a h2').first().waitFor();
    assert.equal(errors.length, 0, errors[0]);
  }
});

test('all tag destinations, including nested and Chinese paths, serve articles', async t => {
  const page = await openPage(t, '/blog/tags');
  const tags = await page.locator('main a[href^="/blog/tags/"]').evaluateAll(links =>
    links.map(a => ({
      href: a.getAttribute('href'), label: a.firstChild.textContent, count: Number(a.querySelector('span').textContent),
    })));
  const hrefs = new Set(tags.map(tag => tag.href));
  assert.equal(hrefs.size, tags.length);
  assert.ok(hrefs.has('/blog/tags/安全') && hrefs.has('/blog/tags/sentinel/spring-security'));
  for (const {href, label, count} of tags) {
    const response = await page.request.get(href);
    assert.equal(response.status(), 200, href);
    const detail = await page.evaluate(html => {
      const doc = new DOMParser().parseFromString(html, 'text/html');
      return {
        title: doc.querySelector('main h1').textContent,
        total: parseInt(doc.querySelector('main h1 + span').textContent, 10),
        articles: doc.querySelectorAll('main article > a').length,
        paginated: Boolean(doc.querySelector('.pagination-nav a')),
      };
    }, await response.text());
    assert.equal(detail.title, '#' + label, href);
    assert.equal(detail.total, count, href);
    assert.ok(detail.articles > 0, href);
    if (!detail.paginated) assert.equal(detail.articles, count, href);
  }
});

test('topic directory filters locally, clears, and supports keyboard navigation', async t => {
  const page = await openPage(t, '/blog/tags');
  const search = page.getByRole('searchbox', {name: '搜索标签'});
  const links = page.locator('main a[href^="/blog/tags/"]');
  const total = await links.count();
  assert.ok(await page.locator('main section h2').count() >= 6);
  const names = await links.allTextContents();
  assert.equal(new Set(names.map(name => name.replace(/\d+$/, ''))).size, total);
  await search.fill('  rEDIs  ');
  assert.equal(await links.count(), 1);
  assert.equal(await links.first().getAttribute('href'), '/blog/tags/redis');
  await search.press('Escape');
  assert.equal(await links.count(), total);
  await search.fill('没有这个标签');
  assert.equal(await links.count(), 0);
  assert.match(await page.locator('main [role="status"]').innerText(), /没有匹配/);
  await page.getByRole('button', {name: '清空搜索'}).click();
  assert.equal(await links.count(), total);
  assert.ok(await search.evaluate(el => el === document.activeElement));
  await search.fill('Spring Security');
  await links.first().press('Enter');
  await page.waitForURL(/\/blog\/tags\/sentinel\/spring-security\/?$/);
});

test('topic directory preserves direct tag links on narrow phones without JavaScript', async t => {
  const page = await browser.newPage({baseURL, javaScriptEnabled: false, viewport: {width: 320, height: 740}});
  t.after(() => page.close());
  await page.route('**/*', route => new URL(route.request().url()).origin === new URL(baseURL).origin
    ? route.continue() : route.abort());
  await page.goto('/blog/tags/');
  assert.equal(await page.locator('main input:visible').count(), 0);
  const links = page.locator('main a[href^="/blog/tags/"]');
  const hrefs = await links.evaluateAll(items => items.map(a => a.getAttribute('href')));
  assert.ok(hrefs.length >= 32 && new Set(hrefs).size === hrefs.length);
  assert.ok(await links.evaluateAll(items => items.every(a => a.getBoundingClientRect().height >= 44)));
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await page.locator('main a[href="/blog/tags/安全"]').click();
  await page.locator('main article').first().waitFor();
});
