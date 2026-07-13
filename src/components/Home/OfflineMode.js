import React from 'react';
import styles from './home.module.css';

export default function OfflineMode({interests}) {
  return (
    <div className={styles.offlineLayout}>
      <blockquote className={styles.quoteCard}>
        <span>“</span>
        <p>我相信好的工程师，既能潜入系统深处，也愿意抬头看看真实世界。</p>
        <footer>— 保持清醒，也保持热爱</footer>
      </blockquote>
      <div className={styles.interestGrid}>
        {interests.map((interest, index) => (
          <article key={interest.title} className={styles.interestCard}>
            <span className={styles.interestIndex}>0{index + 1}</span>
            <span className={styles.interestIcon}>{interest.icon}</span>
            <h3>{interest.title}</h3>
            <p>{interest.description}</p>
          </article>
        ))}
      </div>
    </div>
  );
}
