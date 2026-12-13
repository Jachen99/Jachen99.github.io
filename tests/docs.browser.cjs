const {test} = require('node:test');
const assert = require('node:assert/strict');
const {chromium} = require('playwright-core');

test('the public site exposes no local documents through menus, search or old URLs', async t => {
  const baseURL = process.env.HOME_URL || 'http://127.0.0.1:3000';
  const browser = await chromium.launch(process.env.CHROME_PATH
    ? {executablePath: process.env.CHROME_PATH} : {channel: 'chrome'});
  t.after(() => browser.close());
  const page = await browser.newPage({baseURL, viewport: {width: 390, height: 844}, reducedMotion: 'reduce'});
  await page.route('**/*', route => new URL(route.request().url()).origin === new URL(baseURL).origin
    ? route.continue() : route.abort());
  await page.goto('/blog');
  await page.waitForSelector('html[data-has-hydrated="true"]');
  const docs = page.locator('a[href="/docs"], a[href^="/docs/"]');
  await page.locator('.navbar__toggle').click();
  assert.equal(await docs.count(), 0);
  await page.keyboard.press('Escape');
  await page.getByRole('link', {name: '站内搜索'}).click();
  await page.getByRole('dialog').getByRole('searchbox').fill('文档库');
  assert.equal(await docs.count(), 0);
  for (const url of ['/docs', '/docs/', '/docs/open-source-project☕/system-design']) {
    assert.equal((await page.request.get(url)).status(), 404);
  }
});
