import React from 'react';
import Link from '@docusaurus/Link';
import {HtmlClassNameProvider, ThemeClassNames} from '@docusaurus/theme-common';
import {useBlogTagsPostsPageTitle} from '@docusaurus/theme-common/internal';
import Layout from '@theme/Layout';
import BlogListPaginator from '@theme/BlogListPaginator';
import SearchMetadata from '@theme/SearchMetadata';
import Unlisted from '@theme/ContentVisibility/Unlisted';
import {ArticleCards, useArticleCounts} from '@site/src/components/Library/Library';
import {catalog} from '@site/src/components/Library/SearchControls';
import styles from '@site/src/components/Library/tagPages.module.css';
import {replacements} from '@site/src/components/Library/legacyPosts';
import {tagLabel} from '@site/src/components/Library/tagTopics.mjs';

const articles = new Map(catalog.map(article => [article.href.replace(/\/$/, ''), article]));

export default function BlogTagsPostsPage({items, tag, listMetadata}) {
  // Two different tag URLs may share a label. Keep Docusaurus's grouping and order.
  const links = new Set(items.map(({content}) => {
    const href = content.metadata.permalink.replace(/\/$/, '');
    return replacements[href] ?? href;
  }));
  const {counts} = useArticleCounts();
  const posts = [...links].map(href => articles.get(href)).filter(Boolean);
  const count = listMetadata.totalPages > 1 ? tag.count : posts.length;
  const label = tagLabel(tag);
  const title = useBlogTagsPostsPageTitle({...tag, count, label});

  return (
    <HtmlClassNameProvider
      className={`${ThemeClassNames.wrapper.blogPages} ${ThemeClassNames.page.blogTagPostListPage}`}>
      <Layout title={title} description={tag.description}>
        <SearchMetadata tag="blog_tags_posts" />
        <main className={styles.page}>
          {tag.unlisted && <Unlisted />}
          <nav className={styles.nav} aria-label="标签导航">
            <Link className={styles.back} to={tag.allTagsPath}>← 全部标签</Link>
            <Link to="/blog">博客库</Link>
          </nav>
          <header>
            <div className={styles.titleRow}>
              <h1>#{label}</h1>
              <span>{count} 篇文章</span>
            </div>
          </header>
          <div className={styles.results}>
            <ArticleCards articles={posts} counts={counts} />
          </div>
          {!posts.length && <p>本页暂无可阅读的文章。</p>}
          <BlogListPaginator metadata={listMetadata} />
        </main>
      </Layout>
    </HtmlClassNameProvider>
  );
}
