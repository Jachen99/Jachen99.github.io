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

const article = '/blog/spring-mvc-architecture';
const catalog = require('../.docusaurus/blog-catalog/default/catalog.json');
const metrics = Object.fromEntries(catalog.map(({href},i)=>[href,{views:i?1000+i:0,likes:i?catalog.length-i:0}]));
const button = (page, name) => page.getByRole('button', {name, exact:true});
const link = (page, name) => page.getByRole('link', {name, exact:true});

// The test server proxies preview assets. Let pending route.fetch/fulfill
// pairs finish before closing the page disposes their responses.
async function closePreview(page) {
  await page.unrouteAll({behavior:'wait'});
  await page.close();
}

async function setup(t, {offline=false, blocked=false, width=1360, historicalViews=0}={}) {
  const page = await browser.newPage({baseURL:preview, viewport:{width,height:820}});
  const calls = [];
  const errors = [];
  page.setDefaultTimeout(3200);
  page.on('pageerror', e => errors.push(e.message));
  t.after(async () => {await closePreview(page); assert.deepEqual(errors, []);});
  if (blocked) await page.addInitScript(() => {
    Object.defineProperty(window,'localStorage',{get(){throw new Error('blocked');}});
  });
  await page.route('**/*', async route => {
    const req = route.request();
    const url = new URL(req.url());
    if (url.origin === preview) return staticFile(route);
    if (url.origin !== 'http://127.0.0.1:4397') return route.abort();
    if (offline) return route.abort();
    const data = req.postDataJSON();
    calls.push({method:req.method(),path:url.pathname,search:url.search,data,referrer:req.headers().referer});
    const json = url.pathname === '/api/articles' ? {items:metrics}
      : url.pathname === '/api/like' ? {liked:data.liked,likes:data.liked?3:2}
      : {today:4,total:8708,views:3+historicalViews,historicalViews,likes:2};
    return route.fulfill({headers:{'Access-Control-Allow-Origin':preview},json});
  });
  return {page,calls};
}

test('statistics default on, omit search terms and referrer, and remember opt-out', async t => {
  const {page,calls} = await setup(t);
  await page.goto('/search?q=only_here');
  const footer = page.locator('footer.footer');
  await footer.getByText(/今日访客.*4/).waitFor();
  assert.deepEqual(calls.filter(x=>x.path!=='/api/articles').map(x=>x.path), ['/api/visit']);
  await page.getByRole('main').getByRole('searchbox').first().fill('java');
  await page.waitForURL(url=>url.searchParams.get('q')==='java');
  await page.evaluate(()=>{window.location.hash='section'});
  await page.goto(article);
  await page.getByText('3 次阅读').waitFor();
  const visits = calls.filter(x=>x.path==='/api/visit');
  assert.deepEqual(visits.map(x=>x.data.path), ['/search', article]);
  assert.match(visits[0].data.visitor, /^[a-f0-9]{32}$/);
  assert.equal(visits[1].data.visitor,visits[0].data.visitor);
  assert.ok(!JSON.stringify(calls).includes('only_here'));
  assert.ok(calls.every(x=>!x.referrer));
  await footer.getByText('统计说明').click();
  await button(footer,'停止统计').click();
  await button(footer,'参与统计').waitFor();
  await page.reload();
  await page.getByText('3 次阅读').waitFor();
  await footer.getByText('统计说明').click();
  await button(footer,'参与统计').waitFor();
  assert.equal(await page.evaluate(()=>localStorage.getItem('blog:day')), null);
  await page.goto('/');
  await footer.getByText(/今日访客.*4/).waitFor();
  assert.equal(calls.filter(x=>x.path==='/api/visit').length,2);
  await footer.getByText('统计说明').click();
  await Promise.all([page.waitForResponse(r => r.url().endsWith('/api/visit')),
    button(footer,'参与统计').click()]);
  await button(footer,'停止统计').waitFor();
  assert.equal(calls.filter(x=>x.path==='/api/visit').length,3);
});

test('mobile article retains reversible likes without history or favorites', async t => {
  const {page,calls} = await setup(t,{width:320});
  await page.addInitScript(()=>localStorage.setItem('blog:remember','1'));
  await page.goto(article);
  await page.getByText('3 次阅读').waitFor();
  const main=page.locator('main');
  await button(main,'点赞').click();
  await main.locator('button[aria-label="点赞"][aria-pressed=true]').waitFor();
  await button(main,'点赞').click();
  await main.locator('button[aria-label="点赞"][aria-pressed=false]').waitFor();
  const likes = calls.filter(x=>x.path==='/api/like').map(x=>x.data);
  assert.deepEqual(likes.map(x=>x.liked),[true,false]);
  assert.match(likes[0].actor,/^[a-f0-9]{32}$/);
  assert.equal(likes[0].actor, likes[1].actor);
  assert.equal(await main.getByRole('button',{name:/收藏/}).count(),0);
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  assert.equal(await page.locator('a[href="/reading"]').count(),0);
  assert.equal(await page.evaluate(()=>localStorage.getItem('blog:recent')),null);
  await link(main,'留言板').click();
  await page.waitForSelector('main h1');
  assert.equal(new URL(page.url()).pathname.replace(/\/$/,''), '/guestbook');
});

test('reading route and links are retired across all entry points',async t=>{
  const {page,calls}=await setup(t);
  for (const path of ['/', '/blog', article, '/guestbook']) {
    await page.goto(path);
    await page.waitForSelector('html[data-has-hydrated=true]');
    assert.equal(await page.locator('a[href^="/reading"]').count(),0);
    assert.equal(await page.getByText(/阅读足迹|我的收藏/).count(),0);
  }
  const old = await page.goto('/reading');
  assert.equal(old.status(),404);
  assert.ok(!calls.some(x=>x.data?.path==='/reading'));
});

test('when the counter is offline, keep the article readable and show a retry',async t=>{
  const {page}=await setup(t,{offline:true});
  await page.goto(article);
  await page.locator('footer.footer').getByText('统计暂不可用').waitFor();
  await button(page,'刷新统计').click();
  await page.locator('footer.footer').getByText('统计暂不可用').waitFor();
  assert.equal(await page.getByText('0 次阅读').count(),0);
  await page.locator('#__blog-post-container').waitFor();
});

test('blocked storage falls back to a read-only statistics request', async t=>{
  const {page,calls}=await setup(t,{blocked:true});
  await page.goto(article);
  await page.getByText('3 次阅读').waitFor();
  await page.getByText('统计说明').click();
  await page.getByText(/当前浏览器无法保存统计选择/).waitFor();
  assert.deepEqual(calls.map(x=>x.path),['/api/stats']);
  await button(page,'点赞').click();
  await page.locator('main').getByText(/当前浏览器无法保存/).waitFor();
  assert.equal(calls.length,1);
});

test('article displays only the combined read count on mobile',async t=>{
  const {page}=await setup(t,{width:320,historicalViews:141});
  await page.goto(article);
  const header=page.locator('article header').first();
  const views=header.getByText('144 次阅读',{exact:true});
  await views.waitFor();
  assert.equal(await views.count(),1);
  assert.equal(await header.getByText(/含估算|按发布时间估算|本站记录/).count(),0);
  assert.equal(await header.locator('[title*="估算"],[aria-label*="估算"]').count(),0);
  assert.equal(await views.locator('button').count(),0);
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  assert.ok(!await page.locator('#__blog-post-container').getByText('含估算').count());
  assert.equal(await page.locator('footer.footer').getByText(/累计浏览.*8708/).count(),1);
});

test('article without any historical estimate shows its observed count alone',async t=>{
  const {page}=await setup(t);
  await page.goto(article);
  await page.getByText('3 次阅读').waitFor();
  assert.equal(await page.getByText('含估算',{exact:true}).count(),0);
});

test('cards use one read-only snapshot across filters, sort and paging', async t => {
  const {page,calls}=await setup(t,{width:320});
  await page.goto('/blog');
  const main = page.locator('main');
  const rows = main.locator('article > a');
  async function verifyPage() {
    await rows.first().getByText(/次阅读/).waitFor();
    const cards = await rows.evaluateAll(links => links.map(a=>[a.pathname.replace(/\/$/,''),a.innerText]));
    assert.ok(cards.length > 0);
    for (const [path,text] of cards) {
      const counts = metrics[path];
      assert.ok(text.includes(counts.views + ' 次阅读'), path);
      assert.ok(text.includes(counts.likes + ' 赞'), path);
    }
    assert.equal(await rows.locator('button').count(),0);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  }
  await verifyPage();
  await rows.first().getByText('0 赞',{exact:true}).waitFor();
  await main.getByLabel('按年份筛选').selectOption('2018');
  await main.getByLabel('排序方式').selectOption('oldest');
  await verifyPage();
  await main.getByRole('link',{name:'下一页'}).click();
  await page.waitForURL(u=>u.searchParams.get('page')==='2');
  await verifyPage();
  const batches=calls.filter(x=>x.path==='/api/articles');
  assert.equal(batches.length,1);
  assert.equal(batches[0].search,'');
  assert.equal(batches[0].method,'GET');
  assert.equal(batches[0].referrer,undefined);
  assert.deepEqual(calls.filter(x=>x.path==='/api/visit').map(x=>x.data.path),['/blog']);
  assert.ok(!calls.some(x=>x.path==='/api/like'));
  const path=await rows.first().getAttribute('href');
  await rows.first().press('Enter');
  await page.waitForURL(path);
  await page.waitForSelector('#__blog-post-container');
});

test('library orders the entire filtered list by views or likes using one snapshot', async t => {
  const {page, calls} = await setup(t, {width:320});
  await page.goto('/blog');
  const main = page.locator('main');
  const menu = main.getByLabel('排序方式');
  const rows = main.locator('article > a');
  const paths = () => rows.evaluateAll(links => links.map(a => a.getAttribute('href')));
  const expected = (key, year = '') => catalog.filter(p => p.date.startsWith(year))
    .sort((a,b) => metrics[b.href][key] - metrics[a.href][key]).map(p => p.href);
  await rows.first().getByText(/次阅读/).waitFor();
  await menu.selectOption({label:'阅读最多'});
  await page.waitForURL(u => u.searchParams.get('sort') === 'views');
  assert.deepEqual(await paths(), expected('views').slice(0,10));
  await link(main, '下一页').click();
  await page.waitForURL(u => u.searchParams.get('page') === '2');
  assert.deepEqual(await paths(), expected('views').slice(10,20));
  await menu.selectOption({label:'点赞最多'});
  await page.waitForURL(u => u.searchParams.get('sort') === 'likes' && !u.searchParams.has('page'));
  assert.deepEqual(await paths(), expected('likes').slice(0,10));
  await main.getByLabel('按年份筛选').selectOption('2018');
  assert.deepEqual(await paths(), expected('likes','2018').slice(0,10));
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  assert.equal(calls.filter(x => x.path === '/api/articles').length, 1);
  assert.deepEqual(calls.filter(x => x.path === '/api/visit').map(x => x.data.path), ['/blog']);
  assert.ok(!calls.some(x => x.path === '/api/like'));
  await page.reload();
  await rows.first().getByText(/次阅读/).waitFor();
  assert.equal(await menu.inputValue(), 'likes');
  assert.deepEqual(await paths(), expected('likes','2018').slice(0,10));
  await button(main,'清除筛选').click();
  assert.equal(await menu.inputValue(), '');
});

test('a direct stats sort can retry a failed snapshot and keeps unknown counts after zero', async t => {
  const {page} = await setup(t);
  const main = page.locator('main');
  const rows = main.locator('article > a');
  const items = {
    [catalog[0].href]: {views:9, likes:-1},
    [catalog[1].href]: {views:0, likes:0},
    [catalog[2].href]: {views:2, likes:1},
  };
  let failed = true;
  await page.route('**/api/articles', route => route.fulfill({
    headers:{'Access-Control-Allow-Origin':preview}, status:failed ? 503 : 200, json:{items},
  }));
  await page.goto('/blog?sort=views');
  await main.getByText(/统计暂不可用/).waitFor();
  assert.equal(await rows.first().getAttribute('href'), catalog[0].href);
  failed = false;
  await button(main, '重试').click();
  await rows.first().getByText('2 次阅读').waitFor();
  assert.equal(await rows.nth(1).getAttribute('href'), catalog[1].href);
  assert.equal(await rows.nth(2).getAttribute('href'), catalog[0].href);
  assert.equal(await main.getByLabel('排序方式').inputValue(), 'views');
  assert.equal(await main.getByText(/统计暂不可用/).count(), 0);
});

test('search and tag detail use the same counts without sending query strings',async t=>{
  const {page,calls}=await setup(t);
  for(const path of ['/search?q=Redis','/blog/tags/redis']) {
    await page.goto(path);
    const first=page.locator('main article > a').first();
    await first.getByText(/次阅读/).waitFor();
    assert.equal(await page.locator('main option[value=views], main option[value=likes]').count(),0);
    const href=await first.getAttribute('href');
    assert.ok((await first.innerText()).includes(metrics[href].likes+' 赞'));
  }
  const batches=calls.filter(x=>x.path==='/api/articles');
  assert.equal(batches.length,2);
  assert.ok(batches.every(x=>!x.search&&!x.referrer&&x.method==='GET'));
});

test('missing and failed metrics keep articles readable without placeholder zeros',async t=>{
  const {page}=await setup(t);
  const first=page.locator('main article > a').first();
  for(const response of [{json:{items:{}}},{status:503,json:{error:'暂不可用'}}]) {
    await page.route('**/api/articles',route=>route.fulfill({
      headers:{'Access-Control-Allow-Origin':preview}, ...response,
    }));
    await Promise.all([page.waitForResponse(r=>r.url().endsWith('/api/articles')),page.goto('/blog')]);
    await first.locator('h2').waitFor();
    assert.doesNotMatch(await first.innerText(),/次阅读|\d+ 赞/);
  }
  await first.click();
  await page.waitForSelector('#__blog-post-container');
});

test('outside preview even stale opt-in cannot start the service or show its controls', async t => {
  const outside = 'http://127.0.0.1:4555';
  const page = await browser.newPage({baseURL:outside});
  t.after(()=>closePreview(page));
  const external=[];
  await page.route('**/*', route=>{
    const url = new URL(route.request().url());
    if (url.origin===outside) return staticFile(route);
    if (url.port==='4397') external.push(url.pathname);
    return route.abort();
  });
  await page.addInitScript(()=>localStorage.setItem('blog:count','1'));
  await page.goto(article);
  await page.waitForSelector('html[data-has-hydrated=true]',{timeout:3500});
  assert.equal(await button(page,'点赞').count(),0);
  assert.equal(await page.getByText('统计说明').count(),0);
  assert.equal(await page.locator('a[href="/guestbook"]').count(),0);
  await page.goto('/blog');
  await page.waitForSelector('html[data-has-hydrated=true]',{timeout:3500});
  assert.equal(await page.locator('main article').getByText(/次阅读/).count(),0);
  assert.equal(await page.locator('main option[value=views], main option[value=likes]').count(),0);
  await page.goto('/guestbook');
  await page.getByText(/留言暂未开放/).waitFor({timeout:3500});
  assert.equal(await page.locator('main form').count(),0);
  assert.deepEqual(external,[]);
});

test('clearing a keyword keeps one latest option alongside both count sorts', async t => {
  const {page} = await setup(t);
  await page.goto('/blog?q=Redis&sort=newest');
  const main = page.locator('main');
  const menu = main.getByLabel('排序方式');
  await main.getByRole('searchbox').fill('');
  await page.waitForURL(u => !u.searchParams.has('q'));
  assert.deepEqual(await menu.locator('option').allTextContents(), ['最新发布','最早发布','阅读最多','点赞最多']);
  await menu.selectOption('views');
  await page.waitForURL(u => u.searchParams.get('sort') === 'views');
});
