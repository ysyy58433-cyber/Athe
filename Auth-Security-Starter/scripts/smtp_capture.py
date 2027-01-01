"""Minimal local SMTP capture server with an HTTP inspection API for integration tests.

Development/testing only. Never use in production.
"""
from __future__ import annotations

import json
import os
import re
import socketserver
import threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from email import message_from_bytes

MESSAGES: list[dict] = []
LOCK = threading.Lock()


class SMTPHandler(socketserver.StreamRequestHandler):
    def handle(self) -> None:
        self.wfile.write(b"220 localhost ESMTP smtp_capture\r\n")
        data_mode = False
        lines: list[bytes] = []
        while True:
            line = self.rfile.readline()
            if not line:
                return
            if data_mode:
                if line in (b".\r\n", b".\n"):
                    data_mode = False
                    raw = b"".join(lines)
                    with LOCK:
                        MESSAGES.append({
                            "to": self.server.current_rcpt,  # type: ignore[attr-defined]
                            "from": self.server.current_from,  # type: ignore[attr-defined]
                            "raw": raw.decode("utf-8", errors="replace"),
                        })
                    lines = []
                    self.wfile.write(b"250 Message accepted\r\n")
                else:
                    lines.append(line[2:] if line.startswith(b"..") else line)
                continue
            cmd = line.decode("utf-8", errors="replace").strip()
            upper = cmd.upper()
            if upper.startswith("EHLO") or upper.startswith("HELO"):
                self.wfile.write(b"250-localhost\r\n250 SIZE 1048576\r\n")
            elif upper.startswith("MAIL FROM:"):
                self.server.current_from = cmd[10:]  # type: ignore[attr-defined]
                self.wfile.write(b"250 OK\r\n")
            elif upper.startswith("RCPT TO:"):
                self.server.current_rcpt = re.sub(r"[<>]", "", cmd[8:]).strip()  # type: ignore[attr-defined]
                self.wfile.write(b"250 OK\r\n")
            elif upper == "DATA":
                data_mode = True
                self.wfile.write(b"354 End data with <CR><LF>.<CR><LF>\r\n")
            elif upper == "RSET" or upper == "NOOP":
                self.wfile.write(b"250 OK\r\n")
            elif upper == "QUIT":
                self.wfile.write(b"221 Bye\r\n")
                return
            else:
                self.wfile.write(b"502 Command not implemented\r\n")


class HTTPHandler(BaseHTTPRequestHandler):
    def log_message(self, fmt: str, *args) -> None:
        return

    def _send(self, code: int, payload: dict) -> None:
        body = json.dumps(payload).encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self) -> None:
        if self.path != "/messages":
            return self._send(404, {"detail": "not found"})
        with LOCK:
            items = []
            for m in MESSAGES:
                msg = message_from_bytes(m["raw"].encode("utf-8"))
                items.append({
                    "to": m["to"],
                    "from": m["from"],
                    "subject": msg.get("Subject", ""),
                    "body": msg.get_payload(decode=True).decode("utf-8", errors="replace") if msg.get_payload(decode=True) else str(msg.get_payload()),
                })
        return self._send(200, {"items": items})

    def do_DELETE(self) -> None:
        with LOCK:
            MESSAGES.clear()
        return self._send(200, {"message": "cleared"})


def main() -> None:
    smtp_port = int(os.environ.get("SMTP_CAPTURE_PORT", "8025"))
    http_port = int(os.environ.get("SMTP_CAPTURE_HTTP_PORT", "8026"))
    socketserver.ThreadingTCPServer.allow_reuse_address = True
    host = os.environ.get("SMTP_CAPTURE_HOST", "127.0.0.1")
    smtp = socketserver.ThreadingTCPServer((host, smtp_port), SMTPHandler)
    http = ThreadingHTTPServer((host, http_port), HTTPHandler)
    threading.Thread(target=http.serve_forever, daemon=True).start()
    print(f"smtp_capture ready: SMTP 127.0.0.1:{smtp_port} HTTP 127.0.0.1:{http_port}", flush=True)
    smtp.serve_forever()


if __name__ == "__main__":
    main()
