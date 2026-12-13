import React, {useEffect, useState} from 'react';
import Link from '@docusaurus/Link';
import Icon from '../Home/Icon';
import {useStatistics} from './Statistics';
import {likeArticle} from './api';
import {keys, randomId} from './storage.mjs';
import styles from './visitors.module.css';

export function Views() {
  const {stats} = useStatistics();
  if (!stats) return null;
  return <span className={styles.views}><Icon name="vision" size={15} />{stats.views} 次阅读</span>;
}

function Like({path, initial}) {
  const key = keys.like + path;
  const [liked, setLiked] = useState(false);
  const [count, setCount] = useState(initial);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    function sync() {
      try { setLiked(localStorage.getItem(key)?.endsWith('/1') || false); }
      catch { /* Show feedback on the first attempt. */ }
    }
    sync();
    window.addEventListener('storage', sync);
    return () => window.removeEventListener('storage', sync);
  }, [key]);

  async function like() {
    if (saving) return;
    setSaving(true);
    setError('');
    try {
      let actor = localStorage.getItem(key)?.split('/')[0];
      if (!/^[a-f0-9]{32}$/.test(actor)) actor = randomId();
      // Persist the key before sending. Retrying the same desired state is safe.
      localStorage.setItem(key, actor + (liked ? '/1' : '/0'));
      const next = await likeArticle(path, actor, !liked).catch(err => {
        setError(err.message);
        return null;
      });
      if (next) {
        setLiked(next.liked);
        setCount(next.likes);
        localStorage.setItem(key, actor + (next.liked ? '/1' : '/0'));
      }
    } catch { setError('当前浏览器无法保存点赞，请检查网站存储权限或剩余空间。'); }
    finally { setSaving(false); }
  }

  return <>
    <button type="button" className={styles.like} aria-label="点赞" aria-pressed={liked}
      disabled={saving} aria-busy={saving} onClick={like}>
      <Icon name="core" size={17} />{liked ? '已赞' : '点赞'} <span>{count}</span>
    </button>
    {error && <small role="alert">{error}</small>}
  </>;
}

export function ArticleActions({path}) {
  const {active, stats, failed, retry} = useStatistics();
  if (!active) return null;
  return (
    <div className={styles.actions} role="group" aria-label="文章互动">
      {stats && <Like path={path} initial={stats.likes} />}
      {failed && <button type="button" onClick={retry}>重试加载点赞</button>}
      <span className={styles.shortcuts}><Link to="/guestbook">留言板</Link></span>
    </div>
  );
}
