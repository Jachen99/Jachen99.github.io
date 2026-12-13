import React, {useState} from 'react';
import Link from '@docusaurus/Link';
import {HtmlClassNameProvider, ThemeClassNames, translateTagsPageTitle} from '@docusaurus/theme-common';
import Layout from '@theme/Layout';
import SearchMetadata from '@theme/SearchMetadata';
import Icon from '@site/src/components/Home/Icon';
import Directory from '@site/src/components/Library/Directory';
import {groupTags} from '@site/src/components/Library/tagTopics.mjs';
import styles from '@site/src/components/Library/tagPages.module.css';

export default function BlogTagsListPage({tags}) {
  const title = translateTagsPageTitle();
  const [query, setQuery] = useState('');
  const groups = groupTags(tags, query);
  const count = groups.reduce((total, group) => total + group.items.length, 0);

  return (
    <HtmlClassNameProvider
      className={`${ThemeClassNames.wrapper.blogPages} ${ThemeClassNames.page.blogTagsListPage}`}>
      <Layout title={title}>
        <SearchMetadata tag="blog_tags_list" />
        <Directory title={title} summary={`${groups.length} 个主题 · ${count} 个标签`}
          count={count} query={query} onChange={setQuery}>
          <div className={styles.groups}>
            {groups.map(({name, icon, items}) => (
              <section key={name} className={styles.group} data-topic={icon}>
                <h2><span><Icon name={icon} size={20} /></span>{name}</h2>
                <ul>
                  {items.map(({permalink, label, count: posts}) => (
                    <li key={permalink}>
                      <Link to={permalink} aria-label={`${label}，${posts} 篇文章`}>
                        {label}<span>{posts}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
        </Directory>
      </Layout>
    </HtmlClassNameProvider>
  );
}
