import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';

const profile = JSON.parse(
  await readFile(new URL('../src/data/profile.json', import.meta.url), 'utf8'),
);

test('profile contains the V1 content contract', () => {
  assert.equal(profile.identity.name, '季冠臣');
  assert.equal(profile.identity.role, '高级 Java 后端工程师 · AI 工程方向');
  assert.equal(profile.traits.length, 5);
  assert.equal(profile.capabilities.length, 6);
  assert.equal(profile.interests.length, 4);
  assert.equal(profile.notes.length, 3);
});

test('profile excludes private and commercial resume details', () => {
  const serialized = JSON.stringify(profile);
  for (const forbidden of ['13243922402', '深势科技', '北京清软', 'Bohrium', 'Paper2ARM']) {
    assert.equal(serialized.includes(forbidden), false, `must not contain ${forbidden}`);
  }
});

test('selected notes keep stable blog URLs', () => {
  for (const note of profile.notes) {
    assert.match(note.href, /^\/blog\/[a-zA-Z0-9-]+$/);
  }
});

test('home spotlight points to an existing article and its local preview', async () => {
  const {href, poster} = profile.spotlight;
  const article = await readFile(
    new URL('../blog/2026/12-12-bookmark-semantic-search.md', import.meta.url),
    'utf8',
  );
  const slug = article.match(/^slug: (\S+)/m)[1];
  assert.equal(href, `/blog/${slug}`);
  assert.ok(article.includes(`poster="${poster}"`));
  assert.ok((await readFile(new URL(`../static${poster}`, import.meta.url))).length);
});
