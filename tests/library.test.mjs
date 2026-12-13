import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp, mkdir, readFile, writeFile, rm} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import blogCatalog, {buildCatalog} from '../plugins/blog-catalog.mjs';
import {findArticles} from '../src/components/Library/search.mjs';

function story(slug, title, content, extra = {}) {
  return {
    metadata: {permalink: '/blog/' + slug, title, date: new Date('2020-04-02'),
      tags: [{label: 'Java'}], frontMatter: {}, ...extra},
    content,
  };
}

test('catalog indexes visible article prose and excludes hidden posts, empty pages and MDX internals', async () => {
  const posts = [
    story('java-test', '演示', '## 小节\n\n渲染的 **正文** 和 `inline`\n\n<!-- secret -->\n\n<Component token="hidden" />\n\n```sh\necho ignored\n```'),
    story('empty', '无正文', '<!-- nothing -->'),
    story('draft', '草稿', 'hidden', {frontMatter: {draft: true}}),
    story('unlisted', '不列出', 'hidden', {unlisted: true}),
    story('noindex', '禁止收录', 'hidden', {frontMatter: {noindex: true}}),
  ];
  const {catalog, bodies} = await buildCatalog(posts);
  assert.deepEqual(catalog.map(item => item.title), ['演示']);
  assert.equal(catalog[0].category, 'Java 与 Spring');
  assert.match(bodies['/blog/java-test'], /小节.*正文.*inline/);
  assert.doesNotMatch(JSON.stringify({catalog, bodies}), /secret|hidden|ignored|nothing/);
});

test('search combines terms across title, text and tags and ranks title above body', () => {
  const articles = [
    {href: '/a', title: '缓存', tags: ['Redis'], category: '中间件', date: '2024-05-01'},
    {href: '/b', title: 'Redis 断连', tags: [], category: '中间件', date: '2022-05-01'},
  ];
  const text = {'/a': '断连后重试', '/b': '消费者'};
  const ranked = findArticles(articles, text, {q: '  reDIS  断连 '});
  assert.deepEqual(ranked.map(item => item.href), ['/b', '/a']);
  assert.match(ranked[1].excerpt, /断连/);
  assert.deepEqual(findArticles(articles, text, {q:'redis', year:'2024', category:'中间件'}).map(item => item.href), ['/a']);
  assert.equal(findArticles(articles, text, {q:'断连', category:'数据库'}).length, 0);
  assert.deepEqual(findArticles(articles, text, {sort:'oldest'}).map(item => item.href), ['/b', '/a']);
});

test('search output skips connection details and inline credential examples', () => {
  const post = story('service', '连接说明',
    '正文保留。\n\n密码：sample-value\n\n服务示例 http://localhost:5000\n\n结尾保留。');
  const {catalog, bodies} = buildCatalog([post]);
  assert.match(bodies['/blog/service'], /正文保留.*结尾保留/);
  assert.doesNotMatch(JSON.stringify({catalog, bodies}), /sample-value|localhost/);
});

test('topic groups preserve uncommon paths, use distinct names, and include new tags automatically', async () => {
  const {groupTags} = await import('../src/components/Library/tagTopics.mjs');
  const tags = ['secure', '安全', 'sentinel/spring-security', 'new-topic'].map((slug, i) => ({
    permalink: '/blog/tags/' + slug, count: i + 1, label: ['安全', '安全', 'Spring Security', '新主题'][i],
  }));
  const groups = groupTags(tags);
  assert.equal(groups.at(-1).name, '其他');
  const entries = groups.flatMap(group => group.items);
  assert.equal(new Set(entries.map(item => item.label)).size, 4);
  assert.deepEqual(entries.map(item => item.permalink).sort(), tags.map(item => item.permalink).sort());
  assert.equal(groupTags(tags, ' 安全 ').flatMap(group => group.items).length, 2);
  assert.equal(groupTags(tags, 'spring security')[0].items[0].permalink, tags[2].permalink);
  assert.deepEqual(groupTags(tags, 'missing'), []);
});

test('static blog output removes React stream padding from Unicode anchors without touching other formats', async t => {
  const outDir = await mkdtemp(join(tmpdir(), 'blog-output-'));
  t.after(() => rm(outDir, {force: true, recursive: true}));
  const folder = join(outDir, 'blog', 'demo');
  await mkdir(folder, {recursive: true});
  const page = join(folder, 'index.html');
  const binary = join(folder, 'example.bin');
  const html = '<a href="#中\0文">中文</a><h2 id="中\0\0文">中文</h2>';
  await writeFile(page, html);
  await writeFile(binary, Buffer.from([1, 0, 2]));
  await blogCatalog().postBuild({outDir});
  assert.equal(await readFile(page, 'utf8'), '<a href="#中文">中文</a><h2 id="中文">中文</h2>');
  assert.deepEqual(await readFile(binary), Buffer.from([1, 0, 2]));
});

test('post-build repairs nested docs and the docs landing page without rewriting unrelated files', async t => {
  const outDir = await mkdtemp(join(tmpdir(), 'docs-output-'));
  t.after(() => rm(outDir, {force: true, recursive: true}));
  await mkdir(join(outDir, 'blog'));
  await mkdir(join(outDir, 'docs', 'guide', 'intro'), {recursive: true});
  const damaged = '<a href="#章\0节">章节</a><h2 id="章\0\0节">章节</h2>';
  const pages = ['docs/index.html', 'docs/guide/intro/index.html'];
  const untouched = ['index.html', 'docs/example.txt'];
  for (const path of [...pages, ...untouched]) await writeFile(join(outDir, path), damaged);

  await blogCatalog().postBuild({outDir});
  for (const path of pages) {
    assert.equal(await readFile(join(outDir, path), 'utf8'), '<a href="#章节">章节</a><h2 id="章节">章节</h2>');
  }
  for (const path of untouched) assert.equal(await readFile(join(outDir, path), 'utf8'), damaged);
});

test('views and likes rank matched articles before paging, with newest ties and missing counts last', () => {
  const articles = ['d', 'c', 'b', 'a', 'e', 'f'].map((href, i) => ({
    href, title: href === 'a' ? '缓存' : '笔记', tags: ['缓存'],
    category: i === 5 ? '工具' : '中间件', date: '2024-05-0' + [4, 3, 2, 2, 5, 6][i],
  }));
  const counts = new Map([
    ['a', {views: 15, likes: 0}], ['b', {views: 15, likes: 1}],
    ['c', {views: 15, likes: 1}], ['d', {views: 0, likes: 8}],
    ['f', {views: 90, likes: 9}],
  ]);
  const paths = (sort, data = counts) => findArticles(articles, null, {
    q: '缓存', category: '中间件', year: '2024', sort, counts: data,
  }).map(item => item.href);
  assert.deepEqual(paths('views'), ['c', 'a', 'b', 'd', 'e']);
  assert.deepEqual(paths('likes'), ['d', 'c', 'b', 'a', 'e']);
  assert.deepEqual(paths('views', null), ['e', 'd', 'c', 'a', 'b']);
  assert.equal(paths('')[0], 'a');
  assert.equal(paths('oldest')[0], 'a');
});

test('public build keeps old article and author URLs usable without replacing existing pages', async t => {
  const outDir = await mkdtemp(join(tmpdir(), 'blog-alias-'));
  t.after(() => rm(outDir, {recursive: true, force: true}));
  async function page(path) {
    const dir = join(outDir, 'blog', path);
    await mkdir(dir, {recursive: true});
    await writeFile(join(dir, 'index.html'), 'real page');
  }
  await page('authors/jiguanchen/authors/2');
  await page('authors/jiguanchen/authors/3');
  await page('authors/jiguanchen/page/3');
  await page('middleware-nacos-service-governance');
  const read = path => readFile(join(outDir, 'blog', path, 'index.html'), 'utf8');
  await blogCatalog().postBuild({outDir});
  assert.match(await read('authors/jiguanchen/page/2'), /url=\/blog\/authors\/jiguanchen\/authors\/2\//);
  assert.equal(await read('authors/jiguanchen/page/3'), 'real page');
  assert.match(await read('product-nacos'), /href="\/blog\/middleware-nacos-service-governance\/"/);
  await assert.rejects(read('authors/jiguanchen/page/4'), {code:'ENOENT'});
});
