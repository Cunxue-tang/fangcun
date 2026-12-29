"""Local demo only. Never serve a working directory, private config or .git."""
from argparse import ArgumentParser
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit
import webbrowser

ROOT = Path(__file__).resolve().parents[1]
MODULES = (
    "card/fangcun-card.js", "card/style.js", "card/model.js", "card/controls.js",
    "card/fan.js", "card/lookup.js", "card/feedback.js", "card/pointing.js", "card/scene.js", "card/objects.js",
    "card/vendor/OrbitControls.js", "card/vendor/three.core.js", "card/vendor/three.module.js",
    "demo/main.js", "demo/states.js",
)
ALLOWED = frozenset(MODULES + ("index.html", "demo/loft.json"))
TYPES = {".html": "text/html", ".js": "text/javascript", ".json": "application/json"}


def asset(name):
    if name not in ALLOWED:
        raise FileNotFoundError(name)
    path = ROOT / name
    if path.resolve() != path or not path.is_file():
        raise FileNotFoundError(name)
    return path.read_bytes()


class DemoServer(ThreadingHTTPServer):
    # One page can request the full ES module graph at once. Older Python
    # builds default to a queue of five, which can drop fresh connections.
    request_queue_size = max(32, len(ALLOWED) * 2)


class Demo(BaseHTTPRequestHandler):
    protocol_version = 'HTTP/1.1'
    timeout = 12

    def do_GET(self):
        path = urlsplit(self.path).path
        name = path[1:] or "index.html"
        try:
            data = asset(name)
        except FileNotFoundError:
            self.send_error(404)
            return
        self.send_response(200)
        self.send_header("Content-Type", TYPES[Path(name).suffix] + "; charset=UTF-8")
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Length", str(len(data)))
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Content-Security-Policy", "default-src 'self'; style-src 'unsafe-inline'; img-src 'self' data:; frame-ancestors 'none'; base-uri 'none'")
        self.end_headers()
        self.wfile.write(data)


if __name__ == "__main__":
    parser = ArgumentParser()
    parser.add_argument("--port", type=int, default=0)
    parser.add_argument("--open", action="store_true")
    args = parser.parse_args()
    with DemoServer(("127.0.0.1", args.port), Demo) as server:
        url = f"http://127.0.0.1:{server.server_port}/"
        print(url, flush=True)
        if args.open:
            webbrowser.open(url)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass
