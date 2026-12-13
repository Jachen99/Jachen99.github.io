import test from 'node:test';
import assert from 'node:assert/strict';
import {dailyId, visitorId, keys} from '../src/components/Visitors/storage.mjs';

test('daily token changes at UTC+8 midnight, and cannot be reused across days', () => {
  const db = new Map();
  const store = {getItem:key=>db.get(key), setItem:(key,value)=>db.set(key,value)};
  const id = dailyId(store, Date.parse('2026-01-01T15:00:00Z'));
  assert.match(id, /^[a-f0-9]{32}$/);
  assert.equal(dailyId(store, Date.parse('2026-01-01T15:59:59Z')),id);
  assert.notEqual(dailyId(store, Date.parse('2026-01-01T16:00:00Z')),id);
});

test('count by default, respect a persistent stop, restart on request', () => {
  const db = new Map();
  const store = {getItem:key=>db.get(key) ?? null, setItem:(key,value)=>db.set(key,value)};
  assert.match(visitorId(store), /^[a-f0-9]{32}$/);
  store.setItem(keys.consent,'0');
  assert.equal(visitorId(store),null);
  store.setItem(keys.consent,'1');
  assert.equal(visitorId(store),dailyId(store));
});
