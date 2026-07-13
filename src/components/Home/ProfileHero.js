import React from 'react';
import DigitalAvatar from './DigitalAvatar';
import styles from './home.module.css';

export default function ProfileHero({identity, stats, traits}) {
  return (
    <header id="about" className={styles.hero}>
      <div className={styles.heroGlow} aria-hidden="true" />
      <div className={styles.heroGrid} aria-hidden="true" />
      <div className={styles.heroInner}>
        <div className={styles.heroCopy}>
          <div className={styles.available}><span /> AVAILABLE FOR THE NEXT CHALLENGE</div>
          <p className={styles.eyebrow}>{identity.eyebrow}</p>
          <h1><span>你好，我是</span>{identity.name}<i>。</i></h1>
          <h2>{identity.headline}</h2>
          <p className={styles.summary}>{identity.summary}</p>
          <div className={styles.heroActions}>
            <a className={styles.primaryAction} href="#skills">查看能力图谱 <span>↓</span></a>
            <a className={styles.secondaryAction} href={`mailto:${identity.email}`}>和我聊聊 <span>↗</span></a>
          </div>
          <dl className={styles.stats}>
            {stats.map((stat) => (
              <div key={stat.label}>
                <dt>{stat.value}</dt>
                <dd>{stat.label}</dd>
              </div>
            ))}
          </dl>
        </div>
        <DigitalAvatar traits={traits} role={identity.role} />
      </div>
    </header>
  );
}
