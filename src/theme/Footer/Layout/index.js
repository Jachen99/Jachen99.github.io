import React from 'react';
import {Statistics} from '@site/src/components/Visitors/Statistics';
import Logo from '@theme/Logo';
import styles from './styles.module.css';

function goToTop(event) {
  if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
  // Preserve the native # fallback without scripts. On a keyboard return,
  // move focus back to the first visible control in the sticky header.
  const header = document.querySelector('.navbar__inner');
  if (!header) return;
  event.preventDefault();
  if (window.location.hash) {
    window.history.replaceState(window.history.state, '', location.pathname + location.search);
  }
  window.scrollTo({top: 0});
  const controls = header.querySelectorAll('a,button');
  Array.from(controls).find(el => el.offsetWidth)?.focus({preventScroll: true});
}

export default function FooterLayout({links, copyright}) {
  return (
    <footer className={'footer ' + styles.footer}>
      <div className={styles.inner}>
        <div className={styles.grid}>
          <div className={styles.identity}>
            <Logo className="navbar__brand" imageClassName="navbar__logo" titleClassName="navbar__title" />
            <p>保持好奇，持续构建。</p>
            <Statistics />
          </div>
          <nav aria-label="页脚导航">{links}</nav>
        </div>
        <div className={styles.bottom}>
          {copyright}
          <a href="#" className={styles.top} onClick={goToTop}>
            回到顶部
            <svg aria-hidden="true" width="17" height="17" viewBox="0 0 20 20" fill="none"
              stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <path d="M10 16V4m-5 5 5-5 5 5" />
            </svg>
          </a>
        </div>
      </div>
    </footer>
  );
}
