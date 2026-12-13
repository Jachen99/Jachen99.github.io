import React from 'react';
import Library from '@site/src/components/Library/Library';

export default function BlogListPage({metadata}) {
  return <Library initialPage={metadata.page} pageSize={metadata.postsPerPage} />;
}
