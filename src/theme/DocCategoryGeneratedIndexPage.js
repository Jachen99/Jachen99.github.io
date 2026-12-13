import React from 'react';
import {PageMetadata} from '@docusaurus/theme-common';
import {useCurrentSidebarCategory} from '@docusaurus/plugin-content-docs/client';
import useBaseUrl from '@docusaurus/useBaseUrl';
import DocPaginator from '@theme/DocPaginator';
import DocVersionBadge from '@theme/DocVersionBadge';
import DocVersionBanner from '@theme/DocVersionBanner';
import DocumentLibrary from '@site/src/components/Docs/DocumentLibrary';
import reading from '@site/src/components/Reading/article.module.css';

export default function DocCategoryGeneratedIndexPage({categoryGeneratedIndex: index}) {
  const category = useCurrentSidebarCategory();
  return (
    <>
      <PageMetadata title={index.title} description={index.description}
        keywords={index.keywords} image={useBaseUrl(index.image)} />
      <DocVersionBanner />
      <DocVersionBadge />
      <DocumentLibrary key={category.href} category={category} description={index.description} />
      <footer className={reading.primary}>
        <DocPaginator previous={index.navigation.previous} next={index.navigation.next} />
      </footer>
    </>
  );
}
