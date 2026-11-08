"""Loopback-only D preview. The UI adapter and optional D overlays are not app modules."""
from __future__ import annotations

import argparse
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import mimetypes
from pathlib import Path
from urllib.parse import unquote, urlsplit


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--vendor", required=True, type=Path,
                        help="Local htm@3.1.1/preact/standalone.module.js download")
    parser.add_argument("--overlay", action="append", default=[], type=Path,
                        help="Optional D3 or D6 worktree; only static files are served")
    parser.add_argument("--port", type=int, default=8767)
    args = parser.parse_args()
    root = Path(__file__).resolve().parents[1]
    roots = [path.resolve() / "static" for path in args.overlay] + [root / "static"]
    vendor = args.vendor.read_bytes()

    class Handler(BaseHTTPRequestHandler):
        def do_GET(self):
            path = unquote(urlsplit(self.path).path)
            if path == "/":
                path = "/static/dev.html"
            if path == "/static/js/ui.js":
                body = b"// Disposable preview adapter; C owns the production module.\nexport * from '/_preview/vendor.mjs';\n"
                content_type = "text/javascript"
            elif path == "/_preview/vendor.mjs":
                body, content_type = vendor, "text/javascript"
            else:
                if not path.startswith("/static/"):
                    self.send_error(404); return
                found = None
                for base in roots:
                    candidate = (base / path.removeprefix("/static/")).resolve()
                    if candidate.is_relative_to(base) and candidate.is_file():
                        found = candidate; break
                if found is None:
                    self.send_error(404); return
                body = found.read_bytes()
                content_type = mimetypes.guess_type(found)[0] or "application/octet-stream"
            self.send_response(200)
            self.send_header("Content-Type", content_type)
            self.send_header("Content-Length", str(len(body)))
            self.send_header("Cache-Control", "no-store")
            self.end_headers()
            self.wfile.write(body)

        def do_POST(self):
            # Local telemetry is discarded; no backend, account or LLM is connected.
            if self.path != "/api/events":
                self.send_error(404); return
            self.send_response(204); self.end_headers()

        def log_message(self, *_args):
            pass

    print(f"Preview only: http://localhost:{args.port}/ (Ctrl-C to stop)", flush=True)
    ThreadingHTTPServer(("127.0.0.1", args.port), Handler).serve_forever()


if __name__ == "__main__":
    main()
