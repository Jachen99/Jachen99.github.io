import React, {useState} from 'react';
import avatar from './avatar.webp';
import Icon from './Icon';
import styles from './home.module.css';

export default function DigitalAvatar({traits}) {
  const [activeTrait, setActiveTrait] = useState(traits[0].id);
  const index = Math.max(0, traits.findIndex((trait) => trait.id === activeTrait));
  const selected = traits[index];

  return (
    <div className={styles.avatarPanel} role="group" aria-label="点击图标了解我的五个特点">
      <div className={styles.avatarStage}>
        <svg className={styles.orbits} style={{'--orbit-angle': `${index * 6}deg`}}
          viewBox="0 0 600 500" aria-hidden="true">
          <ellipse cx="300" cy="248" rx="230" ry="222" strokeDasharray="4 7" />
          <ellipse cx="300" cy="248" rx="207" ry="200" />
          <ellipse cx="300" cy="248" rx="296" ry="131" transform="rotate(-23 300 248)" />
          <g fill="currentColor" stroke="none">
            <circle cx="70" cy="248" r="4" />
            <circle cx="373" cy="37" r="4" />
            <circle cx="158" cy="423" r="5" />
            <circle cx="556" cy="107" r="3" />
            <path d="M52 146q14 0 14-14 0 14 14 14-14 0-14 14 0-14-14-14M523 395q10 0 10-10 0 10 10 10-10 0-10 10 0-10-10-10"/>
          </g>
        </svg>
        <img className={styles.avatar} src={avatar} width="896" height="896" alt="" />
        {traits.map((trait) => (
          <button
            key={trait.id}
            type="button"
            className={`${styles.traitNode} ${styles[`trait_${trait.id}`]}`}
            aria-pressed={activeTrait === trait.id}
            aria-label={`${trait.title}：${trait.subtitle}`}
            onClick={() => setActiveTrait(trait.id)}>
            <Icon name={trait.id} />
          </button>
        ))}
      </div>
      <div className={styles.traitCard} aria-live="polite" aria-atomic="true">
        <div key={selected.id}>
          <strong>{selected.title}</strong>
          <span>{selected.subtitle}</span>
        </div>
      </div>
    </div>
  );
}
