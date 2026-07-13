import React from 'react';
import Layout from '@theme/Layout';
import ProfileHero from '@site/src/components/Home/ProfileHero';
import CapabilityGrid from '@site/src/components/Home/CapabilityGrid';
import OfflineMode from '@site/src/components/Home/OfflineMode';
import SelectedNotes from '@site/src/components/Home/SelectedNotes';
import profile from '@site/src/data/profile.json';
import styles from './index.module.css';

function SectionHeader({eyebrow, title, description}) {
  return (
    <div className={styles.sectionHeader}>
      <span className={styles.sectionEyebrow}>{eyebrow}</span>
      <h2>{title}</h2>
      {description && <p>{description}</p>}
    </div>
  );
}

export default function Home() {
  return (
    <Layout
      title="季冠臣 · 个人数字名片"
      description="季冠臣的个人数字名片：Java 后端、搜索、数据与 AI 工程能力，以及技术之外的生活。">
      <main className={styles.page}>
        <ProfileHero identity={profile.identity} stats={profile.stats} traits={profile.traits} />

        <section id="skills" className={styles.section}>
          <div className={styles.container}>
            <SectionHeader
              eyebrow="CAPABILITY MATRIX"
              title="我能解决什么问题"
              description="比关键词更重要的，是把技术放回真实系统里，做出稳定、清晰、可持续演进的方案。"
            />
            <CapabilityGrid capabilities={profile.capabilities} />
          </div>
        </section>

        <section id="human" className={`${styles.section} ${styles.softSection}`}>
          <div className={styles.container}>
            <SectionHeader
              eyebrow="OFFLINE MODE"
              title="技术之外，也是一个鲜活的人"
              description="保持好奇、保持运动，也保持对世界的感受力。"
            />
            <OfflineMode interests={profile.interests} />
          </div>
        </section>

        <section id="notes" className={styles.section}>
          <div className={styles.container}>
            <SectionHeader
              eyebrow="SELECTED NOTES"
              title="一些认真写下的东西"
              description="博客还在，只是不再喧宾夺主。这里保留几篇最能代表我思考方式的文章。"
            />
            <SelectedNotes notes={profile.notes} />
          </div>
        </section>
      </main>
    </Layout>
  );
}
