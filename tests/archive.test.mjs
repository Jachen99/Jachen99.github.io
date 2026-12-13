import test from 'node:test';
import assert from 'node:assert/strict';
import {archiveYears} from '../src/components/Library/archive.mjs';

const post = (href, date, title) => ({href, date, title, category: '工程实践', tags: ['Java']});
const posts = [
  post('/a', '2019-12-31', 'Redis 入门'),
  post('/b', '2023-01-01', '日志'),
  post('/c', '2023-01-01', '分片'),
  post('/d', '2023-09-01', 'Redis 进阶'),
];

test('archive keeps same-day articles and skips years without posts without reordering the source', () => {
  const years = archiveYears(posts);
  assert.deepEqual(years.map(g => [g.year, ...g.posts.map(p => p.href)]),
    [['2023', '/d', '/b', '/c'], ['2019', '/a']]);
  assert.equal(posts[0].href, '/a');
  assert.deepEqual(archiveYears([]), []);
});

test('archive narrows by title, category and tag while preserving chronology', () => {
  assert.deepEqual(archiveYears(posts, '  工程 REDis java  ').map(g => g.posts.map(p => p.href)),
    [['/d'], ['/a']]);
  assert.deepEqual(archiveYears(posts, 'Redis 分片'), []);
  assert.deepEqual(archiveYears(posts, '   '), archiveYears(posts));
});
