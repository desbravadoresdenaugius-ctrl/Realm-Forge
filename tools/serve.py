#!/usr/bin/env python3
"""
RealmForge multi-threaded static HTTP server with automatic gzip compression.

Serves static assets from the project root and compresses text responses
(.html, .js, .css, .json, .svg) on the fly when the client sends
Accept-Encoding: gzip. Keeps index.html 100% single-file and offline-ready.

Usage:
    python3 tools/serve.py 8001 --bind 0.0.0.0
    python3 tools/serve.py --port 8001 --bind 127.0.0.1
"""
import argparse
import functools
import gzip
import http.server
import mimetypes
import os
import pathlib
import sys
import threading

ROOT = pathlib.Path(__file__).resolve().parent.parent
COMPRESSIBLE_EXTS = {'.html', '.js', '.css', '.json', '.svg'}
_GZIP_CACHE = {}
_GZIP_CACHE_MAX = 64
_GZIP_LOCK = threading.Lock()


class GzipRequestHandler(http.server.SimpleHTTPRequestHandler):
    protocol_version = 'HTTP/1.1'

    def _wants_gzip(self):
        ae = self.headers.get('Accept-Encoding', '')
        if not ae:
            return False
        gzip_q = None
        wildcard_q = None
        for part in ae.split(','):
            tokens = [t.strip() for t in part.strip().split(';') if t.strip()]
            if not tokens:
                continue
            coding = tokens[0].lower()
            q = 1.0
            for param in tokens[1:]:
                if '=' in param:
                    k, v = param.split('=', 1)
                    if k.strip().lower() == 'q':
                        try:
                            q = float(v.strip())
                        except ValueError:
                            q = 0.0
                        break
            if coding in ('gzip', 'x-gzip'):
                gzip_q = q
            elif coding == '*':
                wildcard_q = q
        if gzip_q is not None:
            return gzip_q > 0.0
        if wildcard_q is not None:
            return wildcard_q > 0.0
        return False

    def _get_gzipped(self, path, st):
        key = (str(path), st.st_mtime_ns, st.st_size)
        with _GZIP_LOCK:
            cached = _GZIP_CACHE.get(key)
        if cached is not None:
            return cached
        raw = path.read_bytes()
        payload = gzip.compress(raw, compresslevel=6, mtime=0)
        with _GZIP_LOCK:
            if len(_GZIP_CACHE) >= _GZIP_CACHE_MAX:
                _GZIP_CACHE.clear()
            _GZIP_CACHE[key] = payload
        return payload

    def _serve_file(self, send_body=True):
        path = pathlib.Path(self.translate_path(self.path))
        if path.is_dir():
            for idx in ('index.html', 'index.htm'):
                cand = path / idx
                if cand.is_file():
                    path = cand
                    break
            else:
                return super().do_GET() if send_body else super().do_HEAD()

        if not path.is_file():
            self.send_error(404, 'File not found')
            return

        ext = path.suffix.lower()
        try:
            raw_stat = path.stat()
        except OSError:
            self.send_error(404, 'File not found')
            return

        ctype = self.guess_type(str(path))
        if ext == '.js':
            ctype = 'application/javascript; charset=utf-8'
        elif ext in ('.html', '.css', '.json'):
            ctype = f'{ctype}; charset=utf-8' if 'charset' not in ctype else ctype

        if ext in COMPRESSIBLE_EXTS and self._wants_gzip():
            try:
                payload = self._get_gzipped(path, raw_stat)
            except OSError:
                self.send_error(404, 'File not found')
                return
            self.send_response(200)
            self.send_header('Content-Type', ctype)
            self.send_header('Content-Encoding', 'gzip')
            self.send_header('Vary', 'Accept-Encoding')
            self.send_header('Content-Length', str(len(payload)))
            self.send_header('Last-Modified', self.date_time_string(raw_stat.st_mtime))
            self.send_header('Cache-Control', 'no-cache' if ext == '.html' else 'public, max-age=300')
            self.end_headers()
            if send_body:
                try:
                    self.wfile.write(payload)
                except (BrokenPipeError, ConnectionResetError):
                    pass
            return

        # Fall back to standard uncompressed response with explicit Vary for text types
        self.send_response(200)
        self.send_header('Content-Type', ctype)
        if ext in COMPRESSIBLE_EXTS:
            self.send_header('Vary', 'Accept-Encoding')
        self.send_header('Content-Length', str(raw_stat.st_size))
        self.send_header('Last-Modified', self.date_time_string(raw_stat.st_mtime))
        self.send_header('Cache-Control', 'no-cache' if ext == '.html' else 'public, max-age=300')
        self.end_headers()
        if send_body:
            try:
                with path.open('rb') as fh:
                    while True:
                        chunk = fh.read(65536)
                        if not chunk:
                            break
                        self.wfile.write(chunk)
            except (BrokenPipeError, ConnectionResetError):
                pass

    def do_GET(self):
        return self._serve_file(send_body=True)

    def do_HEAD(self):
        return self._serve_file(send_body=False)

    def log_message(self, fmt, *args):
        if os.environ.get('SERVE_QUIET'):
            return
        sys.stderr.write('%s - - [%s] %s\n' % (
            self.address_string(), self.log_date_time_string(), fmt % args
        ))


def main():
    parser = argparse.ArgumentParser(description='RealmForge gzip HTTP server')
    parser.add_argument('port_pos', nargs='?', type=int, help='Port to listen on')
    parser.add_argument('--port', '-p', type=int, default=None, help='Port to listen on (default: 8001)')
    parser.add_argument('--bind', '-b', default='127.0.0.1', help='Bind address (default: 127.0.0.1)')
    parser.add_argument('--dir', '-d', default=str(ROOT), help='Directory to serve (default: repo root)')
    args = parser.parse_args()
    port = args.port if args.port is not None else (args.port_pos if args.port_pos is not None else 8001)

    mimetypes.add_type('font/ttf', '.ttf')
    mimetypes.add_type('font/woff2', '.woff2')
    mimetypes.add_type('image/svg+xml', '.svg')

    handler = functools.partial(GzipRequestHandler, directory=args.dir)
    server = http.server.ThreadingHTTPServer((args.bind, port), handler)
    server.daemon_threads = True
    print(f'Serving {args.dir} at http://{args.bind}:{port}/ (gzip enabled)', flush=True)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print('\nShutting down.', flush=True)
    finally:
        server.server_close()


if __name__ == '__main__':
    main()
