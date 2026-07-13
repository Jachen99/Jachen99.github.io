import React, {useState} from 'react';
import styles from './home.module.css';

export default function DigitalAvatar({traits, role}) {
  const [activeTrait, setActiveTrait] = useState(traits[0].id);
  const selected = traits.find((trait) => trait.id === activeTrait) || traits[0];

  return (
    <div className={styles.avatarPanel} aria-label="可交互的个人能力角色图">
      <div className={styles.avatarTopline}>
        <span>DIGITAL SELF / V1.0</span>
        <span className={styles.liveDot}>ONLINE</span>
      </div>
      <div className={styles.avatarStage}>
        <div className={styles.orbitOne} aria-hidden="true" />
        <div className={styles.orbitTwo} aria-hidden="true" />
        <div className={styles.sparkles} aria-hidden="true"><i>✦</i><i>+</i><i>✧</i><i>·</i></div>
        <div className={styles.boy} aria-hidden="true">
          <div className={styles.boyShadow} />
          <div className={styles.legLeft}><b /></div>
          <div className={styles.legRight}><b /></div>
          <div className={styles.body}>
            <div className={styles.hood} />
            <span className={styles.chestMark}>J</span>
            <div className={styles.armLeft}><b /></div>
            <div className={styles.armRight}><b /></div>
          </div>
          <div className={styles.neck} />
          <div className={styles.head}>
            <span className={styles.earLeft} /><span className={styles.earRight} />
            <div className={styles.hair}><i /><i /><i /><i /></div>
            <span className={styles.browLeft} /><span className={styles.browRight} />
            <span className={styles.eyeLeft} /><span className={styles.eyeRight} />
            <span className={styles.blushLeft} /><span className={styles.blushRight} />
            <span className={styles.mouth} />
          </div>
        </div>

        {traits.map((trait) => (
          <button
            key={trait.id}
            type="button"
            className={`${styles.traitNode} ${styles[`trait_${trait.id}`]}`}
            aria-pressed={activeTrait === trait.id}
            aria-label={`${trait.title}：${trait.subtitle}`}
            onClick={() => setActiveTrait(trait.id)}>
            <span>{trait.symbol}</span>
          </button>
        ))}

        <div className={styles.traitCard} aria-live="polite">
          <small>ABILITY NODE / {selected.index}</small>
          <strong>{selected.title}</strong>
          <span>{selected.subtitle}</span>
        </div>
      </div>
      <div className={styles.avatarFooter}>
        <span>{role}</span>
        <span>点击节点认识我</span>
      </div>
    </div>
  );
}
