import React from 'react';
import Icon from './Icon';
import styles from './home.module.css';

export default function CapabilityGrid({capabilities}) {
  return (
    <div className={styles.capabilityGrid}>
      {capabilities.map((item, index) => (
        <article key={item.id} className={styles.skillCard}>
          <div className={styles.skillTop}>
            <Icon name={item.id} />
            <span>0{index + 1}</span>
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
