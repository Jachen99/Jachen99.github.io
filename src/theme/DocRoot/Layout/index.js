import React from 'react';
import {useLocation} from '@docusaurus/router';
import {useWindowSize} from '@docusaurus/theme-common';
import {useDocsSidebar} from '@docusaurus/plugin-content-docs/client';
import BackToTopButton from '@theme/BackToTopButton';
import DocSidebarMobile from '@theme/DocSidebar/Mobile';
import styles from '@site/src/components/Reading/article.module.css';

export default function DocRootLayout({children}) {
  const sidebar = useDocsSidebar();
  const {pathname} = useLocation();
  const mobile = useWindowSize() === 'mobile';
  return (
    <>
      <BackToTopButton />
      {mobile && sidebar && <DocSidebarMobile sidebar={sidebar.items} path={pathname} />}
      <main className={styles.page}>{children}</main>
    </>
  );
}
