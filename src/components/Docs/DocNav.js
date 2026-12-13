import React from 'react';
import Link from '@docusaurus/Link';
import reading from '../Reading/article.module.css';
import directory from '../Library/tagPages.module.css';

export function topicLabel(label) {
  return label.replace(/^Reflections_(\d{4})$/, '$1 年复盘').replace(/☕$/, '');
}

export default function DocNav({home = false}) {
  return (
    <nav className={directory.nav + ' ' + reading.links} aria-label="文档导航">
      {home ? <Link className={directory.back} to="/blog">← 博客库</Link> : (
        <Link className={directory.back} to="/docs/">← 文档库</Link>
      )}
      {home ? <a href="/blog/tags/">标签</a> : <Link to="/blog">博客库</Link>}
      <Link to="/blog/archive">文章归档</Link>
    </nav>
  );
}
