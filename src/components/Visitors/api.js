// This preview has no public API. Never forward the current URL or browser cookies.
export function visitorEnabled() {
  return typeof window !== 'undefined' && window.location.origin === 'http://127.0.0.1:4396';
}

async function request(resource, data, signal) {
  if (!visitorEnabled()) throw new Error('访客服务尚未开放。');
  const controller = new AbortController();
  const abort = () => controller.abort();
  const timeout = setTimeout(abort, 5000);
  signal?.addEventListener('abort', abort);
  let message;
  try {
    if (signal?.aborted) abort();
    const response = await fetch('http://127.0.0.1:4397/api/' + resource, {
      credentials: 'omit', referrerPolicy: 'no-referrer', redirect: 'error',
      cache: 'no-store', signal: controller.signal,
      ...(data && {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(data)}),
    });
    const json = await response.json();
    if (response.ok) return json;
    if (response.status < 500 && typeof json?.error === 'string') message = json.error;
  } catch {
    // Network failures, timeouts and non-JSON responses share the retry state.
  } finally {
    clearTimeout(timeout);
    signal?.removeEventListener('abort', abort);
  }
  throw new Error(message || '访客服务暂不可用，请稍后重试。');
}

export const getMessages = (offset, limit, signal) =>
  request('messages?offset=' + offset + '&limit=' + limit, null, signal);
export const postMessage = ({name, text}) => request('messages', {name, text});
// The article list is a single read-only snapshot, independent of filters and search terms.
export const getArticleCounts = signal => request('articles', null, signal);
export const pageStats = (path, visitor, signal) => visitor
  ? request('visit', {path, visitor}, signal)
  : request('stats?path=' + encodeURIComponent(path), null, signal);
export const likeArticle = (path, actor, liked) => request('like', {path, actor, liked});
