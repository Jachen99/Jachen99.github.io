import React from 'react';
import Link from '@docusaurus/Link';
import {catalog, Highlight, SearchField} from './SearchControls';
import {words} from './search.mjs';
import Icon from '../Home/Icon';
import directory from './tagPages.module.css';
import styles from './search.module.css';

// Suggestions are editorial topics from the published catalog, never user history.
const suggestions = ['Redis', 'MySQL', 'Java', 'Elasticsearch'].filter(term =>
  catalog.some(item => [item.title, item.category, ...item.tags].join(' ').includes(term)));

export function Suggestions({onSelect}) {
  return (
    <div className={styles.suggestions}>
      <span>试试</span>
      {suggestions.map(term => (
        <button key={term} type="button" data-search-option="" onClick={() => onSelect(term)}>{term}</button>
      ))}
    </div>
  );
}

export function SearchEmpty({onSelect, filtered = false, reset}) {
  return (
    <div className={styles.empty}>
      <Icon name="search" size={26} />
      <strong>没有找到相关文章</strong>
      {filtered ? (
        <>
          <p>可以先放宽分类或年份限制。</p>
          <button type="button" onClick={reset}>仅按关键词搜索</button>
        </>
      ) : <Suggestions onSelect={onSelect} />}
    </div>
  );
}

export function SearchHeader({input, query, update, ready, count, loading, filtered}) {
  return (
    <>
      <nav className={directory.nav + ' ' + styles.links} aria-label="搜索导航">
        <Link className={directory.back} to="/blog">← 博客库</Link>
        <a href="/blog/tags/">标签</a>
        <Link to="/blog/archive">文章归档</Link>
      </nav>
      <header className={directory.hero + ' ' + styles.banner}>
        <div className={directory.titleRow}>
          <h1>站内搜索</h1>
          <span role="status">{loading ? '正在查找…' :
            !count ? '暂无匹配' : (filtered ? '找到 ' : '共 ') + count + ' 篇文章'}</span>
        </div>
        {ready && <div className={directory.search}>
          <SearchField inputRef={input} value={query} onChange={value => update({q: value})}
            onKeyDown={event => {
              if (event.key === 'Escape' && !event.nativeEvent.isComposing) update({q: ''});
            }} />
        </div>}
      </header>
    </>
  );
}

export function SearchHit({article, query}) {
  const terms = words(query);
  const tags = article.tags.filter(tag => terms.some(term => tag.toLowerCase().includes(term)));
  return (
    <Link className={styles.hit} to={article.href} data-search-option="">
      <span className={styles.symbol} aria-hidden="true">
        <svg width="19" height="19" viewBox="0 0 20 20" fill="none" stroke="currentColor"
          strokeWidth="1.55" strokeLinejoin="round" strokeLinecap="round">
          <path d="M4 3a1 1 0 0 1 1-1h6l5 5v10a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1ZM11 2v5h5M7 10h6m-6 4h4" />
        </svg>
      </span>
      <span className={styles.content}>
        <strong><Highlight text={article.title} query={query} /></strong>
        <span className={styles.info}>
          <span><Highlight text={article.category} query={query} /></span>
          {tags.map(tag => <span key={tag}>#<Highlight text={tag} query={query} /></span>)}
          <time dateTime={article.date}>{article.date}</time>
        </span>
        {query && <span className={styles.excerpt}><Highlight text={article.excerpt} query={query} /></span>}
      </span>
      <span className={styles.arrow} aria-hidden="true">→</span>
    </Link>
  );
}
