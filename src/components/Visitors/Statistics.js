import React, {createContext, useContext, useEffect, useState} from 'react';
import Link from '@docusaurus/Link';
import {useLocation} from '@docusaurus/router';
import useIsBrowser from '@docusaurus/useIsBrowser';
import {pageStats, visitorEnabled} from './api';
import {visitorId, dailyId, keys} from './storage.mjs';
import catalog from '@generated/blog-catalog/default/catalog.json';
import styles from './visitors.module.css';

const Context = createContext({});
export const useStatistics = () => useContext(Context);
const articles = new Set(catalog.map(item => item.href));
const sections = new Set(['/', '/blog', '/blog/archive', '/blog/tags', '/blog/authors',
  '/search', '/guestbook']);

function publicPath(pathname) {
  const path = pathname.replace(/\/+$/, '') || '/';
  return sections.has(path) || articles.has(path) ||
    /^\/blog\/(?:(?:authors|tags)\/[\w-]+(?:\/page\/\d+)?|page\/\d+)$/.test(path)
    ? path : null;
}

export function VisitorProvider({children}) {
  const {pathname} = useLocation();
  const path = publicPath(pathname);
  const active = useIsBrowser() && visitorEnabled() && Boolean(path);
  const [counting, setCounting] = useState(false);
  const [attempt, retry] = React.useReducer(n => n + 1, 0);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const current = result?.path === path ? result : null;

  function toggle() {
    try {
      if (counting) {
        localStorage.setItem(keys.consent, '0');
        localStorage.removeItem(keys.daily);
      } else {
        dailyId(localStorage);
        localStorage.setItem(keys.consent, '1');
      }
      retry();
    } catch { setError('无法更改统计选择，请检查浏览器存储权限。'); }
  }

  useEffect(() => {
    if (!active) return undefined;
    const controller = new AbortController();
    let id = null;
    try {
      id = visitorId(localStorage);
      setError('');
    } catch { setError('当前浏览器无法保存统计选择。'); }
    setCounting(Boolean(id));
    setResult(null);
    pageStats(path, id, controller.signal).then(stats => {
      if (!controller.signal.aborted) setResult({path, stats});
    }).catch(() => {
      if (!controller.signal.aborted) setResult({path, failed:true});
    });
    function sync(event) {
      if (!event.key || event.key === keys.consent) retry();
    }
    window.addEventListener('storage', sync);
    return () => {
      controller.abort();
      window.removeEventListener('storage', sync);
    };
  }, [active, path, attempt]);

  return <Context.Provider value={{active, counting, toggle, error, retry, ...current}}>
    {children}
  </Context.Provider>;
}

export function Statistics() {
  const {active, stats, failed, error, retry, toggle, counting} = useStatistics();
  if (!active) return null;
  return <section className={styles.stats} aria-label="访客统计">
    <div className={styles.totals} aria-live="polite">
      {stats ? <>
        <span>今日访客 <b>{stats.today}</b></span>
        <span>累计浏览 <b>{stats.total}</b></span>
      </> : failed ? <><span>统计暂不可用</span><button type="button" onClick={retry}>刷新统计</button></>
        : <span>正在读取统计…</span>}
    </div>
    <div className={styles.extra}>
      <Link to="/guestbook">留言板 <span aria-hidden="true">↗</span></Link>
      <details>
        <summary>统计说明</summary>
        <div>
          本机预览默认开启统计。按北京时间每天去重，同一页面 30 分钟内只计一次。
          只发送页面路径和每日随机标识，不含搜索词。停止后仅查询计数。
          <button type="button" onClick={toggle}>{counting ? '停止统计' : '参与统计'}</button>
          {error && <span role="alert">{error}</span>}
        </div>
      </details>
    </div>
  </section>;
}
