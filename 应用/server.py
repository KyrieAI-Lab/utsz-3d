"""Loopback file server for the offline campus viewer. Standard library only."""
import argparse
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import re
import socket
import sys
import threading
from urllib.parse import unquote, urlsplit
import webbrowser

SITE = (Path(__file__).resolve().parent / "web" / "utsz").resolve()
TYPES = {
    ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8",
    ".js": "text/javascript; charset=utf-8", ".json": "application/json; charset=utf-8",
    ".txt": "text/plain; charset=utf-8", ".jpg": "image/jpeg", ".png": "image/png",
    ".webp": "image/webp", ".svg": "image/svg+xml", ".glb": "model/gltf-binary",
    ".bin": "application/octet-stream", ".gz": "application/octet-stream",
    ".woff": "font/woff", ".woff2": "font/woff2", ".hdr": "application/octet-stream",
}
# Let the launcher close its own local process when the last tab is closed.
WINDOW_EVENTS = b"""<script>
(() => {
 const id = crypto.randomUUID()
 function ping(event) { navigator.sendBeacon('/window/' + id + '/' + event) }
 let timer
 function start() { ping('open'); timer=setInterval(() => ping('open'),15000) }
 window.addEventListener('pagehide', () => { clearInterval(timer); ping('close') })
 window.addEventListener('pageshow', e => { if (e.persisted) start() })
 start()
})()
</script>"""


class Campus(SimpleHTTPRequestHandler):
    protocol_version = "HTTP/1.1"

    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(SITE), **kwargs)

    def setup(self):
        super().setup()
        self.connection.setsockopt(socket.IPPROTO_TCP, socket.TCP_NODELAY, 1)
        self.connection.settimeout(18)

    def log_message(self, fmt, *args):
        pass

    def local_request(self):
        host = self.headers.get("Host", "")
        return host in (f"127.0.0.1:{self.server.server_port}", f"localhost:{self.server.server_port}")

    def end_headers(self):
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Cross-Origin-Resource-Policy", "same-origin")
        self.send_header("Cache-Control", "no-cache")
        super().end_headers()

    def do_POST(self):
        m = re.fullmatch(r"/window/([0-9a-f-]{36})/(open|close)", self.path)
        self.close_connection = True
        if not self.server.desktop or not m or not self.local_request():
            return self.send_error(404)
        if self.headers.get("Origin") != "http://" + self.headers["Host"] or \
                self.headers.get("Content-Length") != "0" or self.headers.get("Transfer-Encoding"):
            return self.send_error(403)
        print("window", m.group(1), m.group(2), flush=True)
        self.send_response(204)
        self.end_headers()

    def send_head(self):
        if not self.local_request():
            return self.send_error(403)
        try:
            key = unquote(urlsplit(self.path).path, errors="strict").lstrip("/") or "index.html"
            if any(k in key for k in ("\\", ":", "\0")) or any(p.startswith(".") for p in key.split("/")):
                return self.send_error(404)
            target = (SITE / key).resolve()
            if not target.is_relative_to(SITE) or target.suffix.lower() not in TYPES or not target.is_file():
                return self.send_error(404)
            if key == "index.html" and self.server.desktop:
                from io import BytesIO
                data = target.read_bytes().replace(b"</head>", WINDOW_EVENTS + b"</head>", 1)
                f, size = BytesIO(data), len(data)
            else:
                size = target.stat().st_size
                f = target.open("rb")
        except (OSError, ValueError, RuntimeError):
            return self.send_error(404)
        self.send_response(200)
        self.send_header("Content-Type", TYPES[target.suffix.lower()])
        self.send_header("Content-Length", str(size))
        self.end_headers()
        return f


class Viewer(ThreadingHTTPServer):
    request_queue_size = 64
    daemon_threads = True


def main():
    parser = argparse.ArgumentParser(description="深圳大学城 · 本机预览")
    parser.add_argument("--no-open", action="store_true", help="仅在终端显示地址")
    parser.add_argument("--managed", action="store_true", help=argparse.SUPPRESS)
    parser.add_argument("--desktop", action="store_true", help=argparse.SUPPRESS)
    args = parser.parse_args()
    with Viewer(("127.0.0.1", 0), Campus) as server:
        server.desktop = args.desktop
        url = f"http://127.0.0.1:{server.server_port}/"
        print(url, flush=True)
        if args.managed:
            def owner_pipe():
                try:
                    sys.stdin.buffer.read(1)
                finally:
                    server.shutdown()
            threading.Thread(target=owner_pipe, daemon=True).start()
        if not args.no_open:
            threading.Timer(.4, webbrowser.open, args=(url,)).start()
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass


if __name__ == "__main__":
    main()
