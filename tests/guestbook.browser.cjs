const {after, before, test} = require('node:test');
const assert = require('node:assert/strict');
const {chromium} = require('playwright-core');

const {preview, staticFile} = require('./visitor-preview.cjs');
let browser;
before(async () => {
  browser = await chromium.launch(process.env.CHROME_PATH
    ? {executablePath: process.env.CHROME_PATH} : {channel: 'chrome'});
});
after(() => browser?.close());

// No requests reach the local visitor service, including the visit counter.
async function open(t, handle, {width = 1360, javaScriptEnabled = true} = {}) {
  const page = await browser.newPage({baseURL:preview, viewport: {width, height: 800},
    hasTouch: width < 768, reducedMotion: 'reduce', javaScriptEnabled});
  t.after(() => page.close());
  page.setDefaultTimeout(4000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  t.after(() => assert.deepEqual(errors, []));
  await page.route('**/*', async route => {
    const request = route.request();
    const url = new URL(request.url());
    if (url.origin === preview && !url.pathname.startsWith('/api/')) return staticFile(route);
    if (url.origin !== 'http://127.0.0.1:4397' || !url.pathname.startsWith('/api/')) return route.abort();
    const headers = {'Access-Control-Allow-Origin': preview,
      'Access-Control-Allow-Headers': 'Content-Type', 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS'};
    if (request.method() === 'OPTIONS') return route.fulfill({status: 204, headers});
    const data = url.pathname === '/api/messages' ? await handle(request, url) :
      {json: {today: 1, total: 1, views: 1, likes: 0}};
    return route.fulfill({headers, ...data});
  });
  await page.goto('/guestbook');
  if (javaScriptEnabled) await page.waitForSelector('html[data-has-hydrated="true"]');
  return page;
}

test('a submission stays private while pending, trims fields and cannot be sent twice', async t => {
  const posts = [];
  let approved = false;
  let resolve;
  const pending = new Promise(done => { resolve = done; });
  const page = await open(t, async request => {
    if (request.method() === 'GET') {
      const items = approved ? [{...posts[0], id: 1, createdAt: '2026-12-13T01:02:03Z', reply: null}] : [];
      return {json: {total: items.length, items}};
    }
    posts.push(request.postDataJSON());
    await pending;
    return {status: 202, json: {pending: true}};
  });
  const form = page.getByRole('form', {name: '写留言'});
  const name = form.getByLabel('昵称');
  const body = form.getByLabel('留言内容');
  await page.getByText('还没有公开留言').waitFor();
  await name.fill('  测试读者  ');
  await body.fill('   ');
  const submit = form.getByRole('button', {name: '提交留言'});
  await submit.click();
  assert.equal(posts.length, 0);
  await body.fill('  合成测试留言  ');
  await form.getByText('10 / 500').waitFor();
  await submit.press('Enter');
  await form.getByRole('button', {name: '提交中…'}).waitFor();
  assert.ok(await form.locator('button[type=submit]').isDisabled());
  resolve();
  await form.getByText(/已提交，等待站长审核/).waitFor();
  assert.deepEqual(posts, [{name: '测试读者', text: '合成测试留言'}]);
  assert.equal(await name.inputValue(), '');
  assert.equal(await body.inputValue(), '');
  const refresh = page.getByRole('button', {name: '刷新留言'});
  await Promise.all([page.waitForResponse(response => response.url().includes('/api/messages?')), refresh.click()]);
  await page.getByText('还没有公开留言').waitFor();
  assert.equal(await page.getByText('合成测试留言').count(), 0);
  approved = true;
  await refresh.click();
  await page.getByText('合成测试留言', {exact: true}).waitFor();
});

test('messages and replies render as text, with responsive pagination and retry', async t => {
  const text = '<i>合成内容</i>' + 'x'.repeat(100);
  let calls = 0;
  const page = await open(t, (request, url) => {
    if (++calls === 1) return {status: 503, json: {error: '模拟服务失败'}};
    const offset = Number(url.searchParams.get('offset'));
    const limit = Number(url.searchParams.get('limit'));
    const items = Array.from({length: Math.min(limit, 11 - offset)}, (_, i) => ({
      id: offset + i, name: '测试读者' + (offset + i + 1), text,
      createdAt: '2026-12-13T01:02:03Z', reply: i ? null : '<b>合成回复</b>',
    }));
    return {json: {total: 11, items}};
  }, {width: 320});
  await page.getByRole('button', {name: '重试'}).tap();
  const list = page.getByRole('region', {name: '公开留言'});
  await list.getByText('<b>合成回复</b>', {exact: true}).waitFor();
  assert.equal(await list.locator('article').count(), 10);
  assert.equal(await list.locator('article b, article i').count(), 0);
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
  await list.getByRole('button', {name: '下一页'}).tap();
  await list.getByText('测试读者11', {exact: true}).waitFor();
  assert.equal(await list.locator('article').count(), 1);
  await list.getByRole('button', {name: '上一页'}).tap();
  await list.getByText('测试读者1', {exact: true}).waitFor();
});

test('failed submission preserves the draft, and no script offers no inactive form', async t => {
  let attempts = 0;
  const page = await open(t, request => request.method() === 'GET'
    ? {json: {total: 0, items: []}}
    : ++attempts === 1 ? {status: 429, json: {error: '稍后再试'}} : {status: 202, json: {pending: true}});
  await page.getByLabel('昵称').fill('读者');
  const body = page.getByLabel('留言内容');
  await body.fill('待重试');
  await page.getByRole('button', {name: '提交留言'}).click();
  await page.locator('form [role=alert]').waitFor();
  assert.equal(await body.inputValue(), '待重试');
  await page.getByRole('button', {name: '提交留言'}).click();
  await page.getByText(/已提交，等待站长审核/).waitFor();
  assert.equal(attempts, 2);
  const staticPage = await open(t, () => ({status: 503}), {javaScriptEnabled: false, width: 320});
  await staticPage.getByText(/请启用 JavaScript/).waitFor();
  assert.equal(await staticPage.locator('main form').count(), 0);
});
