export const keys = {
  consent:'blog:count', daily:'blog:day',
  like:'blog:heart:',
};

export function randomId() {
  return Array.from(crypto.getRandomValues(new Uint8Array(16)),
    byte => byte.toString(16).padStart(2, '0')).join('');
}

export function dailyId(store, now = Date.now()) {
  const day = new Date(now + 8 * 3600000).toISOString().slice(0,10);
  const [date, id] = (store.getItem(keys.daily) || '').split('/');
  if (date === day && /^[a-f0-9]{32}$/.test(id)) return id;
  const next = randomId();
  store.setItem(keys.daily, day + '/' + next);
  return next;
}

export function visitorId(store) {
  return store.getItem(keys.consent) === '0' ? null : dailyId(store);
}
