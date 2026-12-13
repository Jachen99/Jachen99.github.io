const {test} = require('node:test');
const assert = require('node:assert/strict');
const {readdir, readFile} = require('node:fs/promises');
const {join} = require('node:path');

test('static output, sitemap and scripts exclude the local library', async t => {
  const root = join(__dirname, '..', 'build');
  const files = await readdir(root, {recursive: true});
  assert.ok(files.includes('sitemap.xml'));
  assert.ok(!files.some(file => /^docs(?:[\\/]|$)/.test(file)));
  let count = 0;
  for (const file of files.filter(name => /\.(?:html|js|xml|json)$/.test(name))) {
    const content = await readFile(join(root, file), 'utf8');
    const hasDocs = /文档库|["']\/docs(?:\/|["'])|<loc>[^<]*\.space\/docs(?:\/|<)/.test(content);
    assert.ok(!hasDocs, 'local docs in public output ' + file);
    count++;
  }
  t.diagnostic('Checked ' + count + ' public assets');
});
