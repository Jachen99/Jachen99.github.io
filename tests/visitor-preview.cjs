// Keep the real production gate intact when the static test server uses another port.
const baseURL = process.env.HOME_URL || 'http://127.0.0.1:3000';
const preview = 'http://127.0.0.1:4396';
async function staticFile(route) {
  const {pathname,search} = new URL(route.request().url());
  if (new URL(route.request().url()).origin === baseURL) return route.continue();
  const response = await route.fetch({url:new URL(pathname + search, baseURL).href});
  return route.fulfill({response});
}
module.exports = {preview, staticFile};
