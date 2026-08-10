#!/usr/bin/env python3
"""Serve Kernel Observatory locally and optionally open a browser."""

from argparse import ArgumentParser, ArgumentTypeError
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import threading
import webbrowser


ROOT = Path(__file__).resolve().parent


class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, format_string, *args):
        print(f"[HTTP] {self.address_string()} — {format_string % args}")


def valid_port(value):
    port = int(value)
    if not 0 <= port <= 65535:
        raise ArgumentTypeError("port must be between 0 and 65535")
    return port


def parse_args():
    parser = ArgumentParser(description="Run the local Kernel Observatory display.")
    parser.add_argument("--port", type=valid_port, default=4173, help="local port (default: 4173)")
    parser.add_argument("--no-browser", action="store_true", help="serve without opening a browser")
    return parser.parse_args()


def main():
    args = parse_args()
    handler = partial(QuietHandler, directory=ROOT)
    server = ThreadingHTTPServer(("127.0.0.1", args.port), handler)
    url = f"http://127.0.0.1:{server.server_port}"

    print(f"Kernel Observatory is running: {url}")
    print("终端界面已启动。按 Ctrl+C 停止服务。 / Press Ctrl+C to stop.")
    if not args.no_browser:
        threading.Timer(0.35, webbrowser.open_new_tab, args=(url,)).start()

    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nKernel Observatory stopped.")
    finally:
        server.server_close()


if __name__ == "__main__":
    main()
