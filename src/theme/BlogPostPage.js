import {ArticleActions, Views} from '@site/src/components/Visitors/ArticleActions';
import React from 'react';
import Link from '@docusaurus/Link';
import {BlogPostProvider, useBlogPost} from '@docusaurus/plugin-content-blog/client';
import {HtmlClassNameProvider, ThemeClassNames} from '@docusaurus/theme-common';
import Layout from '@theme/Layout';
import BlogPostPageMetadata from '@theme/BlogPostPage/Metadata';
import BlogPostPageStructuredData from '@theme/BlogPostPage/StructuredData';
import BlogPostAuthors from '@theme/BlogPostItem/Header/Authors';
import BlogPostContent from '@theme/BlogPostItem/Content';
import BlogPostPaginator from '@theme/BlogPostPaginator';
import ContentVisibility from '@theme/ContentVisibility';
import EditMetaRow from '@theme/EditMetaRow';
import {useReaderContents} from '@site/src/components/Reading/Reader';
import TOCItems from '@theme/TOCItems';
import {catalog} from '@site/src/components/Library/SearchControls';
import {tagLabel} from '@site/src/components/Library/tagTopics.mjs';
import styles from '@site/src/components/Reading/article.module.css';
import nav from '@site/src/components/Library/tagPages.module.css';

// A few older posts put CJK labels directly against the next word. CommonMark
// treats their ** as plain text. Hide only paired delimiters when displaying
// those labels, so the source and the existing text index remain unchanged.
function Paragraph({children, ...props}) {
  const [start, ...rest] = React.Children.toArray(children);
  const label = typeof start === 'string' && start.match(/^\*\*([^*\n]{1,16}：)\*\*(?=\S)/);
  if (!label) return <p {...props}>{children}</p>;
  return (
    <p {...props}>
      <span hidden>**</span><strong>{label[1]}</strong><span hidden>**</span>
      {start.slice(label[0].length)}{rest}
    </p>
  );
}

const articleComponents = {p: Paragraph};

function Header({post}) {
  const {metadata} = useBlogPost();
  const date = metadata.date.slice(0, 10);
  return (
    <header className={styles.cover}>
      {post && (
        <Link className={styles.category} to={'/blog?category=' + encodeURIComponent(post.category)}>
          <svg aria-hidden="true" viewBox="0 0 18 18" width="16" height="16" fill="none"
            stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round">
            <path d="M2 4h5l2 2h7v8H2z" />
          </svg>
          {post.category}
        </Link>
      )}
      <h1>{metadata.title}</h1>
      <div className={styles.metadata}>
        <BlogPostAuthors className={styles.authors} />
        <div className={styles.details}>
          <time dateTime={metadata.date}>{date}</time>
          {post && <span>约 {post.minutes} 分钟</span>}
          {post && <Views />}
        </div>
      </div>
      {post && <ArticleActions key={post.href} path={post.href} />}
    </header>
  );
}

function Sidebar({post, contents}) {
  const recent = catalog.filter(item => item.href !== post.href).slice(0, 5);
  const latest = (
    <nav aria-label="近期文章" className={styles.recent}>
      {recent.map(item => <Link key={item.href} to={item.href}>{item.title}</Link>)}
    </nav>
  );
  return (
    <aside className={styles.side} aria-label="阅读导航">
      {contents ? (
        <>
          <nav aria-label="文章目录" className={styles.contents}>
            <h2>文章目录</h2>
            <TOCItems {...contents} linkClassName="table-of-contents__link toc-highlight"
              linkActiveClassName="table-of-contents__link--active" />
          </nav>
          <details><summary>近期文章</summary>{latest}</details>
        </>
      ) : <><h2>近期文章</h2>{latest}</>}
    </aside>
  );
}

function Footer() {
  const {metadata: {tags, editUrl, lastUpdatedAt, lastUpdatedBy}} = useBlogPost();
  return (
    <footer className={styles.end}>
      {tags.length > 0 && <nav aria-label="文章标签">
        {tags.map(tag => <Link key={tag.permalink} to={tag.permalink}>#{tagLabel(tag)}</Link>)}
      </nav>}
      {(editUrl || lastUpdatedAt || lastUpdatedBy) &&
        <EditMetaRow editUrl={editUrl} lastUpdatedAt={lastUpdatedAt} lastUpdatedBy={lastUpdatedBy} />}
    </footer>
  );
}

function Post({children}) {
  const postData = useBlogPost();
  const {metadata} = postData;
  const contents = useReaderContents(postData);
  // Use the same ordering and visibility as the archive, skipping legacy placeholders.
  const index = catalog.findIndex(item => item.href === metadata.permalink);
  const post = catalog[index];
  const adjacent = item => item && {title: item.title, permalink: item.href};

  return (
    <main className={styles.page}>
      <nav className={`${nav.nav} ${styles.links}`} aria-label="文章导航">
        <Link className={nav.back} to="/blog">← 博客库</Link>
        <a href="/blog/tags/">标签</a>
        <Link to="/blog/archive">文章归档</Link>
      </nav>
      <ContentVisibility metadata={metadata} />
      <article className={styles.article}>
        <Header post={post} />
        <div className={styles.columns}>
          <div className={styles.primary}>
            <div className={styles.paper}>
              <BlogPostContent contents={contents}>{children}</BlogPostContent>
              <Footer />
            </div>
            {post && catalog.length > 1 && (
              <BlogPostPaginator prevItem={adjacent(catalog[index - 1])} nextItem={adjacent(catalog[index + 1])} />
            )}
          </div>
          {post && <Sidebar post={post} contents={contents} />}
        </div>
      </article>
    </main>
  );
}

export default function BlogPostPage({content: Content}) {
  return (
    <BlogPostProvider content={Content} isBlogPostPage>
      <HtmlClassNameProvider className={`${ThemeClassNames.wrapper.blogPages} ${ThemeClassNames.page.blogPostPage}`}>
        <BlogPostPageMetadata />
        <BlogPostPageStructuredData />
        <Layout>
          <Post><Content components={articleComponents} /></Post>
        </Layout>
      </HtmlClassNameProvider>
    </BlogPostProvider>
  );
}
