import React from 'react';
import Link from '@docusaurus/Link';
import {useBlogPost} from '@docusaurus/plugin-content-blog/client';
import Content from '@theme-original/BlogPostItem/Content';
import Reader from '@site/src/components/Reading/Reader';
import {replacements} from '@site/src/components/Library/legacyPosts';

export default function BlogPostContent({contents, ...props}) {
  const {isBlogPostPage, metadata} = useBlogPost();
  if (!isBlogPostPage) return <Content {...props} />;

  const target = replacements[metadata.permalink.replace(/\/$/, '')];
  if (target) {
    return (
      <>
        <p>这篇文章已整理到新地址。<Link to={target}>阅读完整文章</Link></p>
        <Content {...props} />
      </>
    );
  }

  return (
    <Reader key={metadata.permalink} permalink={metadata.permalink} contents={contents}>
      <Content {...props} />
    </Reader>
  );
}
