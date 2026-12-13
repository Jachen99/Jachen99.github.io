import React, {useEffect, useMemo, useState} from 'react';
import catalog from '@generated/blog-catalog/default/catalog.json';
import Icon from '../Home/Icon';
import {findArticles, words} from './search.mjs';
import styles from './library.module.css';

export {catalog};

export function useArticles({q, category, year, sort, counts}) {
  const [bodies, setBodies] = useState(null);
  const [failed, setFailed] = useState(false);
  const requested = Boolean(q?.trim());
  useEffect(() => {
    if (!requested || bodies || failed) return;
    let active = true;
    import(/* webpackChunkName: "article-text" */ '@generated/blog-catalog/default/bodies.json')
      .then(data => { if (active) setBodies(data.default); })
      .catch(() => { if (active) setFailed(true); });
    return () => { active = false; };
  }, [requested, bodies, failed]);

  const hits = useMemo(() => findArticles(catalog, bodies, {q, category, year, sort, counts}),
    [bodies, q, category, year, sort, counts]);
  return {hits, loading: requested && !bodies && !failed, failed: requested && failed, retry: () => setFailed(false)};
}

export function IndexStatus({loading, failed, retry}) {
  if (loading) return <p role="status">正在搜索正文…</p>;
  if (failed) return (
    <p role="status">正文索引暂时无法载入，当前匹配标题、分类、标签和摘要。
      <button type="button" className={styles.reset} onClick={retry}>重试</button>
    </p>
  );
  return null;
}

export function Highlight({text, query}) {
  const terms = words(query);
  if (!terms.length) return text;
  const escaped = terms.map(term => term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  return text.split(new RegExp('(' + escaped.join('|') + ')', 'ig'))
    .map((part, index) => index % 2 ? <mark key={index}>{part}</mark> : part);
}

export function SearchField({value, onChange, inputRef, onKeyDown,
  label = '搜索文章', placeholder = '搜索标题、标签和正文'}) {
  return (
    <div className={styles.field}>
      <Icon name="search" size={20} />
      <input type="search" ref={inputRef} value={value} maxLength={100}
        placeholder={placeholder} aria-label={label}
        onChange={event => onChange(event.target.value)} onKeyDown={onKeyDown} />
      {value && <button type="button" aria-label="清空搜索" onClick={() => {
        onChange('');
        inputRef.current.focus();
      }}>×</button>}
    </div>
  );
}
