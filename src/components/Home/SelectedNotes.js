import React from 'react';
import Link from '@docusaurus/Link';
import styles from './home.module.css';

export default function SelectedNotes({notes}) {
  return (
    <div className={styles.notesWrap}>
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
    </div>
  );
}
