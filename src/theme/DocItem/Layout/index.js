import React from 'react';
import Link from '@docusaurus/Link';
import {useLocation} from '@docusaurus/router';
import {useDoc, useDocsSidebar, useSidebarBreadcrumbs} from '@docusaurus/plugin-content-docs/client';
import {ThemeClassNames} from '@docusaurus/theme-common';
import ContentVisibility from '@theme/ContentVisibility';
import DocVersionBanner from '@theme/DocVersionBanner';
import DocVersionBadge from '@theme/DocVersionBadge';
import DocItemFooter from '@theme/DocItem/Footer';
import DocItemPaginator from '@theme/DocItem/Paginator';
import DocSidebarItems from '@theme/DocSidebarItems';
import MDXContent from '@theme/MDXContent';
import TOCItems from '@theme/TOCItems';
import DocNav, {topicLabel} from '@site/src/components/Docs/DocNav';
import Icon from '@site/src/components/Home/Icon';
import Reader, {useReaderContents} from '@site/src/components/Reading/Reader';
import styles from '@site/src/components/Reading/article.module.css';
import docs from '@site/src/components/Docs/docs.module.css';

function ReadingNav({contents}) {
  const sidebar = useDocsSidebar();
  const {pathname} = useLocation();
  const tree = sidebar && (
    <nav className="menu" aria-label="全部文档">
      <ul className="menu__list">
        <DocSidebarItems items={sidebar.items} activePath={pathname} level={1} />
      </ul>
    </nav>
  );
  if (!tree && !contents) return null;
  return (
    <aside className={styles.side + ' ' + docs.sidebar} aria-label="阅读导航">
      {contents ? (
        <>
          <nav className={styles.contents} aria-label="文档目录">
            <h2>文档目录</h2>
            <TOCItems {...contents} linkClassName="table-of-contents__link toc-highlight"
              linkActiveClassName="table-of-contents__link--active" />
          </nav>
          {tree && <details><summary>全部文档</summary>{tree}</details>}
        </>
      ) : <><h2>全部文档</h2>{tree}</>}
    </aside>
  );
}

export default function DocItemLayout({children}) {
  const doc = useDoc();
  const {metadata, frontMatter, contentTitle} = doc;
  const contents = useReaderContents(doc);
  const topic = useSidebarBreadcrumbs()?.filter(item => item.type === 'category').pop();
  const showTitle = !frontMatter.hide_title && contentTitle === undefined;
  if (frontMatter.slug === '/') return <MDXContent>{children}</MDXContent>;

  return (
    <>
      <DocNav />
      <ContentVisibility metadata={metadata} />
      <DocVersionBanner />
      <DocVersionBadge />
      <article className={styles.article}>
        {showTitle && (
          <header className={styles.cover + ' ' + docs.cover}>
            <Link to={topic?.href || '/docs/'} className={styles.category}>
              <Icon name="engineering" size={17} />
              {topic?.href ? topicLabel(topic.label) : '文档库'}
            </Link>
            <h1>{metadata.title}</h1>
          </header>
        )}
        <div className={styles.columns}>
          <div className={styles.primary}>
            <div className={styles.paper + ' ' + docs.paper}>
              <Reader key={metadata.permalink} permalink={metadata.permalink} kind="文档" contents={contents}>
                <div className={ThemeClassNames.docs.docMarkdown + ' markdown'}>
                  <MDXContent>{children}</MDXContent>
                </div>
              </Reader>
              <DocItemFooter />
            </div>
            <DocItemPaginator />
          </div>
          <ReadingNav contents={contents} />
        </div>
      </article>
    </>
  );
}
