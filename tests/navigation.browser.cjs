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

async function open(t, width, path = '/', javaScriptEnabled = true) {
  const page = await browser.newPage({
    javaScriptEnabled, baseURL, viewport: {width, height: 844}, hasTouch: width < 768,
    reducedMotion: 'reduce',
  });
  t.after(() => page.close());
  page.setDefaultTimeout(4000);
  await page.route('**/*', route => new URL(route.request().url()).origin === new URL(baseURL).origin
    ? route.continue() : route.abort());
  await page.goto(path);
  if (javaScriptEnabled) await page.waitForSelector('html[data-has-hydrated="true"]');
  return page;
}
const header = '.navbar__inner';
const footer = 'footer.footer';
const link = (page, parent, name) => page.locator(parent).getByRole('link', {name, exact: true});

test('desktop blog navigation stays active on nested pages and follows homepage sections', async t => {
  const page = await open(t, 1024, '/blog/archive');
  const blog = link(page, header, '博客库');
  await page.locator(header + ' a.nav-blog[aria-current=page]').waitFor();
  await link(page, header, '精选随笔').click();
  await page.waitForURL(/\/#notes$/);
  await page.waitForSelector(header + ' a[href="/#notes"][aria-current="location"]');
  assert.equal(await blog.getAttribute('aria-current'), null);
  await blog.press('Enter');
  await page.waitForURL(/\/blog\/?$/);
  await page.locator(header + ' a.nav-blog[aria-current=page]').waitFor();
  assert.equal(await page.locator(header + ' a[aria-current]').count(), 1);
});

test('phone masthead and drawer both give direct access to the blog', async t => {
  const page = await open(t, 320);
  const blog = link(page, header, '博客库');
  assert.ok(await blog.isVisible());
  await blog.tap();
  await page.waitForURL(/\/blog\/?$/);
  await page.locator('.navbar__toggle').tap();
  const drawer = link(page, '.navbar-sidebar', '博客库');
  await drawer.waitFor();
  assert.equal(await drawer.getAttribute('aria-current'), 'page');
  await page.keyboard.press('Escape');
  assert.ok(await page.locator('.navbar__toggle:focus').count());
  await page.locator(header + ' a.nav-blog[aria-current=page]').waitFor();
});

test('footer offers stable static links and a keyboard return to the top', async t => {
  const page = await open(t, 1360, '/blog');
  const paths = await page.locator(footer + ' a[href]').evaluateAll(links =>
    links.map(link => link.getAttribute('href').replace(/\/$/, '')));
  for (const path of ['/#about', '/#skills', '/#human', '/#notes', '/blog', '/blog/tags',
    '/blog/archive', '/search', 'https://github.com/Jachen99']) {
    assert.ok(paths.includes(path), path);
  }
  await link(page, footer, '文章归档').click();
  await page.waitForURL(/\/blog\/archive\/?$/);
  const top = link(page, footer, '回到顶部');
  await top.focus();
  assert.ok(await page.evaluate(() => window.scrollY > 0));
  await top.press('Enter');
  await page.waitForFunction(() => window.scrollY === 0 && document.activeElement.closest('.navbar__inner'));
  assert.equal(new URL(page.url()).pathname.replace(/\/$/, ''), '/blog/archive');
});

test('mobile navigation and footer links work without scripts', async t => {
  const page = await open(t, 320, '/', false);
  await link(page, header, '博客库').tap();
  await page.waitForURL(/\/blog\/?$/);
  await link(page, footer, '文章标签').tap();
  await page.waitForURL(/\/blog\/tags\/?$/);
  await link(page, footer, '能力矩阵').tap();
  await page.waitForURL(/\/#skills$/);
});

test('header controls and footer links fit both sides of the mobile breakpoint', async t => {
  const page = await open(t, 1360, '/blog');
  for (const width of [320, 375, 768, 996, 997, 1061, 1120, 1360]) {
    await page.setViewportSize({width, height: 800});
    const fit = await page.evaluate(() => {
      const items = Array.from(document.querySelectorAll('.navbar__inner a, .navbar__inner button'))
        .filter(el => el.offsetWidth > 0).map(el => el.getBoundingClientRect()).sort((a,b) => a.x - b.x);
      const bar = document.querySelector('.navbar').getBoundingClientRect();
      return document.documentElement.scrollWidth <= innerWidth && items.every((r,i) =>
        r.x >= 0 && r.right <= innerWidth && r.y >= 0 && r.bottom <= bar.bottom + 1 &&
        (!i || r.x + 1 >= items[i-1].right));
    });
    assert.ok(fit, 'viewport ' + width);
    assert.ok(await link(page, header, '博客库').isVisible());
  }
});

test('the mobile drawer keeps keyboard focus in the visible menu until dismissed', async t => {
  const page = await open(t, 320, '/blog');
  const toggle = page.locator('.navbar__toggle');
  await toggle.click();
  await page.locator('.navbar-sidebar__close:focus').waitFor();
  for (const key of ['Tab', 'Shift+Tab']) {
    for (let i = 0; i < 11; i++) {
      await page.keyboard.press(key);
      assert.ok(await page.evaluate(() => {
        const active = document.activeElement;
        const {x, right} = active.getBoundingClientRect();
        return active.closest('.navbar-sidebar') && x >= 0 && right <= innerWidth;
      }), key + ' step ' + i);
    }
  }
  await page.locator('.navbar-sidebar__close').click();
  await page.locator('.navbar__toggle:focus').waitFor();
});
