import React, {useEffect, useRef, useState} from 'react';
import Head from '@docusaurus/Head';
import Link from '@docusaurus/Link';
import useIsBrowser from '@docusaurus/useIsBrowser';
import Layout from '@theme/Layout';
import {getMessages, postMessage, visitorEnabled} from '@site/src/components/Visitors/api';
import directory from '@site/src/components/Library/tagPages.module.css';
import reading from '@site/src/components/Reading/article.module.css';
import styles from '@site/src/components/Visitors/guestbook.module.css';

const pageSize = 10;
const date = new Intl.DateTimeFormat('zh-CN', {timeZone: 'Asia/Shanghai', dateStyle: 'medium'});

function Composer() {
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');

  async function submit(event) {
    event.preventDefault();
    if (sending) return;
    const form = event.currentTarget;
    const name = form.elements.nickname.value.trim();
    if (!name || !text.trim()) {
      setError(!name ? '请填写昵称。' : '请填写留言内容。');
      (name ? form.elements.message : form.elements.nickname).focus();
      return;
    }
    setSending(true);
    setError('');
    try {
      await postMessage({name, text: text.trim()});
      form.reset();
      setText('');
      setSent(true);
    } catch (err) {
      setError(err.message || '提交失败，请稍后重试。');
    } finally {
      setSending(false);
    }
  }

  return (
    <form className={styles.panel + ' ' + styles.composer} aria-labelledby="write-title"
      onSubmit={submit} onChange={() => { setError(''); setSent(false); }}>
      <h2 id="write-title">写留言</h2>
      <p id="review-notice">昵称和留言审核通过后会公开。请勿填写联系方式或其他私人信息。</p>
      <label htmlFor="guest-name">昵称</label>
      <input id="guest-name" name="nickname" placeholder="怎么称呼你？" maxLength={20}
        autoComplete="off" required readOnly={sending} aria-describedby="review-notice" />
      <div className={styles.label}>
        <label htmlFor="guest-text">留言内容</label>
        <span id="message-count">{text.length} / 500</span>
      </div>
      <textarea id="guest-text" name="message" rows={5} maxLength={500} value={text}
        onChange={event => setText(event.target.value)} required readOnly={sending}
        aria-describedby="review-notice message-count" placeholder="想说点什么？" />
      <button className={styles.submit} type="submit" disabled={sending}>{sending ? '提交中…' : '提交留言'}</button>
      {error && <p className={styles.error} role="alert">{error}</p>}
      {sent && <p className={styles.success} role="status">留言已提交，等待站长审核。通过后可刷新查看。</p>}
    </form>
  );
}

function Message({item}) {
  return (
    <article className={styles.message}>
      <header>
        <span aria-hidden="true">{Array.from(item.name)[0]}</span>
        <strong><bdi>{item.name}</bdi></strong>
        <time dateTime={item.createdAt}>{date.format(new Date(item.createdAt))}</time>
      </header>
      <p dir="auto">{item.text}</p>
      {item.reply && <div className={styles.reply}>
        <strong>站长回复</strong>
        <p dir="auto">{item.reply}</p>
      </div>}
    </article>
  );
}

function Messages() {
  const [page, setPage] = useState(1);
  const [refresh, setRefresh] = useState(0);
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const list = useRef(null);

  useEffect(() => {
    const request = new AbortController();
    setError('');
    setData(null);
    getMessages((page - 1) * pageSize, pageSize, request.signal).then(result => {
      if (request.signal.aborted) return;
      // A moderator may have removed the last item while we were paging.
      const last = Math.max(1, Math.ceil(result.total / pageSize));
      if (page > last) setPage(last);
      else setData(result);
    }).catch(err => {
      if (!request.signal.aborted) setError(err.message || '暂时无法读取留言。');
    });
    return () => request.abort();
  }, [page, refresh]);

  function changePage(next) {
    setPage(next);
    list.current.focus({preventScroll: true});
    list.current.scrollIntoView({block: 'start'});
  }

  const pages = data && Math.ceil(data.total / pageSize);
  const loading = !error && !data;
  return (
    <section ref={list} tabIndex={-1} aria-label="公开留言" className={styles.panel + ' ' + styles.list}>
      <div className={styles.heading}>
        <h2>公开留言{data && <span>{data.total} 条</span>}</h2>
        <button type="button" disabled={loading} onClick={() => {
          if (page > 1) setPage(1);
          else setRefresh(value => value + 1);
        }}>刷新留言</button>
      </div>
      {loading && <p className={styles.notice} role="status">正在读取留言…</p>}
      {error && <div className={styles.notice}>
        <p role="alert">{error}</p>
        <button type="button" onClick={() => setRefresh(value => value + 1)}>重试</button>
      </div>}
      {data && !data.total && <div className={styles.notice} role="status">
        <svg width="46" height="46" aria-hidden="true" viewBox="0 0 48 48" fill="none"
          stroke="currentColor" strokeWidth="2.4" strokeLinejoin="round" strokeLinecap="round">
          <path d="M7 14a6 6 0 0 1 6-6h22a6 6 0 0 1 6 6v15a6 6 0 0 1-6 6H22l-10 7v-7a6 6 0 0 1-5-6z" />
          <path d="M16 18h16m-16 8h9" />
        </svg>
        <strong>还没有公开留言</strong>
        <p>欢迎分享你的第一个想法。</p>
      </div>}
      {data?.items.map(item => <Message key={item.id} item={item} />)}
      {pages > 1 && <nav className={styles.pager} aria-label="留言分页">
        <button type="button" disabled={page === 1} onClick={() => changePage(page - 1)}>上一页</button>
        <span>第 {page} / {pages} 页</span>
        <button type="button" disabled={page === pages} onClick={() => changePage(page + 1)}>下一页</button>
      </nav>}
    </section>
  );
}

export default function Guestbook() {
  const ready = useIsBrowser();
  return (
    <Layout title="留言板" description="分享阅读感受，留下建议，或告诉我你想读的主题。">
      <Head><meta name="robots" content="noindex, nofollow" /></Head>
      <main className={reading.page}>
        <nav className={directory.nav + ' ' + reading.links} aria-label="留言板导航">
          <Link to="/" className={directory.back}>← 首页</Link>
          <Link to="/blog">博客库</Link>
        </nav>
        <header className={directory.hero + ' ' + styles.banner}>
          <div className={directory.titleRow}><h1>留言板</h1></div>
          <p>读到了什么有趣的内容？也欢迎告诉我你想看的主题。</p>
        </header>
        {!ready ? <noscript><p>请启用 JavaScript 后查看和提交留言。</p></noscript> :
          visitorEnabled() ? <div className={styles.layout}><Composer /><Messages /></div> :
          <p className={styles.notice}>留言暂未开放，你可以先去<Link to="/blog">博客库</Link>看看。</p>}
      </main>
    </Layout>
  );
}
