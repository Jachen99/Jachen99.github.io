// Use the same static output for HOME_URL and the route inventory.
const {test} = require('node:test');
const assert = require('node:assert/strict');
const {readdir, readFile} = require('node:fs/promises');
const {join, sep} = require('node:path');
const {chromium} = require('playwright-core');

const baseURL = process.env.HOME_URL || 'http://127.0.0.1:3000';
const docs = join(__dirname, '..', '..', 'node_modules', '.cache', 'local-docs', 'docs');

test('static docs have intact Unicode heading IDs and links with JavaScript disabled', async t => {
  const files = (await readdir(docs, {recursive: true})).filter(name => name.endsWith('.html')).sort();
  assert.ok(files.some(name => name !== 'index.html'), 'expected built documentation pages');
  const browser = await chromium.launch(process.env.CHROME_PATH
    ? {executablePath: process.env.CHROME_PATH} : {channel: 'chrome'});
  t.after(() => browser.close());
  const page = await browser.newPage({baseURL, javaScriptEnabled: false, reducedMotion: 'reduce'});
  page.setDefaultTimeout(4500);
  await page.route('**/*', route => new URL(route.request().url()).origin === new URL(baseURL).origin
    ? route.continue() : route.abort());

  const totals = {pages: files.length, headings: 0, toc: 0, hashLinks: 0, direct: 0};
  for (const [index, file] of files.entries()) {
    const label = 'docs page ' + (index + 1);
    assert.equal((await readFile(join(docs, file))).includes(0), false, label + ' contains NUL');
    const path = '/docs/' + file.split(sep).map(encodeURIComponent).join('/').replace(/(^|\/)index\.html$/, '$1').replace(/\.html$/, '');
    const alternate = path.endsWith('/') ? path.slice(0, -1) : path + '/';
    assert.equal((await page.request.get(alternate)).status(), 200, label + ' alternate URL');
    const response = await page.goto(path);
    assert.equal(response.status(), 200, label);
    const result = await page.evaluate(() => {
      const selector = 'main :is(h1,h2,h3,h4,h5,h6)[id]';
      const headings = Array.from(document.querySelectorAll(selector));
      const ids = new Set(headings.map(el => el.id));
      const toc = Array.from(document.querySelectorAll('.table-of-contents a[href]'));
      const links = Array.from(document.querySelectorAll('main a.hash-link[href]'));
      const target = link => document.getElementById(decodeURIComponent(link.hash.slice(1)));
      return {
        headings: headings.length, toc: toc.length, hashLinks: links.length,
        unique: ids.size === headings.length,
        validToc: toc.every(a => target(a)?.matches(selector)),
        validLinks: links.every(a => target(a) === a.closest(selector) && !!target(a)),
        sample: headings.find(h => /[\u3400-\u9fff]/.test(h.id))?.id || headings[0]?.id,
      };
    });
    assert.ok(result.unique && result.validToc && result.validLinks, label + ' has invalid anchors');
    totals.headings += result.headings;
    totals.toc += result.toc;
    totals.hashLinks += result.hashLinks;
    if (!result.sample) continue; // Index and category pages can have no article sections.
    await page.goto('about:blank');
    await page.goto(path + '#' + encodeURIComponent(result.sample));
    const active = page.locator('main :target');
    assert.equal(await active.count(), 1, label + ' did not resolve the fragment');
    assert.ok(await active.evaluate(el => {
      const rect = el.getBoundingClientRect();
      return rect.top < innerHeight && rect.bottom > 0;
    }), label + ' did not scroll to the heading');
    totals.direct++;
  }
  assert.ok(totals.toc && totals.hashLinks && totals.direct, 'missing article navigation');
  t.diagnostic(JSON.stringify(totals));
});
