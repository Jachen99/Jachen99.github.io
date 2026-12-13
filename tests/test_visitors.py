"""Run with python3 -B -m unittest discover -s tests -p test_visitors.py."""
import http.client
import json
import subprocess
import sys
import tempfile
import threading
import unittest
from concurrent.futures import ThreadPoolExecutor
from contextlib import nullcontext
from datetime import datetime
from pathlib import Path
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'scripts'))
from visitors import ApiError, PublicRoutes, Store, make_server


class VisitorTests(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name)
        self.store = Store(self.root / 'test.sqlite3')
        self.article = '/blog/example'
        self.visitor = 'a' * 32

    def test_daily_visitors_and_page_cooldown(self):
        now = int(datetime.fromisoformat('2026-01-01T23:00:00+08:00').timestamp())
        self.assertEqual(self.store.stats(self.article, now=now), dict(historicalViews=0, today=0, total=0, views=0, likes=0))
        self.store.visit(self.article, self.visitor, now=now)
        self.store.visit('/', self.visitor, now=now)
        same = self.store.visit(self.article, self.visitor, now=now + 1799)
        self.assertEqual(same, dict(historicalViews=0, today=1, total=2, views=1, likes=0))
        self.store.visit(self.article, self.visitor, now=now + 1800)
        other = self.store.visit(self.article, 'b' * 32, now=now + 3599)
        self.assertEqual(other, dict(historicalViews=0, today=2, total=4, views=3, likes=0))
        self.assertEqual(self.store.stats(now=now + 3600)['today'], 0)
        midnight = self.store.visit(self.article, 'b' * 32, now=now + 3600)
        self.assertEqual(midnight, dict(historicalViews=0, today=1, total=5, views=4, likes=0))
        self.assertNotIn(self.visitor.encode(), self.store.path.read_bytes())
        with self.store.connect() as db:
            self.assertEqual([r[0] for r in db.execute('SELECT day FROM seen')], ['2026-01-02'])

    def test_initialize_total_does_not_reset_other_metrics_or_repeat_on_restart(self):
        script = Path(__file__).resolve().parents[1] / 'scripts/visitors.py'
        cmd = [sys.executable, '-B', script, '--db', self.store.path, 'init-total', '0']
        self.store.visit(self.article, self.visitor)
        self.store.like(self.article, self.visitor, True)
        self.store.submit('测试', '保留这条合成留言')
        self.assertTrue(json.loads(subprocess.check_output(cmd))['initialized'])
        self.assertEqual(self.store.stats(self.article), dict(historicalViews=0, today=1, total=0, views=1, likes=1))
        self.assertEqual(self.store.messages(public=False)['total'], 1)
        self.assertEqual(self.store.visit(self.article, self.visitor)['total'], 0)
        self.assertEqual(self.store.visit('/', self.visitor)['total'], 1)
        self.assertFalse(json.loads(subprocess.check_output(cmd))['initialized'])
        self.assertEqual(Store(self.store.path).stats(self.article),
                         dict(historicalViews=0, today=1, total=1, views=1, likes=1))

    def test_initialize_total_accepts_only_nonnegative_integers(self):
        for invalid in (True, -1, '200', 1.2, 2 ** 53):
            with self.assertRaises(ApiError):
                self.store.init_total(invalid)
        self.assertTrue(self.store.init_total(120)['initialized'])
        self.assertEqual(self.store.stats()['total'], 120)
        self.assertEqual(self.store.visit('/', self.visitor)['total'], 121)

    def catalog(self, entries):
        folder = self.root / '.docusaurus/blog-catalog/default'
        folder.mkdir(parents=True, exist_ok=True)
        (folder / 'catalog.json').write_text(json.dumps(entries))
        for path in ['/', *(entry['href'] for entry in entries)]:
            page = self.root / 'build' / path.lstrip('/')
            page.mkdir(parents=True, exist_ok=True)
            (page / 'index.html').touch()
        return PublicRoutes(self.root)

    def test_article_estimates_are_weighted_exact_and_permanent(self):
        # 9, 4 and 1 inclusive days have weights 3, 2 and 1. The last unit
        # goes to the largest fractional remainder. A later post gets nothing.
        items = [{'href': '/blog/' + key, 'date': '2026-12-' + date}
                 for key, date in [('a','05'), ('b','10'), ('c','13'), ('d','14')]]
        routes = self.catalog(items)
        self.store.init_total(100)
        self.store.visit('/blog/b', self.visitor)
        self.store.like('/blog/b', self.visitor, True)
        before = self.store.stats()
        preview = self.store.init_articles(routes, '2026-12-13', dry_run=True)
        self.assertFalse(preview['initialized'])
        self.assertEqual(preview['total'], 100)
        self.assertEqual(self.store.stats('/blog/b')['views'], 1)
        result = self.store.init_articles(routes, '2026-12-13')
        self.assertTrue(result['initialized'])
        self.assertEqual(result['articles'], 3)
        self.assertEqual(self.store.stats(), before)
        for suffix, expected in [('a',50), ('b',33), ('c',17), ('d',0)]:
            self.assertEqual(self.store.stats('/blog/'+suffix)['historicalViews'], expected)
        self.assertEqual(self.store.stats('/blog/b'),
                         dict(today=1, total=101, views=34, historicalViews=33, likes=1))
        self.assertEqual(self.store.visit('/blog/b', self.visitor)['views'], 34)
        self.assertEqual(self.store.visit('/blog/b', 'f'*32)['views'], 35)
        self.assertEqual(self.store.stats()['total'], 102)
        restarted = Store(self.store.path)
        self.assertFalse(restarted.init_articles(routes, '2027-01-01')['initialized'])
        self.assertEqual(restarted.stats('/blog/b')['views'], 35)
        self.assertEqual(restarted.stats('/blog/d')['historicalViews'], 0)
        self.assertEqual(restarted.stats('/')['historicalViews'], 0)

    def test_article_estimates_break_ties_by_date_then_path(self):
        items = [{'href': '/blog/'+key, 'date': '2026-12-13'} for key in 'cba']
        self.store.init_total(10)
        self.store.init_articles(self.catalog(items), '2026-12-13')
        self.assertEqual([self.store.stats('/blog/'+k)['views'] for k in 'abc'], [4,3,3])

    def test_article_estimates_fail_closed_before_any_partial_write(self):
        item = {'href': self.article, 'date': '2026-12-12'}
        routes = self.catalog([item])
        with self.assertRaises(ApiError):
            self.store.init_articles(routes, '2026-12-13')
        self.store.init_total(20)
        for bad in [[], [item, item], [item, {'href':'/blog/y', 'date':'invalid'}],
                    [item, {'href':'/blog/y'}], [dict(item,date='2026-12-14')]]:
            with self.assertRaises(ApiError):
                self.store.init_articles(self.catalog(bad), '2026-12-13')
        self.assertEqual(self.store.stats(self.article)['views'], 0)
        self.assertTrue(self.store.init_articles(routes, '2026-12-13')['initialized'])

    def test_article_init_is_atomic_across_two_writers(self):
        routes = self.catalog([{'href': self.article, 'date':'2026-12-12'}])
        self.store.init_total(8700)
        with ThreadPoolExecutor(max_workers=2) as pool:
            results = list(pool.map(lambda _: self.store.init_articles(routes, '2026-12-13'), range(2)))
        self.assertEqual(sum(row['initialized'] for row in results), 1)
        self.assertEqual(self.store.stats(self.article)['views'], 8700)
        self.assertEqual(self.store.stats()['total'], 8700)

    def test_like_baseline_rounds_reads_and_does_not_grow_after_initialization(self):
        counts = [0, 1, 5, 29, 30, 49, 50, 141, 200]
        paths = ['/blog/a' + str(n) for n in counts]
        routes = self.catalog([{'href': path} for path in paths])
        with self.store.connect(write=True) as db:
            db.executemany('INSERT INTO views VALUES (?,?)', zip(paths + ['/'], counts + [500]))
        before = self.store.stats()
        preview = self.store.init_likes(routes, dry_run=True)
        self.assertFalse(preview['initialized'])
        self.assertEqual(preview['articles'], len(paths))
        self.assertEqual(preview['total'], 27)
        self.assertEqual(self.store.stats(paths[-1])['likes'], 0)
        self.assertTrue(self.store.init_likes(routes)['initialized'])
        self.assertEqual(self.store.stats(), before)
        self.assertEqual(self.store.stats('/')['likes'], 0)
        self.assertEqual([self.store.stats(p)['likes'] for p in paths], [0,1,1,1,2,2,3,7,10])
        self.assertEqual(self.store.visit(paths[3], self.visitor)['likes'], 1)
        self.assertFalse(Store(self.store.path).init_likes(routes)['initialized'])
        self.assertEqual(self.store.stats(paths[3])['likes'], 1)
        self.assertEqual(self.store.stats('/blog/new')['likes'], 0)
        with self.store.connect() as db:
            self.assertEqual(db.execute('SELECT COUNT(*) FROM likes').fetchone()[0], 0)

    def test_like_baseline_preserves_existing_votes_and_uses_combined_views(self):
        routes = self.catalog([{'href': self.article, 'date': '2026-12-12'}])
        self.store.init_total(149)
        self.store.init_articles(routes, '2026-12-13')
        self.store.visit(self.article, self.visitor)
        self.store.like(self.article, self.visitor, True)
        self.assertEqual(self.store.init_likes(routes)['total'], 8)
        self.assertEqual(self.store.stats(self.article)['likes'], 9)
        for _ in range(2):
            self.assertEqual(self.store.like(self.article, self.visitor, True), {'liked': True, 'likes': 9})
        self.assertEqual(self.store.visit(self.article, 'c'*32)['likes'], 9)
        for _ in range(2):
            self.assertEqual(self.store.like(self.article, self.visitor, False), {'liked': False, 'likes': 8})
        self.assertEqual(self.store.stats(self.article)['likes'], 8)
        self.assertEqual(self.store.stats(self.article)['views'], 151)
        self.assertEqual(self.store.stats()['total'], 151)

    def test_like_baseline_requires_complete_catalog_and_serializes_writers(self):
        for invalid in [[], [{'href': self.article}]*2, [{'href': '/private'}]]:
            with self.assertRaises(ApiError):
                self.store.init_likes(self.catalog(invalid))
        routes = self.catalog([{'href': self.article}])
        self.store.visit(self.article, self.visitor)
        with ThreadPoolExecutor(max_workers=2) as pool:
            results = list(pool.map(lambda _: self.store.init_likes(routes), range(2)))
        self.assertEqual(sum(r['initialized'] for r in results), 1)
        self.assertEqual(self.store.stats(self.article)['likes'], 1)

    def test_article_snapshot_is_one_read_and_matches_current_public_details(self):
        self.assertEqual(self.store.articles(self.catalog([])), {'items': {}})
        old = self.catalog([{'href': path, 'date': '2026-12-12'}
                            for path in (self.article, '/blog/retired')])
        self.store.init_total(200)
        self.store.init_articles(old, '2026-12-13')
        self.store.init_likes(old)
        for path in old.articles:
            self.store.visit(path, self.visitor)
            self.store.like(path, self.visitor, True)
        self.store.like(self.article, 'b' * 32, True)
        self.store.visit('/', self.visitor)
        self.store.submit('测试', '待审内容')
        current = self.catalog([{'href': self.article}, {'href': '/blog/new'}])
        before = self.store.stats()
        statements = []
        with self.store.connect() as db, patch.object(self.store, 'connect', return_value=nullcontext(db)):
            db.execute('PRAGMA query_only = ON')
            db.set_trace_callback(statements.append)
            result = self.store.articles(current)
            self.assertEqual(len(statements), 1)
        self.assertEqual(result, {'items': {self.article: {'views': 101, 'likes': 7},
                                           '/blog/new': {'views': 0, 'likes': 0}}})
        self.assertEqual(self.store.stats(), before)
        self.store.like(self.article, self.visitor, False)
        self.store.visit('/blog/new', self.visitor)
        snapshot = self.store.articles(current)
        for path in current.articles:
            details = self.store.stats(path)
            self.assertEqual(snapshot['items'][path], {key: details[key] for key in ('views', 'likes')})

    def test_cli_moderation(self):
        script = Path(__file__).resolve().parents[1] / 'scripts/visitors.py'

        def run(*args):
            output = subprocess.check_output([sys.executable, '-B', script, '--db', self.store.path, *args])
            return json.loads(output)

        self.store.submit('合成访客', '测试审核')
        pending = run('list')['items'][0]
        self.assertEqual(pending['status'], 'pending')
        key = str(pending['id'])
        run('approve', key)
        run('reply', key, '测试回复')
        self.assertEqual(self.store.messages()['items'][0]['reply'], '测试回复')
        run('reject', key)
        self.assertEqual(self.store.messages()['total'], 0)
        run('delete', key)
        self.assertEqual(run('list')['total'], 0)

    def test_parallel_requests_count_once_and_likes_are_idempotent(self):
        with ThreadPoolExecutor(max_workers=6) as pool:
            visits = list(pool.map(lambda _: self.store.visit(self.article, self.visitor), range(12)))
            likes = list(pool.map(lambda _: self.store.like(self.article, self.visitor, True), range(12)))
        self.assertEqual({v['views'] for v in visits}, {1})
        self.assertEqual({v['likes'] for v in likes}, {1})
        self.assertEqual(self.store.stats(self.article)['likes'], 1)
        self.assertNotIn(self.visitor.encode(), self.store.path.read_bytes())
        self.assertEqual(self.store.like(self.article, 'c' * 32, True)['likes'], 2)
        for _ in range(2):
            self.assertEqual(self.store.like(self.article, self.visitor, False), dict(likes=1, liked=False))
        self.assertEqual(self.store.stats('/blog/other')['likes'], 0)

    def test_submission_moderation_and_pagination(self):
        self.assertEqual(self.store.submit('  访客  ', ' 第一条\n留言 '), {'pending': True})
        with self.assertRaises(ApiError) as error:
            self.store.submit('访客', '第一条\n留言')
        self.assertEqual(error.exception.status, 429)
        entry = self.store.messages(public=False)['items'][0]
        self.assertEqual(entry['status'], 'pending')
        self.assertEqual(self.store.messages(), {'items': [], 'total': 0})
        with self.assertRaises(ApiError):
            self.store.moderate('reply', entry['id'], '还在审核')
        self.store.moderate('approve', entry['id'])
        self.store.moderate('reply', entry['id'], ' 欢迎 ')
        published = self.store.messages()['items'][0]
        self.assertNotIn('status', published)
        self.assertEqual((published['name'], published['reply']), ('访客', '欢迎'))
        self.assertIsNotNone(datetime.fromisoformat(published['createdAt']).tzinfo)
        self.store.submit('读者', '第二条')
        newer = self.store.messages(public=False)['items'][0]
        self.store.moderate('approve', newer['id'])
        self.assertEqual(self.store.messages(limit=1, offset=1)['items'], [published])
        self.store.moderate('reject', newer['id'])
        self.assertEqual(self.store.messages()['total'], 1)
        self.store.moderate('delete', entry['id'])
        self.assertEqual(self.store.messages()['total'], 0)
        self.assertEqual(self.store.messages(public=False)['items'][0]['status'], 'rejected')
        with self.assertRaises(ApiError):
            self.store.moderate('approve', entry['id'])

    def test_invalid_content_and_flood_control(self):
        for name, text in [(' ', 'x'), ('a\nb', 'x'), ('a' * 21, 'x'), ('a', '\x00'), ('a', ' '),
                           ('a', '字' * 501), (None, 'x'), ('a', ['bad'])]:
            with self.subTest(name=name), self.assertRaises(ApiError):
                self.store.submit(name, text)
        for i in range(5):
            self.store.submit('访' * 20, '字' * 499 + str(i))
        with self.assertRaises(ApiError) as error:
            self.store.submit('读者', '频率限制')
        self.assertEqual(error.exception.status, 429)

    def test_http_contract_and_origin_checks(self):
        directory = self.root / '.docusaurus/blog-catalog/default'
        directory.mkdir(parents=True)
        (directory / 'catalog.json').write_text(json.dumps([{'href': self.article}, {'href': '/blog/missing'}]))
        for path in ('/', self.article, '/blog/archive', '/blog/tags/安全', '/search', '/guestbook',
                     '/reading', '/docs', '/private', '/blog/draft'):
            page = self.root / 'build' / path.lstrip('/')
            page.mkdir(parents=True, exist_ok=True)
            (page / 'index.html').touch()
        origin = 'http://127.0.0.1:4406'
        server = make_server(self.store, PublicRoutes(self.root), origin, 0)
        self.addCleanup(server.server_close)
        threading.Thread(target=server.serve_forever, daemon=True).start()
        self.addCleanup(server.shutdown)

        def request(method, path, body=None, status=200, **headers):
            conn = http.client.HTTPConnection(*server.server_address, timeout=4)
            try:
                headers = {'Origin': origin, 'Content-Type': 'application/json', **headers}
                payload = None if body is None else json.dumps(body)
                conn.request(method, path, payload, headers)
                resp = conn.getresponse()
                result = resp.read()
                self.assertEqual(resp.status, status, result)
                self.assertIsNone(resp.getheader('Set-Cookie'))
                self.assertEqual(resp.getheader('Cache-Control'), 'no-store')
                if status == 403:
                    self.assertIsNone(resp.getheader('Access-Control-Allow-Origin'))
                else:
                    self.assertEqual(resp.getheader('Access-Control-Allow-Origin'), origin)
                if status == 204:
                    return
                data = json.loads(result)
                if status >= 400:
                    self.assertIn('error', data)
                return data
            finally:
                conn.close()

        self.assertEqual(request('GET', '/api/stats?path=%2Fblog%2Fexample')['views'], 0)
        request('OPTIONS', '/api/visit', status=204)
        request('OPTIONS', '/api/articles', status=204)
        request('GET', '/api/articles', status=403, Origin='http://example.invalid')
        request('GET', '/api/articles', status=403, Host='example.invalid')
        request('GET', '/api/articles?path=/blog/example', status=400)
        request('POST', '/api/articles', {}, status=405)
        self.assertEqual(request('GET', '/api/articles'), {'items': {self.article: {'views': 0, 'likes': 0}}})
        request('GET', '/api/stats', status=403, Origin='http://example.invalid')
        request('GET', '/api/stats', status=403, Host='example.invalid')
        request('POST', '/api/visit', {}, 415, **{'Content-Type': 'text/plain'})
        request('POST', '/api/visit', {'path': '/', 'visitor': 'bad'}, 400)
        request('GET', '/api/stats?q=ignored', status=400)
        request('GET', '/api/stats?path=/&path=/search', status=400)
        request('POST', '/api/messages', {'name': 'a', 'text': 'x' * 8192}, 413)
        for path in ('/', '/blog/example/', '/blog/tags/%E5%AE%89%E5%85%A8', '/guestbook'):
            request('POST', '/api/visit', {'path': path, 'visitor': self.visitor})
        self.assertEqual(request('GET', '/api/stats')['total'], 4)
        for path in ('/reading', '/docs', '/private', '/blog/draft', '/blog/missing', '/search?q=ignored', '/#notes', '//', '/blog/example%3Fquery', ''):
            request('POST', '/api/visit', {'path': path, 'visitor': self.visitor}, 400)
        like = {'path': self.article, 'actor': self.visitor, 'liked': True}
        request('POST', '/api/like', dict(like, path='/reading'), 400)
        request('POST', '/api/like', dict(like, liked='false'), 400)
        self.assertEqual(request('POST', '/api/like', like), {'liked': True, 'likes': 1})
        self.assertEqual(request('POST', '/api/like', like), {'liked': True, 'likes': 1})
        self.assertEqual(request('GET', '/api/stats?path=%2Fblog%2Fexample'),
                         {'today': 1, 'total': 4, 'views': 1, 'historicalViews': 0, 'likes': 1})
        request('POST', '/api/messages', {'name': '测试', 'text': '待审', 'status': 'approved'}, 400)
        self.assertEqual(request('POST', '/api/messages', {'name': '测试', 'text': '待审'}), {'pending': True})
        self.assertEqual(request('GET', '/api/messages?limit=10&offset=0')['total'], 0)
        request('GET', '/api/messages?public=false', status=400)
        request('GET', '/api/messages?limit=-1', status=400)
        request('POST', '/api/approve', {}, 404)
        self.store.moderate('approve', 1)
        self.store.moderate('reply', 1, '谢谢')
        published = request('GET', '/api/messages')['items'][0]
        self.assertEqual(set(published), {'id', 'name', 'text', 'createdAt', 'reply'})
        self.assertEqual(published['reply'], '谢谢')
        self.assertEqual(request('GET', '/api/articles'), {'items': {self.article: {'views': 1, 'likes': 1}}})
        self.assertEqual(request('GET', '/api/stats')['total'], 4)
