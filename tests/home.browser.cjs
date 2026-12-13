// Run against the built site with playwright-core and a local Chrome installation.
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

async function home(t, width, path = '/') {
  const page = await browser.newPage({
    baseURL, viewport: {width, height: 844}, hasTouch: width < 768,
    reducedMotion: 'reduce',
  });
  t.after(() => page.close());
  page.setDefaultTimeout(4000);
  await page.route('**/*', route => new URL(route.request().url()).origin === new URL(baseURL).origin
    ? route.continue() : route.abort());
  await page.goto(path);
  await page.waitForSelector('html[data-has-hydrated="true"]');
  return page;
}

async function checkSection(page, id) {
  await page.waitForURL('/#' + id);
  await page.waitForFunction(key => {
    const top = document.getElementById(key).getBoundingClientRect().top;
    const header = document.querySelector('.navbar').getBoundingClientRect().bottom;
    return top >= header - 1 && top < innerHeight / 2;
  }, id);
  await page.waitForFunction(key =>
    document.querySelector('.navbar__inner a[aria-current="location"]')?.hash === '#' + key, id);
  const current = page.locator('.navbar__inner a[aria-current="location"]');
  assert.deepEqual(await current.evaluateAll(links => links.map(a => a.hash)), ['#' + id]);
}

test('phone drawer and backdrop cover the viewport, then close on selection', async t => {
  const page = await home(t, 390);
  const toggle = page.locator('.navbar__toggle');
  await toggle.tap();
  for (const selector of ['.navbar-sidebar', '.navbar-sidebar__backdrop']) {
    const box = await page.locator(selector).boundingBox();
    assert.equal(box.height, page.viewportSize().height, selector);
  }
  await page.locator('.navbar-sidebar a[href="/#skills"]').tap();
  await page.waitForSelector('.navbar-sidebar--show', {state: 'detached'});
  await checkSection(page, 'skills');
  await toggle.tap();
  assert.equal(await page.locator('.navbar-sidebar a[aria-current="location"]').getAttribute('href'), '/#skills');
  await page.touchscreen.tap(380, 700);
  await page.waitForSelector('.navbar-sidebar--show', {state: 'detached'});
});

test('desktop navigation follows anchor clicks, manual scrolling and repeat clicks', async t => {
  const page = await home(t, 1360);
  for (const id of ['skills', 'human', 'notes', 'about']) {
    await page.locator('.navbar__inner a[href="/#' + id + '"]').click();
    await checkSection(page, id);
  }
  await page.locator('#human').evaluate(section => section.scrollIntoView());
  await page.waitForSelector('.navbar__inner a[href="/#human"][aria-current="location"]');
  await page.locator('.navbar__inner a[href="/#about"]').click();
  await checkSection(page, 'about');
});

test('代码之外 links in the navbar, footer, search and phone drawer share the existing section', async t => {
  const page = await home(t, 1360);
  async function sectionLink(container) {
    const link = container.getByRole('link', {name: '代码之外', exact: true});
    assert.equal(await link.getAttribute('href'), '/#human');
    return link;
  }

  await sectionLink(page.locator('.navbar__inner'));
  const footer = await sectionLink(page.locator('footer.footer'));
  await footer.click();
  await checkSection(page, 'human');
  assert.equal(await page.locator('#human h2').innerText(), '代码之外的生活');

  await page.locator('.navbar__inner a[href="/#about"]').click();
  await page.keyboard.press('Control+k');
  const dialog = page.getByRole('dialog', {name: '站内搜索'});
  await dialog.getByRole('searchbox').fill('代码之外');
  const shortcut = await sectionLink(dialog);
  await shortcut.click();
  await checkSection(page, 'human');

  const phone = await home(t, 390);
  await phone.locator('.navbar__toggle').tap();
  const drawerLink = await sectionLink(phone.locator('.navbar-sidebar'));
  await drawerLink.tap();
  await checkSection(phone, 'human');
});

test('portrait, arrow keys and five touch targets share one selection', async t => {
  const page = await home(t, 320);
  const portrait = page.locator('#about button:has(img)');
  assert.equal(await portrait.count(), 1);
  const traits = page.locator('#about button[aria-pressed]');
  assert.equal(await traits.count(), 5);
  const selected = page.locator('#about button[aria-pressed="true"]');
  const status = page.locator('#about [aria-live="polite"]');
  const names = ['大脑', '眼睛', '心脏', '双手', '双脚'];
  async function check(name) {
    assert.match(await selected.getAttribute('aria-label'), new RegExp(name));
    assert.match(await status.innerText(), new RegExp(name));
  }
  await portrait.tap();
  await check('眼睛');
  await portrait.press('ArrowLeft');
  await check('大脑');
  await portrait.press('ArrowLeft');
  await check('双脚');
  await portrait.press('Enter');
  await check('大脑');
  for (const [index, name] of names.entries()) {
    await traits.nth(index).tap();
    await check(name);
  }
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
});

test('six capability cards retain their details without links or click actions', async t => {
  const page = await home(t, 1280, '/#skills');
  const originalUrl = page.url();
  const skills = page.locator('#skills');
  assert.equal(await skills.locator('a, button, [role="link"], [role="button"], [tabindex="0"]').count(), 0);
  assert.doesNotMatch(await skills.innerText(), /阅读实践/);
  const cards = skills.locator('article');
  assert.equal(await cards.count(), 6);
  for (const card of await cards.all()) {
    assert.equal(await card.locator('svg').count(), 1);
    assert.ok((await card.locator('h3').innerText()).trim());
    assert.ok((await card.locator('p').innerText()).trim());
    assert.ok(await card.locator('p + div span').count());
    await card.click();
    assert.equal(page.url(), originalUrl);
    assert.notEqual(await card.evaluate(el => getComputedStyle(el).cursor), 'pointer');
  }
  await page.locator('#notes a:has(h3)').first().click();
  await page.waitForSelector('article h1');
  await page.locator('.navbar__inner a[href="/#skills"]').click();
  await checkSection(page, 'skills');
});

test('tapping the avatar reveals the updated description on short screens', async t => {
  const page = await home(t, 320);
  await page.setViewportSize({width: 320, height: 640});
  await page.locator('#about button:has(img)').tap();
  const caption = await page.locator('#about [aria-live="polite"]').boundingBox();
  assert.ok(caption.y + caption.height <= 640, 'updated trait is below the viewport');
});

test('article links still work without JavaScript', async t => {
  const page = await browser.newPage({baseURL, javaScriptEnabled: false});
  t.after(() => page.close());
  await page.goto('/');
  assert.equal(await page.locator('#skills a').count(), 0);
  const notes = page.locator('#notes a:has(h3)');
  assert.equal(await notes.count(), 4);
  await notes.last().click();
  await page.waitForSelector('article h1', {timeout: 4000});
});

test('keyboard can enter and dismiss the mobile menu with Escape', async t => {
  const page = await home(t, 390);
  const toggle = page.locator('.navbar__toggle');
  await toggle.press('Enter');
  await page.waitForSelector('.navbar-sidebar--show');
  assert.ok(await page.locator('.navbar-sidebar :focus').count(), 'focus enters the drawer');
  await page.keyboard.press('Escape');
  await page.waitForSelector('.navbar-sidebar--show', {state: 'detached'});
  assert.equal(await page.locator('.navbar__toggle:focus').count(), 1);
});

test('keyboard navigation skips the static capability cards and reaches selected notes', async t => {
  const page = await home(t, 1360);
  await page.locator('.navbar__inner a[href="/#skills"]').press('Enter');
  await checkSection(page, 'skills');
  await page.keyboard.press('Tab');
  assert.equal(await page.locator('#notes a:focus').count(), 1);
});
