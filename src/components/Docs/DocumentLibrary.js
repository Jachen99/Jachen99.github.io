import React, {useRef, useState} from 'react';
import Link from '@docusaurus/Link';
import useIsBrowser from '@docusaurus/useIsBrowser';
import {useDocsSidebar} from '@docusaurus/plugin-content-docs/client';
import Icon from '../Home/Icon';
import {Highlight, SearchField} from '../Library/SearchControls';
import {words} from '../Library/search.mjs';
import directory from '../Library/tagPages.module.css';
import DocNav, {topicLabel} from './DocNav';
import styles from './docs.module.css';

// Only the visible document links already in the Docusaurus sidebar belong here.
// The blog search index and the document bodies are deliberately out of scope.
function groupsFrom(items, rootLabel = '更多文档') {
  const groups = [];
  const loose = [];
  for (const item of items) {
    if (item.type === 'category') {
      const label = topicLabel(item.label);
      const entries = groupsFrom(item.items, label).flatMap(group => group.entries);
      if (entries.length) groups.push({label, href: item.href, entries});
    } else if (item.type === 'link' && item.docId && !item.unlisted && !/^\/docs\/?$/.test(item.href)) {
      loose.push(item);
    }
  }
  if (loose.length) groups.push({label: rootLabel, entries: loose});
  return groups;
}

function DocLinks({entries, query}) {
  return (
    <ul className={styles.list}>
      {entries.map(({href, label}) => (
        <li key={href}>
          <Link to={href} data-doc-link="">
            <svg width="17" height="19" viewBox="0 0 18 20" aria-hidden="true"
              fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" strokeLinecap="round">
              <path d="M3 3q0-1 1-1h6l5 5v10q0 1-1 1H4q-1 0-1-1zM10 2v5h5M6 10h6m-6 4h4" />
            </svg>
            <span><Highlight text={label} query={query} /></span>
            <span aria-hidden="true" className={styles.arrow}>→</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

const icons = {'开源项目': 'build', '多点健康': 'core', '更多文档': 'engineering'};

function Group({group, query}) {
  const icon = icons[group.label] || 'vision';
  const name = <Highlight text={group.label} query={query} />;
  return (
    <section className={styles.group} data-icon={icon}>
      <h2>
        <span className={styles.icon}><Icon name={icon} size={20} /></span>
        {group.href ? (
          <Link to={group.href}>{name}<span aria-hidden="true"> ↗</span></Link>
        ) : name}
        <span className={styles.count}>{group.entries.length} 篇</span>
      </h2>
      <DocLinks entries={group.entries} query={query} />
    </section>
  );
}

function Description({text}) {
  if (!text) return null;
  return (
    <p className={styles.note}>
      {text.split(/(https?:\/\/[^\s]+)/g).map((part, index) => index % 2
        ? <a key={index} href={part} target="_blank" rel="noopener noreferrer">{part}</a> : part)}
    </p>
  );
}

export default function DocumentLibrary({category, description}) {
  const sidebar = useDocsSidebar();
  const ready = useIsBrowser();
  const [query, setQuery] = useState('');
  const input = useRef(null);
  const groups = groupsFrom(category ? [category] : sidebar?.items ?? []);
  const terms = words(query);
  const matches = groups.map(group => ({
    ...group,
    entries: group.entries.filter(entry => {
      const title = (group.label + ' ' + entry.label).toLowerCase();
      return terms.every(term => title.includes(term));
    }),
  })).filter(group => group.entries.length);
  const count = matches.reduce((sum, group) => sum + group.entries.length, 0);
  const topics = groups.filter(group => group.href).length;

  return (
    <>
      <DocNav home={!category} />
      <header className={directory.hero + ' ' + styles.banner}>
        <div className={directory.titleRow}>
          <h1>{category ? topicLabel(category.label) : '文档库'}</h1>
          <span role="status">
            {terms.length ? '匹配 ' : !category && topics ? topics + ' 个专题 · ' : '共 '}{count} 篇文档
          </span>
        </div>
        {ready && (
          <div className={directory.search}>
            <SearchField label="搜索文档" placeholder={category ? '在当前专题中查找' : '搜索文档标题或专题'}
              inputRef={input} value={query} onChange={setQuery} onKeyDown={event => {
                if (event.key === 'Escape' && !event.nativeEvent.isComposing) setQuery('');
              }} />
          </div>
        )}
      </header>
      <Description text={description} />
      {!count ? (
        <div className={directory.empty + ' ' + styles.empty}>
          <p>没有找到匹配的文档</p>
          {ready && <button type="button" onClick={() => {
            setQuery('');
            input.current.focus();
          }}>查看全部文档</button>}
        </div>
      ) : category ? (
        <div className={styles.cards}><DocLinks entries={matches[0].entries} query={query} /></div>
      ) : (
        <div className={styles.groups}>
          {matches.map(group => <Group key={group.href || group.label} group={group} query={query} />)}
        </div>
      )}
    </>
  );
}
