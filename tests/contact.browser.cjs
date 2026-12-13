const {after, before, test} = require('node:test');
const assert = require('node:assert/strict');
const {chromium} = require('playwright-core');

const baseURL = process.env.HOME_URL || 'http://127.0.0.1:3000';
let browser;

before(async () => {
  browser = await chromium.launch(process.env.CHROME_PATH
    ? {executablePath: process.env.CHROME_PATH}
    : {channel: 'chrome'});
});
after(() => browser?.close());

const {identity} = require('../src/data/profile.json');

for (const [mode, width, scripts] of [
  ['desktop', 1280, true],
  ['mobile', 320, true],
  ['without JavaScript', 390, false],
]) {
  test('public email is visible as plain text on ' + mode, async t => {
    const page = await browser.newPage({
      baseURL, javaScriptEnabled: scripts, hasTouch: width < 768,
      viewport: {width, height: 800},
    });
    t.after(() => page.close());
    await page.route('**/*', route => new URL(route.request().url()).origin === new URL(baseURL).origin
      ? route.continue() : route.abort());
    await page.goto('/');
    if (scripts) await page.waitForSelector('html[data-has-hydrated="true"]');
    assert.equal(await page.locator('a[href^="mailto:" i]').count(), 0);
    const address = page.locator('#about address');
    assert.ok(await address.isVisible());
    assert.ok((await address.innerText()).trim() === identity.email);
    assert.equal(await address.locator('a, button, input').count(), 0);
    assert.ok(await address.evaluate(el => el.scrollWidth <= el.clientWidth &&
      el.getBoundingClientRect().right <= innerWidth && !el.closest('a, button')));
    const url = page.url();
    if (width < 768) await address.tap();
    else await address.click();
    assert.equal(page.url(), url);
    assert.equal(await page.locator('dialog[open]').count(), 0);
  });
}
