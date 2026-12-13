import {mkdir, readdir, readFile, writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {unified} from 'unified';
import remarkParse from 'remark-parse';
import remarkMdx from 'remark-mdx';
import remarkGfm from 'remark-gfm';

// Keep older untagged posts discoverable. New articles may set category in front matter.
const subjects = [
  [/^(es-|bookmark-)/, '搜索与 AI'],
  [/^(java-|spring-mvc-|product-(abstract|polymorphism|tree)|productivity-exercise-[12]$)/, 'Java 与 Spring'],
  [/^(redis-|database-redis-|talk-about-redis-|middleware-)/, '中间件与服务治理'],
  [/^(database-|mysql-|product-easyexcel|advanced-data-|productivity-exercise-3$)/, '数据库与数据处理'],
  [/^(security-|http-|spring-security-|springboot-jasypt-)/, '网络与安全'],
  [/^(linux-|os-|nginx-)/, '操作系统与运维'],
  [/^(tools-|simple-seo-|product-docs-)/, '工程工具与博客'],
];

const skipExample = /(?:密码|口令|密钥|password|api[_-]?key)\s*[:：=]|localhost|127\.0\.0\.1|\/Users\/|(?:10|192\.168|172\.(?:1[6-9]|2[0-9]|3[01]))\.\d+\.\d+\./i;
const parser = unified().use(remarkParse).use(remarkMdx).use(remarkGfm);

function prose(node) {
  if (node.type === 'text' || node.type === 'inlineCode') return node.value;
  if (!node.children || ['script', 'style'].includes(node.name)) return '';
  const text = node.children.map(prose).join(node.type === 'paragraph' ? '' : ' ');
  if (['paragraph', 'heading', 'tableCell'].includes(node.type) && skipExample.test(text)) return '';
  return text;
}

export function buildCatalog(posts) {
  const catalog = [];
  const bodies = {};
  for (const {metadata, content} of posts) {
    const {frontMatter, permalink, title, tags, date, readingTime, unlisted} = metadata;
    if (unlisted || frontMatter.unlisted || frontMatter.draft || frontMatter.noindex) continue;
    // Ignore HTML comments (including truncate markers), MDX code and JSX attributes.
    const tree = parser.parse(content.replace(/<!--[\s\S]*?-->/g, ''));
    const body = prose(tree).replace(/\s+/g, ' ').trim();
    if (!body) continue;
    const slug = permalink.split('/').filter(Boolean).pop();
    const category = frontMatter.category || subjects.find(([pattern]) => pattern.test(slug))?.[1] || '其他';
    const summary = body.startsWith(title) ? body.slice(title.length).trim() : body;
    catalog.push({
      href: permalink, title, category, tags: tags.map(tag => tag.label),
      date: date.toISOString().slice(0, 10),
      minutes: Math.max(1, Math.ceil(readingTime || 1)),
      excerpt: summary.slice(0, 110),
    });
    bodies[permalink] = body;
  }
  return {catalog, bodies};
}

// Pages has no server-side redirects. Keep links from the old sitemap and
// the Ribbon article working even with JavaScript disabled. Only create an
// alias when the target exists and the original route is no longer generated.
async function preserveBlogLink(root, name) {
  const author = name.match(/^authors\/([a-z0-9_-]+)\/authors\/(\d+)\/index\.html$/);
  let alias;
  if (author) alias = `authors/${author[1]}/page/${author[2]}`;
  else if (name === 'middleware-nacos-service-governance/index.html') alias = 'product-nacos';
  else return;
  const target = '/blog/' + name.slice(0, -'index.html'.length);
  const dir = join(root, alias);
  await mkdir(dir, {recursive: true});
  const html = `<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="robots" content="noindex">
<title>页面已迁移</title><meta http-equiv="refresh" content="0; url=${target}">
<a href="${target}">前往新地址</a></html>`;
  try {
    await writeFile(join(dir, 'index.html'), html, {flag: 'wx'});
  } catch (error) {
    if (error.code !== 'EEXIST') throw error;
  }
}

export default function blogCatalog() {
  return {
    name: 'blog-catalog',
    async postBuild({outDir}) {
      // React DOM 18's streaming renderer can pad a partial UTF-8 buffer
      // with NULs. Browsers turn them into U+FFFD inside anchors and IDs.
      for (const entry of await readdir(outDir, {withFileTypes: true})) {
        if (!entry.isDirectory() || !['blog', 'docs'].includes(entry.name)) continue;
        const root = join(outDir, entry.name);
        for (const name of await readdir(root, {recursive: true})) {
          if (!name.endsWith('.html')) continue;
          if (entry.name === 'blog') await preserveBlogLink(root, name);
          const file = join(root, name);
          const html = await readFile(file, 'utf8');
          if (html.includes('\0')) await writeFile(file, html.replaceAll('\0', ''));
        }
      }
    },
    async allContentLoaded({allContent, actions}) {
      const {blogPosts} = allContent['docusaurus-plugin-content-blog'].default;
      const {catalog, bodies} = buildCatalog(blogPosts);
      await actions.createData('catalog.json', catalog);
      await actions.createData('bodies.json', bodies);
    },
  };
}
