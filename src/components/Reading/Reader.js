import React, {useEffect, useRef, useState} from 'react';
import {useThemeConfig} from '@docusaurus/theme-common';
import useDocusaurusContext from '@docusaurus/useDocusaurusContext';
import TOCItems from '@theme/TOCItems';
import styles from './reader.module.css';

const sizeKey = 'blog.reader.fontSize';
const sizes = [14, 16, 18, 20, 22];

function ToolIcon({path}) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" width="16" height="16" fill="none"
      stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
      <path d={path} />
    </svg>
  );
}

function Progress({toolbar, bodyRef}) {
  const [percent, setPercent] = useState(0);
  useEffect(() => {
    const body = bodyRef.current;
    if (!body) return;
    const navbar = document.querySelector('.navbar');
    function update() {
      if (!toolbar.current || !body.isConnected) return;
      const rect = body.getBoundingClientRect();
      const top = (navbar?.offsetHeight ?? 0) + toolbar.current.offsetHeight;
      const range = rect.height - (window.innerHeight - top);
      const ratio = range > 0 ? (top - rect.top) / range : Number(rect.bottom <= window.innerHeight);
      setPercent(Math.round(Math.max(0, Math.min(1, ratio)) * 100));
    }
    const observer = window.ResizeObserver && new ResizeObserver(update);
    observer?.observe(body);
    window.addEventListener('scroll', update, {passive: true});
    window.addEventListener('resize', update);
    update();
    return () => {
      observer?.disconnect();
      window.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
    };
  }, [toolbar, bodyRef]);

  return (
    <div className={styles.progress} role="progressbar" aria-label="阅读进度" aria-valuenow={percent}>
      <span style={{width: percent + '%'}} />
    </div>
  );
}

export function useReaderContents({toc, frontMatter}) {
  const {tableOfContents} = useThemeConfig();
  const minHeadingLevel = frontMatter.toc_min_heading_level ?? tableOfContents.minHeadingLevel;
  const maxHeadingLevel = frontMatter.toc_max_heading_level ?? tableOfContents.maxHeadingLevel;
  return !frontMatter.hide_table_of_contents &&
    toc.some(({level}) => level >= minHeadingLevel && level <= maxHeadingLevel)
    ? {toc, minHeadingLevel, maxHeadingLevel} : null;
}

export default function Reader({children, contents, permalink, kind = '文章'}) {
  const body = useRef(null);
  const {siteConfig} = useDocusaurusContext();
  const toolbar = useRef(null);
  const [fontSize, setFontSize] = useState(16);
  const [focused, setFocused] = useState(false);
  const [panel, setPanel] = useState(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    try {
      const saved = Number(localStorage.getItem(sizeKey));
      if (sizes.includes(saved)) setFontSize(saved);
    } catch {
      // Storage can be unavailable in private browsing.
    }
  }, []);

  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 1800);
    return () => clearTimeout(timer);
  }, [copied]);

  useEffect(() => {
    if (!panel) return;
    function closeOutside(event) {
      if (toolbar.current && !toolbar.current.contains(event.target)) setPanel(null);
    }
    function escape(event) {
      if (event.key === 'Escape') {
        setPanel(null);
        toolbar.current?.querySelector('[aria-expanded="true"]')?.focus({preventScroll: true});
      }
    }
    document.addEventListener('pointerdown', closeOutside);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('pointerdown', closeOutside);
      document.removeEventListener('keydown', escape);
    };
  }, [panel]);

  function resize(value) {
    setPanel(null);
    setFontSize(value);
    try {
      localStorage.setItem(sizeKey, String(value));
    } catch {
      // Keep the change for this article even if storage is blocked.
    }
  }

  async function copyLink() {
    // Read at click time, after Docusaurus has updated the canonical for this route.
    const url = document.querySelector('link[rel="canonical"]')?.href
      || new URL(permalink, siteConfig.url).href;
    setPanel(null);
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
    } catch {
      setCopied(false);
      setPanel({kind: 'link', url});
    }
  }

  return (
    <div data-focused={focused} style={{'--reader-size': fontSize / 16 + 'rem'}}>
      <div ref={toolbar} role="group" aria-label="阅读工具" className={styles.bar}>
        <button type="button" aria-label="缩小字号" disabled={fontSize === sizes[0]}
          onClick={() => resize(fontSize - 2)}>A−</button>
        <button type="button" aria-label="恢复默认字号" title="恢复默认字号"
          className={styles.size} onClick={() => resize(16)}>{fontSize}</button>
        <button type="button" aria-label="放大字号" disabled={fontSize === sizes[sizes.length - 1]}
          onClick={() => resize(fontSize + 2)}>A+</button>
        <button type="button" aria-label="专注阅读" aria-pressed={focused} className={styles.focusButton}
          onClick={() => { setPanel(null); setFocused(!focused); }}>
          <ToolIcon path={focused ? 'M3 8h5V3m8 0v5h5m0 8h-5v5m-8 0v-5H3' : 'M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6'} />
          {focused ? '退出专注' : '专注阅读'}
        </button>
        {contents && (
          <button type="button" className={styles.contentsButton} aria-label={kind + '目录'}
            aria-expanded={panel?.kind === 'toc'} onClick={() => setPanel(panel?.kind === 'toc' ? null : {kind: 'toc'})}>
            <ToolIcon path="M8 5h13M8 12h13M8 19h13M3 5h.1M3 12h.1M3 19h.1" />
            目录
          </button>
        )}
        <button type="button" aria-label={'复制' + kind + '链接'} className={styles.copy}
          aria-expanded={panel?.kind === 'link'} onClick={copyLink}>
          <ToolIcon path={copied ? 'M4 12l5 5L20 6' : 'M9 15l6-6m-4-3 2-2a5 5 0 017 7l-3 3m-6 6a5 5 0 01-7-7l3-3m4 10 2-2'} />
          <span aria-live="polite">{copied ? '已复制' : '复制链接'}</span>
        </button>
        <Progress toolbar={toolbar} bodyRef={body} />
        {panel?.kind === 'toc' && (
          <nav aria-label={kind + '目录'} className={styles.panel} onClick={event => {
            if (event.target.closest('a')) setPanel(null);
          }}>
            <TOCItems {...contents} />
          </nav>
        )}
        {panel?.kind === 'link' && (
          <label className={styles.panel}>
            请手动复制{kind}链接
            <input autoFocus readOnly aria-label={kind + '链接'} onFocus={event => event.target.select()} value={panel.url} />
          </label>
        )}
      </div>
      <div ref={body} className={styles.text}>{children}</div>
    </div>
  );
}
