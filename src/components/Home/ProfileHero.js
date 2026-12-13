import React from 'react';
import DigitalAvatar from './DigitalAvatar';
import Icon from './Icon';
import styles from './home.module.css';

function SignalLines() {
  return (
    <svg className={styles.signals} aria-hidden="true" viewBox="0 0 1440 400" preserveAspectRatio="none">
      {Array.from({length: 18}, (_, i) => (
        <path key={i} d={`M-20 ${235 + i * 9} C460 ${550 - i * 12} 630 ${105 + i * 14} 990 ${175 + i * 6} S1300 ${235 - i * 6} 1480 ${10 + i * 9}`} />
      ))}
    </svg>
  );
}

export default function ProfileHero({identity, stats, traits}) {
  return (
    <header id="about" className={styles.hero}>
      <SignalLines />
      <div className={styles.heroInner}>
        <div className={styles.heroCopy}>
          <div className={styles.available}>AVAILABLE FOR THE NEXT CHALLENGE</div>
          <h1 tabIndex={-1}><span>你好，我是</span>{identity.name}</h1>
          <p className={styles.role}>{identity.role}</p>
          <p className={styles.summary}>{identity.headline}<br />{identity.summary}</p>
          <div className={styles.heroActions}>
            <a className={styles.primaryAction} href="#skills">查看能力图谱 <Icon name="down" size={18} /></a>
            <address className={styles.email}>
              <Icon name="mail" size={18} />
              <span>{identity.email}</span>
            </address>
          </div>
        </div>
        <DigitalAvatar traits={traits} />
        <dl className={styles.stats}>
          {stats.map((stat) => (
            <div key={stat.label}>
              <dt>{stat.value}</dt>
              <dd>{stat.label}</dd>
            </div>
          ))}
        </dl>
      </div>
    </header>
  );
}
