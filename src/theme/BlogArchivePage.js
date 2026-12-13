import React, {useEffect, useMemo, useRef, useState, useSyncExternalStore} from 'react';
import Link from '@docusaurus/Link';
import {useHistory} from '@docusaurus/router';
import {HtmlClassNameProvider, ThemeClassNames} from '@docusaurus/theme-common';
import Layout from '@theme/Layout';
import SearchMetadata from '@theme/SearchMetadata';
import {archiveYears} from '@site/src/components/Library/archive.mjs';
import Directory from '@site/src/components/Library/Directory';
import {catalog, Highlight} from '@site/src/components/Library/SearchControls';
import styles from '@site/src/components/Library/archive.module.css';

function YearNav({years}) {
  const [current, setCurrent] = useState(null);
  const nav = useRef(null);
  const largest = Math.max(...years.map(group => group.posts.length));

  useEffect(() => {
    const sections = years.map(({year}) => document.getElementById(year)).reverse();
    // Browsers may stop a few pixels before the anchor when restoring history.
    const tolerance = 8;
    let line;
    function update() {
      // Use the same offset for direct links, menu clicks and manual scrolling.
      // Short result sets can hit the bottom before the requested year reaches the top.
      const atEnd = window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - tolerance;
      const target = atEnd && sections.find(section =>
        '#' + section.id === window.location.hash && section.getBoundingClientRect().top >= line - tolerance);
      const active = target || sections.find(section => section.getBoundingClientRect().top <= line + tolerance);
      setCurrent(active?.id ?? years[0].year);
    }
    function resize() {
      line = parseFloat(getComputedStyle(sections[0]).scrollMarginTop);
      update();
    }
    resize();
    window.addEventListener('scroll', update, {passive: true});
    window.addEventListener('resize', resize);
    window.addEventListener('hashchange', update);
    return () => {
      window.removeEventListener('scroll', update);
      window.removeEventListener('resize', resize);
      window.removeEventListener('hashchange', update);
    };
  }, [years]);

  useEffect(() => {
    const menu = nav.current;
    const active = menu.querySelector('[aria-current]');
    if (!active || menu.scrollHeight <= menu.clientHeight) return;
    const bottom = active.offsetTop + active.offsetHeight;
    if (active.offsetTop < menu.scrollTop) menu.scrollTop = active.offsetTop;
    else if (bottom > menu.scrollTop + menu.clientHeight) menu.scrollTop = bottom - menu.clientHeight;
  }, [current]);

  return (
    <nav ref={nav} className={styles.years} aria-label="按年份浏览">
      <strong>按年份浏览</strong>
      {years.map(({year, posts}) => (
        <a key={year} href={'#' + year} aria-current={year === current ? 'location' : undefined}
          aria-label={`${year} 年，${posts.length} 篇文章`}>
          {year}
          <span className={styles.bar} aria-hidden="true">
            <span style={{width: (100 * posts.length / largest) + '%'}} />
          </span>
          <span>{posts.length}</span>
        </a>
      ))}
    </nav>
  );
}

function Year({year, posts, query}) {
  return (
    <section className={styles.year} id={year} tabIndex={-1} aria-labelledby={'heading-' + year}>
      <h2 id={'heading-' + year}>{year}<span>{posts.length} 篇</span></h2>
      <ul>
        {posts.map(post => (
          <li key={post.href}>
            <Link to={post.href}>
              <time dateTime={post.date}>{post.date.slice(5)}</time>
              <span className={styles.title}><Highlight text={post.title} query={query} /></span>
              <span className={styles.category}><Highlight text={post.category} query={query} /></span>
              <svg aria-hidden="true" viewBox="0 0 20 20" width="18" height="18" fill="none"
                stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
                <path d="M4 10h12m-5-5 5 5-5 5" />
              </svg>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

export default function BlogArchivePage() {
  const history = useHistory();
  const search = useSyncExternalStore(history.listen, () => history.location.search, () => '');
  const query = (new URLSearchParams(search).get('q') || '').slice(0, 100);
  function setQuery(value) {
    const params = new URLSearchParams(history.location.search);
    if (value) params.set('q', value);
    else params.delete('q');
    // A different query may remove the previously selected year.
    history.replace({pathname: history.location.pathname, search: params.toString()});
  }

  const years = useMemo(() => archiveYears(catalog, query), [query]);
  const count = years.reduce((sum, group) => sum + group.posts.length, 0);
  const range = years.length > 1 ? years[years.length - 1].year + '–' + years[0].year : years[0]?.year;
  const title = '文章归档';

  return (
    <HtmlClassNameProvider className={ThemeClassNames.wrapper.blogPages}>
      <Layout title={title} description="按年份浏览技术文章，查找标题、分类或标签。">
        <SearchMetadata tag="blog_archive" />
        <Directory archive title={title} summary={range ? `${range} · ${count} 篇` : '暂无文章'}
          count={count} query={query} onChange={setQuery}>
          <div className={styles.columns} data-compact={years.length <= 4}>
            <YearNav years={years} />
            <div className={styles.timeline}>
              {years.map(group => <Year key={group.year} {...group} query={query} />)}
            </div>
          </div>
        </Directory>
      </Layout>
    </HtmlClassNameProvider>
  );
}
