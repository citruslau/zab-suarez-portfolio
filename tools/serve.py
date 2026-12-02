"""Preview the same repository subpath used by GitHub Pages."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit
import argparse

PUBLIC = Path(__file__).resolve().parents[1] / 'public'
PREFIX = '/zab-suarez-portfolio/'


class Handler(SimpleHTTPRequestHandler):
    # Windows registry mappings may otherwise classify .mjs as text/plain,
    # which browsers correctly refuse to execute as an ES module.
    extensions_map = {**SimpleHTTPRequestHandler.extensions_map, '.mjs': 'text/javascript', '.js': 'text/javascript'}

    def do_GET(self):
        if self.path == '/':
            self.send_response(302)
            self.send_header('Location', PREFIX)
            self.end_headers()
            return
        super().do_GET()

    def translate_path(self, path):
        path = urlsplit(path).path
        if path.startswith(PREFIX):
            path = '/' + path[len(PREFIX):]
        return super().translate_path(path)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--port', type=int, default=4173)
    args = parser.parse_args()
    handler = partial(Handler, directory=str(PUBLIC))
    print(f'Local: http://127.0.0.1:{args.port}{PREFIX}', flush=True)
    with ThreadingHTTPServer(('127.0.0.1', args.port), handler) as server:
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass
