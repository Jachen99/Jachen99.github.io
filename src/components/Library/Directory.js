import React, {useRef} from 'react';
import Link from '@docusaurus/Link';
import useIsBrowser from '@docusaurus/useIsBrowser';
import {SearchField} from './SearchControls';
import styles from './tagPages.module.css';

// The archive and tag index share navigation, search behavior and empty states.
export default function Directory({archive = false, title, summary, count, query, onChange, children}) {
  const ready = useIsBrowser();
  const input = useRef(null);
  const noun = archive ? '文章' : '标签';
  const unit = archive ? '篇' : '个';

  return (
    <main className={styles.page}>
      <nav className={styles.nav} aria-label={title + '导航'}>
        <Link className={styles.back} to="/blog">← 博客库</Link>
        {archive ? <a href="/blog/tags/">标签</a> : <Link to="/blog/archive">文章归档</Link>}
      </nav>
      <header className={styles.hero} data-directory={archive ? 'archive' : 'tags'}>
        <div className={styles.titleRow}>
          <h1>{title}</h1>
          <span role="status">{query.trim()
            ? (count ? `找到 ${count} ${unit}${noun}` : `没有匹配的${noun}`)
            : summary}</span>
        </div>
        {ready && <div className={styles.search}>
          <SearchField value={query} onChange={onChange} inputRef={input}
            label={archive ? '搜索归档' : '搜索标签'}
            placeholder={archive ? '搜索标题、分类或标签' : '搜索标签，如 Redis、数据库'}
            onKeyDown={event => {
              if (event.key === 'Escape' && !event.nativeEvent.isComposing) onChange('');
            }} />
        </div>}
      </header>
      {count ? children : query.trim() && <div className={styles.empty}>
        <p>换个关键词试试，或浏览全部{noun}。</p>
        <button type="button" onClick={() => { onChange(''); input.current.focus(); }}>查看全部{noun}</button>
      </div>}
    </main>
  );
}
