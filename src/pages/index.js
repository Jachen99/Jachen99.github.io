import React from 'react';
import useBrokenLinks from '@docusaurus/useBrokenLinks';
import Layout from '@theme/Layout';
import {CurrentSection, homeSections, useCurrentSection} from '@site/src/components/Home/HomeNavigation';
import ProfileHero from '@site/src/components/Home/ProfileHero';
import CapabilityGrid from '@site/src/components/Home/CapabilityGrid';
import OfflineMode from '@site/src/components/Home/OfflineMode';
import SelectedNotes from '@site/src/components/Home/SelectedNotes';
import profile from '@site/src/data/profile.json';
import styles from './index.module.css';

function HomeLayout(props) {
  const current = useCurrentSection();
  return (
    <CurrentSection.Provider value={current}>
      <Layout {...props} />
    </CurrentSection.Provider>
  );
}

function SectionHeader({eyebrow, title, description}) {
  return (
    <div className={styles.sectionHeader}>
      <span className={styles.sectionEyebrow}>{eyebrow}</span>
      <h2 tabIndex={-1}>{title}</h2>
      {description && <p>{description}</p>}
    </div>
  );
}

export default function Home() {
  // Plain HTML section IDs aren't collected by Docusaurus during static rendering.
  const links = useBrokenLinks();
  for (const anchor of homeSections) {
    links.collectAnchor(anchor);
  }

  return (
    <HomeLayout description="季冠臣的个人数字名片：Java 后端、搜索、数据与 AI 工程能力，以及技术之外的生活。">
      <main className={styles.page}>
        <ProfileHero identity={profile.identity} stats={profile.stats} traits={profile.traits} />

        <section id="skills" className={styles.section}>
          <div className={styles.container}>
            <SectionHeader
              eyebrow="CAPABILITY MATRIX"
              title="我能解决什么问题"
              description="从 Java 服务到检索平台，关注系统如何稳定运行、持续演进。"
            />
            <CapabilityGrid capabilities={profile.capabilities} />
          </div>
        </section>

        <section id="human" className={`${styles.section} ${styles.softSection}`}>
          <div className={styles.container}>
            <SectionHeader
              eyebrow="OFFLINE MODE"
              title="代码之外的生活"
              description="保持好奇、保持运动，也保持对世界的感受力。"
            />
            <OfflineMode interests={profile.interests} />
          </div>
        </section>

        <section id="notes" className={styles.section}>
          <div className={styles.container}>
            <SectionHeader
              eyebrow="SELECTED NOTES"
              title="精选随笔"
              description="关于检索、系统性能和个人博客的实践记录。"
            />
            <SelectedNotes notes={profile.notes} spotlight={profile.spotlight} />
          </div>
        </section>
      </main>
    </HomeLayout>
  );
}
