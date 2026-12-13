import React, {useEffect, useRef, useState} from 'react';
import Link from '@docusaurus/Link';
import {useLocation} from '@docusaurus/router';
import Icon from '@site/src/components/Home/Icon';
import {IndexStatus, SearchField, useArticles} from '@site/src/components/Library/SearchControls';
import {SearchEmpty, SearchHit} from '@site/src/components/Library/SearchExperience';
import library from '@site/src/components/Library/library.module.css';
import styles from '@site/src/components/Library/search.module.css';

const sections = [
  ['关于我 · 联系方式', '/#about'], ['能力矩阵', '/#skills'],
  ['代码之外', '/#human'], ['精选随笔', '/#notes'], ['博客库', '/blog'],
  ['标签', '/blog/tags/'], ['文章归档', '/blog/archive'],
];

export default function SearchBar() {
  const input = useRef(null);
  const dialog = useRef(null);
  const options = useRef(null);
  const more = useRef(null);
  const previousFocus = useRef(null);
  const [shown, setShown] = useState(false);
  const [q, setQuery] = useState('');
  const query = q.trim();
  const results = useArticles({q: query});
  const location = useLocation();

  function open(event) {
    if (!dialog.current.showModal || document.querySelector('dialog[open], .navbar-sidebar--show')) return;
    event.preventDefault();
    previousFocus.current = document.activeElement;
    setShown(true);
    dialog.current.showModal();
    input.current.focus();
  }

  useEffect(() => {
    function shortcut(event) {
      if (event.key?.toLowerCase() === 'k' && (event.ctrlKey || event.metaKey) &&
          !event.isComposing && !event.defaultPrevented && !event.repeat) open(event);
    }
    document.addEventListener('keydown', shortcut);
    return () => document.removeEventListener('keydown', shortcut);
  }, []);

  useEffect(() => {
    if (dialog.current.open) dialog.current.close();
  }, [location]);

  function change(value) {
    setQuery(value);
    if (options.current) options.current.scrollTop = 0;
  }

  function keys(event) {
    if (event.nativeEvent.isComposing || event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      dialog.current.close();
    } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      const choices = [input.current, ...dialog.current.querySelectorAll('[data-search-option]')];
      const index = Math.max(0, choices.indexOf(event.target));
      const step = event.key === 'ArrowDown' ? 1 : -1;
      choices[(index + step + choices.length) % choices.length].focus();
    } else if (event.key === 'Enter' && event.target === input.current) {
      event.preventDefault();
      // A section-only match still has a useful target. Never activate a
      // shortcut just because it happens to head an unfiltered list.
      if (query) (more.current || options.current?.querySelector('nav a'))?.click();
    }
  }

  const shortcuts = sections.filter(([name]) => !query || name.includes(query));
  const hits = results.hits.slice(0, query ? 6 : 3);
  const empty = query && !hits.length && !shortcuts.length && !results.loading;
  return (
    <>
      <a href="/search" className={library.trigger} aria-label="站内搜索" aria-haspopup="dialog"
        onClick={event => {
          if (!event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) open(event);
        }}>
        <Icon name="search" size={18} /><span>搜索</span><kbd>⌘ / Ctrl K</kbd>
      </a>
      <dialog className={library.dialog + ' ' + styles.modal} ref={dialog} aria-label="站内搜索"
        onKeyDown={keys} onClose={() => {
          setShown(false);
          setQuery('');
          previousFocus.current?.focus({preventScroll: true});
        }}
        onClick={event => {
          if (event.target === dialog.current || event.target.closest('a')) dialog.current.close();
        }}>
        <div className={styles.sheet}>
          <div className={styles.top}>
            <div className={styles.title}>
              <h2>站内搜索</h2>
              <button type="button" aria-label="关闭搜索" onClick={() => dialog.current.close()}>
                <svg width="20" height="20" viewBox="0 0 20 20" stroke="currentColor"
                  strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><path d="M5 5l10 10M15 5 5 15" /></svg>
              </button>
            </div>
            <SearchField inputRef={input} value={q} onChange={change} />
          </div>
          {shown && <div className={styles.options} ref={options}>
            {shortcuts.length > 0 && <nav aria-label="快捷入口" className={styles.shortcuts}>
              <h3>快捷入口</h3>
              <div>{shortcuts.map(([name, path]) => path === '/blog/tags/'
                ? <a key={path} data-search-option="" href={path}>{name}</a>
                : <Link key={path} data-search-option="" to={path}>{name}</Link>)}</div>
            </nav>}
            <IndexStatus {...results} />
            {hits.length > 0 && <div className={styles.summary} role="status">
              {query ? '找到 ' + results.hits.length + ' 篇文章' : '最近发布'}
            </div>}
            {hits.map(article => <SearchHit key={article.href} article={article} query={query} />)}
            {empty && <div role="status"><SearchEmpty onSelect={term => {
              change(term);
              input.current.focus();
            }} /></div>}
          </div>}
          {shown && <div className={styles.bottom}>
            <span aria-hidden="true"><kbd>↑</kbd><kbd>↓</kbd> 选择　<kbd>Enter</kbd> 打开　<kbd>Esc</kbd> 关闭</span>
            {query && !hits.length && !results.loading ? (
              <button type="button" onClick={() => {change(''); input.current.focus();}}>重新搜索</button>
            ) : (
              <Link ref={more} to={query ? '/search?q=' + encodeURIComponent(query) : '/search'}>
                {query ? '查看全部结果' : '高级搜索'} <span aria-hidden="true">→</span>
              </Link>
            )}
          </div>}
        </div>
      </dialog>
    </>
  );
}
