import React from 'react';
import styles from './home.module.css';

export default function CapabilityGrid({capabilities}) {
  return (
    <div className={styles.capabilityGrid}>
      {capabilities.map((item, index) => (
        <article key={item.id} className={`${styles.skillCard} ${styles[item.size]}`}>
          <div className={styles.skillTop}>
            <span>SYS.{String(index + 1).padStart(2, '0')}</span>
            <span className={styles.skillIcon}>{['⌘', '⌕', '◉', '✦', '▦', '↗'][index]}</span>
          </div>
          <h3>{item.title}</h3>
          <p>{item.description}</p>
          <div className={styles.tags}>
            {item.tags.map((tag) => <span key={tag}>{tag}</span>)}
          </div>
        </article>
      ))}
    </div>
  );
}
