"""Local blog visitor API and offline guestbook moderation. See --help."""
import argparse
import hashlib
import json
import re
import sqlite3
import time
from contextlib import closing, contextmanager
from datetime import date, datetime, timedelta, timezone
from decimal import Decimal, localcontext
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, unquote

ROOT = Path(__file__).resolve().parents[1]
DEFAULT_DB = ROOT / '.local/visitors/visitors.sqlite3'
DEFAULT_ORIGIN = 'http://127.0.0.1:4396'
BEIJING = timezone(timedelta(hours=8))
SCHEMA = """
CREATE TABLE IF NOT EXISTS views (path TEXT PRIMARY KEY, count INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS total_baseline (
    id INTEGER PRIMARY KEY CHECK(id = 1),
    at_start INTEGER NOT NULL CHECK(at_start >= 0),
    initial INTEGER NOT NULL CHECK(initial >= 0)
);
CREATE TABLE IF NOT EXISTS article_baseline (
    path TEXT PRIMARY KEY, published TEXT NOT NULL, as_of TEXT NOT NULL,
    estimated INTEGER NOT NULL CHECK(estimated >= 0)
);
CREATE TABLE IF NOT EXISTS seen (
    day TEXT NOT NULL, visitor BLOB NOT NULL, path TEXT NOT NULL, counted INTEGER NOT NULL,
    PRIMARY KEY(visitor, path)
);
CREATE TABLE IF NOT EXISTS like_baseline (
    path TEXT PRIMARY KEY, reads_at_start INTEGER NOT NULL CHECK(reads_at_start >= 0),
    initial INTEGER NOT NULL CHECK(initial BETWEEN 0 AND reads_at_start)
);
CREATE TABLE IF NOT EXISTS likes (
    path TEXT NOT NULL, actor BLOB NOT NULL, PRIMARY KEY(path, actor)
);
CREATE TABLE IF NOT EXISTS messages (
    id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, text TEXT NOT NULL,
    created INTEGER NOT NULL, status TEXT NOT NULL DEFAULT 'pending', reply TEXT
);
CREATE INDEX IF NOT EXISTS messages_time ON messages(created);
CREATE INDEX IF NOT EXISTS messages_status ON messages(status, id);
"""


class ApiError(Exception):
    def __init__(self, status, message):
        self.status = status
        super().__init__(message)


class PublicRoutes:
    """Intersect published articles with the build. Never accept arbitrary URLs."""
    def __init__(self, root=ROOT):
        catalog = root / '.docusaurus/blog-catalog/default/catalog.json'
        build = root / 'build'
        if not (build / 'index.html').is_file() or not catalog.is_file():
            raise ApiError(503, '请先完成博客构建，再启动访客服务。')
        pages = {'/' + f.parent.relative_to(build).as_posix()
                 for f in build.glob('**/index.html') if f.parent != build}
        self.catalog = json.loads(catalog.read_text(encoding='utf-8'))
        articles = {unquote(item['href']).removesuffix('/')
                    for item in self.catalog if item['href'].startswith('/blog/')}
        self.articles = pages & articles
        self.pages = self.articles | {'/'} | {
            path for path in pages
            if path in {'/blog', '/blog/archive', '/blog/tags', '/blog/authors',
                        '/search', '/guestbook'}
            or path.startswith(('/blog/tags/', '/blog/page/', '/blog/authors/'))
        }

    def check(self, path, article=False):
        if isinstance(path, str) and path.startswith('/') and len(path) <= 2048:
            path = unquote(path, errors='strict')
            if path != '/' and '//' not in path:
                path = path.removesuffix('/')
            if '?' not in path and '#' not in path and path in (self.articles if article else self.pages):
                return path
        raise ApiError(400, '请指定已公开的文章。' if article else '请指定已公开的页面。')


def digest(scope, token):
    if not isinstance(token, str) or not re.fullmatch('[a-f0-9]{32}', token):
        raise ApiError(400, '访问标识无效，请刷新后重试。')
    return hashlib.sha256(f'{scope}:{token}'.encode()).digest()


def content(value, label, maximum, multiline=True):
    if isinstance(value, str):
        value = value.strip().replace('\r\n', '\n')
        if 1 <= len(value) <= maximum and all(
            c.isprintable() or (multiline and c in '\n\t') or c in '\u200d\u3000' for c in value
        ):
            return value
    raise ApiError(400, f'{label}请填写 1 至 {maximum} 个有效字符。')


def estimate_reads(routes, as_of, total):
    """Allocate the fixed historical total once, with deterministic rounding."""
    try:
        cutoff = date.fromisoformat(as_of)
        published = {}
        for item in routes.catalog:
            path = unquote(item['href']).removesuffix('/')
            if path not in routes.articles or path in published:
                raise ApiError(400, '文章目录与构建结果不一致或路径重复，请重新构建。')
            published[path] = date.fromisoformat(item['date'])
    except (ValueError, TypeError, KeyError) as exc:
        raise ApiError(400, '请检查截止日期与文章发布日期。') from exc
    days = {path: (cutoff - day).days + 1 for path, day in published.items() if day <= cutoff}
    if not days:
        raise ApiError(400, '截止日期前没有已发布的公开文章。')
    # Give older articles more weight with diminishing returns. Stable tie-breaks
    # keep the outcome independent of catalog ordering and the system clock.
    with localcontext() as ctx:
        ctx.prec = 40
        weights = {path: Decimal(days[path]).sqrt() for path in sorted(days)}
        denominator = sum(weights.values())
        shares = {path: total * weight / denominator for path, weight in weights.items()}
        result = {path: int(share) for path, share in shares.items()}
        ranked = sorted(shares, key=lambda path: (result[path] - shares[path], published[path], path))
        for path in ranked[:total - sum(result.values())]:
            result[path] += 1
    return [(path, published[path].isoformat(), cutoff.isoformat(), value) for path, value in result.items()]


class Store:
    def __init__(self, path=DEFAULT_DB):
        self.path = Path(path).resolve()
        if any(directory in self.path.parents for directory in (ROOT / 'build', ROOT / 'static')):
            raise ApiError(400, '数据库应放在公开目录之外。')
        self.path.parent.mkdir(mode=0o700, parents=True, exist_ok=True)
        if not self.path.exists():
            self.path.touch(mode=0o600)
        with self.connect() as db:
            db.executescript(SCHEMA)

    @contextmanager
    def connect(self, write=False):
        # One connection per request. Serialize read/modify/write across threads and CLI.
        with closing(sqlite3.connect(self.path)) as db, db:
            db.row_factory = sqlite3.Row
            db.execute('PRAGMA secure_delete = ON')
            db.execute('BEGIN IMMEDIATE' if write else 'BEGIN')
            yield db

    def init_total(self, initial):
        """Set a one-time display baseline without changing any page's raw views."""
        if type(initial) is not int or not 0 <= initial < 2**53:
            raise ApiError(400, '初始浏览量必须是非负安全整数。')
        with self.connect(write=True) as db:
            written = db.execute("""
                INSERT INTO total_baseline(id, at_start, initial)
                VALUES (1, (SELECT COALESCE(SUM(count), 0) FROM views), ?)
                ON CONFLICT(id) DO NOTHING
            """, (initial,)).rowcount
            return {'initialized': written == 1}

    def init_articles(self, routes, as_of, dry_run=False):
        """Persist one immutable snapshot. The raw views table remains untouched."""
        with self.connect(write=not dry_run) as db:
            existing = db.execute("""
                SELECT COUNT(*) AS articles, SUM(estimated) AS total, MIN(as_of) AS asOf
                FROM article_baseline
            """).fetchone()
            if existing['articles']:
                return {'initialized': False, **dict(existing)}
            baseline = db.execute('SELECT initial FROM total_baseline WHERE id = 1').fetchone()
            if not baseline or not baseline['initial']:
                raise ApiError(409, '请先设置大于零的历史累计起点。')
            rows = estimate_reads(routes, as_of, baseline['initial'])
            if not dry_run:
                db.executemany("""
                    INSERT INTO article_baseline(path, published, as_of, estimated) VALUES (?, ?, ?, ?)
                """, rows)
            estimates = [row[3] for row in rows]
            return {'initialized': not dry_run, 'asOf': rows[0][2], 'articles': len(rows),
                    'total': sum(estimates), 'min': min(estimates), 'max': max(estimates)}

    def init_likes(self, routes, dry_run=False):
        """Seed local preview counts once. Never create votes or modify readership."""
        with self.connect(write=not dry_run) as db:
            existing = db.execute("""
                SELECT COUNT(*) AS articles, SUM(initial) AS total,
                       MIN(initial) AS min, MAX(initial) AS max FROM like_baseline
            """).fetchone()
            if existing['articles']:
                return {'initialized': False, **dict(existing)}
            if not routes.articles or len(routes.articles) != len(routes.catalog):
                raise ApiError(400, '请先核对公开文章目录与构建结果，确保路径完整且唯一。')
            rows = []
            for path in sorted(routes.articles):
                reads = db.execute("""
                    SELECT COALESCE((SELECT count FROM views WHERE path = ?), 0)
                         + COALESCE((SELECT estimated FROM article_baseline WHERE path = ?), 0)
                """, (path, path)).fetchone()[0]
                # Five percent rounded half up, with one like for a positive count.
                initial = max(1, (reads + 10) // 20) if reads else 0
                rows.append((path, reads, initial))
            if not dry_run:
                db.executemany("""
                    INSERT INTO like_baseline(path, reads_at_start, initial) VALUES (?, ?, ?)
                """, rows)
            counts = [row[2] for row in rows]
            return {'initialized': not dry_run, 'articles': len(rows), 'total': sum(counts),
                    'min': min(counts), 'max': max(counts)}

    @staticmethod
    def _like_count(db, path):
        return db.execute("""
            SELECT COALESCE((SELECT initial FROM like_baseline WHERE path = ?), 0)
                 + (SELECT COUNT(*) FROM likes WHERE path = ?)
        """, (path, path)).fetchone()[0]

    @classmethod
    def _stats(cls, db, day, path):
        counts = db.execute("""
            SELECT (SELECT COUNT(DISTINCT visitor) FROM seen WHERE day = ?) AS today,
                   (SELECT COALESCE(SUM(count), 0) FROM views)
                     + COALESCE((SELECT initial - at_start FROM total_baseline WHERE id = 1), 0) AS total,
                   COALESCE((SELECT count FROM views WHERE path = ?), 0) AS views,
                   COALESCE((SELECT estimated FROM article_baseline WHERE path = ?), 0) AS historicalViews
        """, (day, path, path)).fetchone()
        stats = dict(counts)
        stats['likes'] = cls._like_count(db, path)
        stats['views'] += stats['historicalViews']
        return stats

    def stats(self, path=None, now=None):
        day = datetime.fromtimestamp(time.time() if now is None else now, BEIJING).date().isoformat()
        with self.connect() as db:
            return self._stats(db, day, path)

    def articles(self, routes):
        """Read both displayed counts for every currently published post in one snapshot."""
        paths = sorted(routes.articles)
        if not paths:
            return {'items': {}}
        # Only placeholders enter the SQL. Start with the catalog so new posts
        # are present even when no counter or historical estimate exists yet.
        placeholders = ','.join('(?)' for _ in paths)
        with self.connect() as db:
            rows = db.execute(f"""
                WITH published(path) AS (VALUES {placeholders})
                SELECT p.path, COALESCE(v.count, 0) + COALESCE(a.estimated, 0) AS views,
                       COALESCE(b.initial, 0) + COUNT(l.path) AS likes
                FROM published p
                LEFT JOIN views v ON v.path = p.path
                LEFT JOIN article_baseline a ON a.path = p.path
                LEFT JOIN like_baseline b ON b.path = p.path
                LEFT JOIN likes l ON l.path = p.path
                GROUP BY p.path, v.count, a.estimated, b.initial
            """, paths)
            return {'items': {row['path']: {'views': row['views'], 'likes': row['likes']} for row in rows}}

    def visit(self, path, visitor, now=None):
        with self.connect(write=True) as db:
            now = int(time.time()) if now is None else now
            day = datetime.fromtimestamp(now, BEIJING).date().isoformat()
            token = digest(day, visitor)
            db.execute('DELETE FROM seen WHERE day <> ?', (day,))
            changed = db.execute("""
                INSERT INTO seen(day, visitor, path, counted) VALUES (?, ?, ?, ?)
                ON CONFLICT(visitor, path) DO UPDATE SET counted = excluded.counted
                WHERE excluded.counted - seen.counted >= 1800
            """, (day, token, path, now)).rowcount
            if changed:
                db.execute('INSERT INTO views VALUES (?, 1) ON CONFLICT(path) DO UPDATE SET count = count + 1',
                           (path,))
            return self._stats(db, day, path)

    def like(self, path, actor, liked):
        if type(liked) is not bool:
            raise ApiError(400, '请指定有效的点赞状态。')
        token = digest(path, actor)
        with self.connect(write=True) as db:
            if liked:
                db.execute('INSERT OR IGNORE INTO likes VALUES (?, ?)', (path, token))
            else:
                db.execute('DELETE FROM likes WHERE path = ? AND actor = ?', (path, token))
            return {'liked': liked, 'likes': self._like_count(db, path)}

    def submit(self, name, text):
        name = content(name, '昵称', 20, multiline=False)
        text = content(text, '留言', 500)
        with self.connect(write=True) as db:
            now = int(time.time())
            recent = db.execute('SELECT name, text FROM messages WHERE created > ?', (now - 60,)).fetchall()
            if any((row['name'], row['text']) == (name, text) for row in recent):
                raise ApiError(429, '这条留言已提交，请勿重复发送。')
            if len(recent) >= 5:
                raise ApiError(429, '留言较多，请稍后再试。')
            db.execute('INSERT INTO messages(name, text, created) VALUES (?, ?, ?)', (name, text, now))
            return {'pending': True}

    def messages(self, limit=10, offset=0, public=True):
        if not 1 <= limit <= 100 or not 0 <= offset <= 2**63 - 1:
            raise ApiError(400, '分页参数无效。')
        where = " WHERE status = 'approved'" if public else ''
        with self.connect() as db:
            total = db.execute('SELECT COUNT(*) FROM messages' + where).fetchone()[0]
            items = []
            for row in db.execute('SELECT * FROM messages' + where + ' ORDER BY id DESC LIMIT ? OFFSET ?',
                                  (limit, offset)):
                item = dict(row)
                item['createdAt'] = datetime.fromtimestamp(item.pop('created'), BEIJING).isoformat()
                if public:
                    item.pop('status')
                items.append(item)
            return {'total': total, 'items': items}

    def moderate(self, action, message_id, reply=None):
        if type(message_id) is not int or not 1 <= message_id <= 2**63 - 1:
            raise ApiError(400, '留言编号无效。')
        with self.connect(write=True) as db:
            row = db.execute('SELECT status FROM messages WHERE id = ?', (message_id,)).fetchone()
            if row is None:
                raise ApiError(404, '找不到这条留言。')
            if action == 'reply':
                if row['status'] != 'approved':
                    raise ApiError(409, '请先通过留言，再回复。')
                db.execute('UPDATE messages SET reply = ? WHERE id = ?', (content(reply, '回复', 500), message_id))
            elif action in ('approve', 'reject'):
                status = 'approved' if action == 'approve' else 'rejected'
                db.execute('UPDATE messages SET status = ? WHERE id = ?', (status, message_id))
            elif action == 'delete':
                db.execute('DELETE FROM messages WHERE id = ?', (message_id,))
            else:
                raise ApiError(400, '不支持此操作。')
            return {'ok': True}


class Handler(BaseHTTPRequestHandler):
    timeout = 5
    allowed = False

    def log_message(self, *args):
        # The default access log includes the client address and request URL.
        pass

    def respond(self, status, data=None):
        body = json.dumps(data, ensure_ascii=False).encode() if data is not None else b''
        self.send_response(status)
        self.send_header('Content-Type', 'application/json; charset=utf-8')
        self.send_header('Content-Length', str(len(body)))
        self.send_header('Cache-Control', 'no-store')
        self.send_header('Vary', 'Origin')
        if self.allowed:
            self.send_header('Access-Control-Allow-Origin', self.server.origin)
            self.send_header('Access-Control-Allow-Headers', 'Content-Type')
            self.send_header('Access-Control-Allow-Methods', 'GET, POST, OPTIONS')
        self.end_headers()
        if self.command != 'HEAD':
            self.wfile.write(body)

    def send_error(self, code, message=None, explain=None):
        self.respond(code, {'error': '不支持的请求。'})

    def read_body(self):
        if self.headers.get_content_type() != 'application/json':
            raise ApiError(415, '请使用 JSON 提交。')
        lengths = self.headers.get_all('Content-Length', [])
        if self.headers.get('Transfer-Encoding') or len(lengths) != 1 or not lengths[0].isdigit():
            raise ApiError(400, '请求长度无效。')
        size = int(lengths[0])
        if size > 8192:
            raise ApiError(413, '内容过长，请精简后再试。')
        raw = self.rfile.read(size)
        if len(raw) != size:
            raise ApiError(400, '请求不完整。')
        return json.loads(raw.decode('utf-8'))

    def route(self):
        route, _, query = self.path.partition('?')
        store, routes = self.server.store, self.server.routes
        if route not in ('/api/visit', '/api/like', '/api/stats', '/api/messages', '/api/articles'):
            raise ApiError(404, '找不到此接口。')
        if self.command == 'OPTIONS':
            return None
        if self.command == 'GET' and route in ('/api/stats', '/api/messages', '/api/articles'):
            params = parse_qs(query, keep_blank_values=True, strict_parsing=True,
                              max_num_fields=2, errors='strict')
            if route == '/api/articles' and not params:
                return store.articles(routes)
            if all(len(values) == 1 for values in params.values()):
                if route == '/api/stats' and params.keys() <= {'path'}:
                    return store.stats(routes.check(params['path'][0]) if params else None)
                if route == '/api/messages' and params.keys() <= {'limit', 'offset'}:
                    if all(re.fullmatch('[0-9]{1,19}', values[0]) for values in params.values()):
                        return store.messages(**{key: int(values[0]) for key, values in params.items()})
        elif self.command == 'POST' and route in ('/api/visit', '/api/like', '/api/messages') and not query:
            data = self.read_body()
            if isinstance(data, dict):
                if route == '/api/visit' and data.keys() == {'path', 'visitor'}:
                    return store.visit(routes.check(data['path']), data['visitor'])
                if route == '/api/like' and data.keys() == {'path', 'actor', 'liked'}:
                    return store.like(routes.check(data['path'], article=True), data['actor'], data['liked'])
                if route == '/api/messages' and data.keys() == {'name', 'text'}:
                    return store.submit(data['name'], data['text'])
        else:
            raise ApiError(405, '不支持的请求方式。')
        raise ApiError(400, '请求参数无效。')

    def dispatch(self):
        host = f'127.0.0.1:{self.server.server_port}'
        self.allowed = (self.headers.get_all('Host') == [host]
                        and self.headers.get_all('Origin') == [self.server.origin])
        if not self.allowed:
            self.respond(403, {'error': '请从本机博客页面访问。'})
            return
        try:
            result = self.route()
        except ApiError as exc:
            self.respond(exc.status, {'error': str(exc)})
        except (ValueError, RecursionError):
            self.respond(400, {'error': '请求格式无效。'})
        except sqlite3.Error:
            self.respond(503, {'error': '服务暂时不可用，请稍后再试。'})
        else:
            self.respond(204 if result is None else 200, result)

    do_OPTIONS = do_GET = do_POST = dispatch


class LocalServer(ThreadingHTTPServer):
    last_day = None

    def service_actions(self):
        # Expire old digests at startup and midnight even with no new visits.
        day = datetime.now(BEIJING).date().isoformat()
        if day != self.last_day:
            try:
                with self.store.connect(write=True) as db:
                    db.execute('DELETE FROM seen WHERE day < ?', (day,))
            except sqlite3.OperationalError:
                return  # Retry after the next poll if a writer holds the lock.
            self.last_day = day

    def handle_error(self, request, client_address):
        # SocketServer's default traceback includes the client address.
        print('未能处理访客请求。')


def make_server(store, routes, origin=DEFAULT_ORIGIN, port=4397):
    if not re.fullmatch(r'http://(?:127\.0\.0\.1|localhost):[0-9]{1,5}', origin):
        raise ApiError(400, '请指定本机博客来源和端口。')
    if not 0 < int(origin.rsplit(':', 1)[1]) < 65536 or not 0 <= port < 65536:
        raise ApiError(400, '端口无效。')
    server = LocalServer(('127.0.0.1', port), Handler)
    server.store, server.routes, server.origin = store, routes, origin
    return server


def main():
    parser = argparse.ArgumentParser(description='本机访客服务，省略子命令启动服务。')
    parser.add_argument('--db', type=Path, default=DEFAULT_DB)
    parser.add_argument('--port', type=int, default=4397)
    parser.add_argument('--origin', default=DEFAULT_ORIGIN)
    commands = parser.add_subparsers(dest='command')
    baseline = commands.add_parser('init-total', help='一次性初始化累计浏览起点，保留各页原始数据')
    baseline.add_argument('initial', type=int)
    articles = commands.add_parser('init-articles', help='按发布日期分配历史浏览量，不改变全站计数')
    articles.add_argument('--as-of', required=True, help='历史起点日期 YYYY-MM-DD')
    articles.add_argument('--dry-run', action='store_true', help='只试算，不保存分配结果')
    likes = commands.add_parser('init-likes', help='一次性按阅读量设置本机预览点赞基数')
    likes.add_argument('--dry-run', action='store_true', help='只试算，不保存基数')
    listing = commands.add_parser('list', help='列出留言，包括待审和已拒绝的留言')
    listing.add_argument('--limit', type=int, default=10)
    listing.add_argument('--offset', type=int, default=0)
    for action in ('approve', 'reject', 'reply', 'delete'):
        command = commands.add_parser(action)
        command.add_argument('id', type=int)
        if action == 'reply':
            command.add_argument('reply')
    args = parser.parse_args()
    try:
        store = Store(args.db)
        if args.command == 'init-total':
            result = store.init_total(args.initial)
        elif args.command == 'init-articles':
            result = store.init_articles(PublicRoutes(), args.as_of, args.dry_run)
        elif args.command == 'init-likes':
            result = store.init_likes(PublicRoutes(), args.dry_run)
        elif args.command == 'list':
            result = store.messages(args.limit, args.offset, public=False)
        elif args.command:
            result = store.moderate(args.command, args.id, getattr(args, 'reply', None))
        else:
            with make_server(store, PublicRoutes(), args.origin, args.port) as server:
                print(f'访客服务已启动 http://127.0.0.1:{server.server_port}', flush=True)
                server.serve_forever()
            return
        print(json.dumps(result, ensure_ascii=False, indent=2))
    except KeyboardInterrupt:
        return
    except ApiError as exc:
        parser.error(str(exc))
    except (OSError, sqlite3.Error, ValueError) as exc:
        parser.error(f'请检查端口、构建产物或数据库（{type(exc).__name__}）。')


if __name__ == '__main__':
    main()
