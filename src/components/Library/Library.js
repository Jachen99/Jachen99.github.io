import React, {useEffect, useRef, useState, useSyncExternalStore} from 'react';
import Layout from '@theme/Layout';
import Head from '@docusaurus/Head';
import useDocusaurusContext from '@docusaurus/useDocusaurusContext';
import useIsBrowser from '@docusaurus/useIsBrowser';
import {useHistory} from '@docusaurus/router';
import Link from '@docusaurus/Link';
import {catalog, Highlight, IndexStatus, SearchField, useArticles} from './SearchControls';
import {SearchEmpty, SearchHeader, Suggestions} from './SearchExperience';
import searchStyles from './search.module.css';
import Icon from '../Home/Icon';
import {getArticleCounts, visitorEnabled} from '../Visitors/api';
import styles from './library.module.css';

const categories = [...new Set(catalog.map(item => item.category))];
const years = [...new Set(catalog.map(item => item.date.slice(0, 4)))].sort().reverse();
const counts = categories.map(name => ({
  name, count: catalog.filter(item => item.category === name).length,
})).sort((a, b) => b.count - a.count);
const choices = [{name: '', count: catalog.length}, ...counts];

function BlogMetadata({posts}) {
  const {siteConfig} = useDocusaurusContext();
  const data = {
    '@context': 'https://schema.org',
    '@type': 'Blog',
    headline: '博客库',
    blogPost: posts.map(post => ({
      '@type': 'BlogPosting',
      url: new URL(post.href, siteConfig.url).href,
      headline: post.title,
      datePublished: post.date,
      description: post.excerpt,
      articleSection: post.category,
    })),
  };
  return <Head><script type="application/ld+json">{JSON.stringify(data).replace(/</g, '\\u003c')}</script></Head>;
}

// Validate the snapshot once so sorting and the displayed totals always agree.
function readCounts(items) {
  const counts = new Map();
  for (const {href} of catalog) {
    const entry = items?.[href];
    if (Number.isSafeInteger(entry?.views) && entry.views >= 0 &&
        Number.isSafeInteger(entry.likes) && entry.likes >= 0) counts.set(href, entry);
  }
  return counts;
}

export function useArticleCounts() {
  const [counts, setCounts] = useState();
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (!visitorEnabled()) return undefined;
    let request;
    function refresh() {
      request?.abort();
      const controller = new AbortController();
      request = controller;
      getArticleCounts(controller.signal).then(data => {
        if (!controller.signal.aborted) setCounts(readCounts(data.items));
      }).catch(() => {
        if (!controller.signal.aborted) setCounts(null);
      });
    }
    // Restore fresh totals after returning from another tab or the browser's back cache.
    function restore(event) {
      if (event.persisted) refresh();
    }
    function visible() {
      if (document.visibilityState === 'visible') refresh();
    }
    refresh();
    window.addEventListener('online', refresh);
    window.addEventListener('pageshow', restore);
    document.addEventListener('visibilitychange', visible);
    return () => {
      request.abort();
      window.removeEventListener('online', refresh);
      window.removeEventListener('pageshow', restore);
      document.removeEventListener('visibilitychange', visible);
    };
  }, [attempt]);

  function retry() {
    setCounts(undefined);
    setAttempt(value => value + 1);
  }
  return {counts, retry};
}

export function ArticleCards({articles, query = '', counts}) {
  return articles.map(article => (
    <Card key={article.href} article={article} query={query} counts={counts?.get(article.href)} />
  ));
}

function Card({article, query, counts}) {
  return (
    <article className={styles.article}>
      <Link to={article.href}>
        <div className={styles.meta}>
          <span><Highlight text={article.category} query={query} /></span>
          <time dateTime={article.date}>{article.date}</time>
          <span>约 {article.minutes} 分钟</span>
        </div>
        <h2><Highlight text={article.title} query={query} /></h2>
        <p><Highlight text={article.excerpt} query={query} /></p>
        <div className={styles.cardEnd}>
          <div className={styles.tags}>
            {article.tags.map(tag => <span key={tag}>#<Highlight text={tag} query={query} /></span>)}
          </div>
          <div className={styles.summary}>
            {counts && <div className={styles.counts}>
              <span><Icon name="vision" size={16} />{counts.views} 次阅读</span>
              <span><Icon name="core" size={15} />{counts.likes} 赞</span>
            </div>}
            <b aria-hidden="true">→</b>
          </div>
        </div>
      </Link>
    </article>
  );
}

export default function Library({initialPage = 1, pageSize = 10, search = false}) {
  const input = useRef(null);
  const history = useHistory();
  // Docusaurus preloads routes before publishing useLocation. Subscribe to the
  // history search string directly so rapid typing cannot overwrite newer input.
  const query = useSyncExternalStore(history.listen, () => history.location.search, () => '');
  const ready = useIsBrowser();
  const params = new URLSearchParams(query);
  const q = (params.get('q') || '').slice(0, 100);
  const category = categories.includes(params.get('category')) ? params.get('category') : '';
  const year = years.includes(params.get('year')) ? params.get('year') : '';
  const {counts, retry} = useArticleCounts();
  const canRank = !search && ready && visitorEnabled();
  const requested = params.get('sort');
  const byCount = canRank && (requested === 'views' || requested === 'likes');
  const sort = byCount || requested === 'oldest' || requested === 'newest' ? requested : '';
  const criteria = {q, category, year, sort};
  const active = Boolean(q || category || year || sort);
  // Search facets count the keyword matches after applying the other facet.
  const results = useArticles(search ? {q, sort} : {...criteria, counts: byCount ? counts : undefined});
  const matchesYear = article => !year || article.date.startsWith(year);
  const matchesCategory = article => !category || article.category === category;
  const inYear = search ? results.hits.filter(matchesYear) : results.hits;
  const hits = search ? inYear.filter(matchesCategory) : inYear;
  const available = search ? choices.map(({name}) => ({
    name, count: name ? inYear.filter(item => item.category === name).length : inYear.length,
  })).filter(item => item.count || !item.name || item.name === category) : choices;
  const availableYears = search ? years.filter(y => y === year ||
    results.hits.some(item => matchesCategory(item) && item.date.startsWith(y))) : years;
  const total = hits.length;
  const waitingForCounts = byCount && total > 0 && !hits.some(item => counts?.has(item.href));
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const number = Number(params.get('page'));
  const current = Math.min(pages, Number.isSafeInteger(number) && number > 0 ? number : (active ? 1 : initialPage));
  const visible = hits.slice((current - 1) * pageSize, current * pageSize);
  const base = search ? '/search' : '/blog';

  function queryString(changes, page = 1) {
    const next = new URLSearchParams();
    for (const [key, value] of Object.entries({...criteria, ...changes})) {
      if (value) next.set(key, value);
    }
    if (page > 1) next.set('page', page);
    return next.toString();
  }

  function pageAddress(page) {
    if (!active && (!search || !ready) && page > 1) return '/blog/page/' + page;
    const next = queryString({}, page);
    return next ? base + '?' + next : base;
  }

  function update(changes) {
    // Keep the mounted page (and the active IME session) while editing.
    const next = queryString(changes);
    // A static /blog/page/N entry should return to page one when its last filter is cleared.
    history.replace({pathname: next ? history.location.pathname : base, search: next});
    if (input.current?.getBoundingClientRect().top < 0) window.scrollTo({top: 0});
  }

  function suggest(term) {
    update({q: term});
    input.current.focus({preventScroll: true});
  }

  function clear() {
    history.replace(base);
    input.current?.focus({preventScroll: true});
    window.scrollTo({top: 0});
  }

  function changePage(event) {
    if (!event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey) {
      window.scrollTo({top: 0});
    }
  }

  return (
    <Layout title={search ? '站内搜索' : '博客库'} description="按主题、年份或关键词查找技术文章和实践笔记。">
      {!search && <BlogMetadata posts={visible} />}
      <main className={search ? styles.library + ' ' + styles.results + ' ' + searchStyles.page : styles.library}>
        {search ? (
          <SearchHeader input={input} ready={ready} query={q} update={update}
            count={total} loading={results.loading} filtered={Boolean(q.trim() || year || category)} />
        ) : (
          <header className={styles.heading}>
            <h1>博客库</h1>
            <nav aria-label="更多浏览方式">
              <Link to="/blog/archive">文章归档</Link>
              <a href="/blog/tags/">标签</a>
              {ready && visitorEnabled() && <Link to="/guestbook">留言板</Link>}
            </nav>
          </header>
        )}
        <div className={styles.columns}>
          {ready && <aside className={styles.facets} aria-label="筛选文章">
            <h2>文章分类</h2>
            <div className={styles.categoryList}>
              {available.map(({name, count}) => (
                <button type="button" key={name} aria-pressed={name === category}
                  onClick={() => update({category: name})}>
                  {name || '全部文章'}<span>{count}</span>
                </button>
              ))}
            </div>
            <select className={styles.mobileCategory} aria-label="按分类筛选"
              value={category} onChange={event => update({category: event.target.value})}>
              {available.map(({name, count}) => (
                <option key={name} value={name}>{name || '全部分类'} ({count})</option>
              ))}
            </select>
            <select aria-label="按年份筛选" value={year} onChange={event => update({year: event.target.value})}>
              <option value="">全部年份</option>
              {availableYears.map(y => <option key={y} value={y}>{y} 年</option>)}
            </select>
          </aside>}
          <div className={styles.list}>
            <noscript>启用 JavaScript 后可搜索和筛选文章。也可通过归档、标签或下方分页浏览。</noscript>
            {ready && !search && <SearchField inputRef={input} value={q} onChange={value => update({q: value})} />}
            <div className={styles.tools}>
              {search ? (
                <strong>{q.trim() || year || category ? '搜索结果' : '全部文章'}</strong>
              ) : <div role="status">共 <strong>{total}</strong> 篇</div>}
              {active && <button className={styles.reset} type="button" onClick={clear}>清除筛选</button>}
              {ready && <select aria-label="排序方式" value={sort} onChange={event => update({sort: event.target.value})}>
                {q.trim() && <option value="">相关度优先</option>}
                <option value={q.trim() || sort === 'newest' ? 'newest' : ''}>最新发布</option>
                <option value="oldest">最早发布</option>
                {canRank && <option value="views">阅读最多</option>}
                {canRank && <option value="likes">点赞最多</option>}
              </select>}
            </div>
            {ready && search && !q.trim() && !category && !year && <Suggestions onSelect={suggest} />}
            <IndexStatus {...results} />
            {waitingForCounts && <div className={styles.sortStatus} role="status">
              {counts === undefined ? '正在加载文章统计…' : <>
                统计暂不可用，暂按最新发布排序。
                <button type="button" className={styles.reset} onClick={retry}>重试</button>
              </>}
            </div>}
            <ArticleCards articles={visible} query={q} counts={counts} />
            {!total && !results.loading && (search ? (
              <SearchEmpty onSelect={suggest} filtered={Boolean(category || year)}
                reset={() => update({category: '', year: ''})} />
            ) : (
              <div className={styles.empty}>
                <h2>没有找到相关文章</h2>
                <p>换个关键词，或清除分类和年份限制。</p>
              </div>
            ))}
            {pages > 1 && (
              <nav aria-label="文章分页" className={styles.pager}>
                {current > 1 && <Link to={pageAddress(current - 1)} onClick={changePage}>上一页</Link>}
                <span>第 {current} / {pages} 页</span>
                {current < pages && <Link to={pageAddress(current + 1)} onClick={changePage}>下一页</Link>}
              </nav>
            )}
          </div>
        </div>
      </main>
    </Layout>
  );
}
