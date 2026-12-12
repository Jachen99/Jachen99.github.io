import React from 'react';
import Link from '@docusaurus/Link';
import styles from './home.module.css';

export default function SelectedNotes({notes, spotlight}) {
  return (
    <>
      <Link to={spotlight.href} className={`${styles.noteCard} ${styles.spotlight}`}>
        <div>
          <span className={styles.noteMeta}>AI 工程 · 语义检索</span>
          <h3>{spotlight.title}</h3>
          <p>{spotlight.description}</p>
          <span className={styles.readMore}>阅读实践记录 <b>↗</b></span>
        </div>
        <img src={spotlight.poster} alt="书签检索的模拟演示截图" width="1280" height="800" loading="lazy" />
      </Link>
      <div className={styles.notesGrid}>
        {notes.map((note, index) => (
          <Link key={note.href} to={note.href} className={`${styles.noteCard} ${note.featured ? styles.featuredNote : ''}`}>
            <div className={styles.noteMeta}><span>{note.type}</span><span>0{index + 1}</span></div>
            <h3>{note.title}</h3>
            <p>{note.description}</p>
            <span className={styles.readMore}>阅读全文 <b>↗</b></span>
          </Link>
        ))}
      </div>
      <Link className={styles.allNotes} to="/blog">进入完整博客库 <span>→</span></Link>
    </>
  );
}
