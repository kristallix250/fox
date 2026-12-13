#!/usr/bin/env python3
# SPDX-License-Identifier: AGPL-3.0-or-later
# Copyright (c) 2026 SÆPHRiX
"""Enzo-Oberflaeche 1.3.2 mit Schatten-3D-Avatar (Fox 1.3.2).

- bindet ausschliesslich an 127.0.0.1 (Loopback); jede andere Adresse wird abgelehnt
- alles ausser der Anmeldeseite und dem Login braucht eine Sitzung (Zugangscode aus einer Datei, nie im Quelltext)
- ohne Sitzung: 401 (API) bzw. Anmeldeseite; nichts oeffentlich ohne Login
- offline: keine externen Quellen, kein CDN; Content-Security-Policy erlaubt nur eigene Inhalte
- beantwortet Fragen ueber den Fox-Kern 1.3.2 (Verfassung B, Effekte, Sandbox); nichts wird ausgefuehrt

Start:
    ENZO_UI_CODE_DATEI=/pfad/zur/code-datei python3 oberflaeche.py        # Port 8890, nur 127.0.0.1
"""
from __future__ import annotations

import hmac
import ipaddress
import json
import os
import secrets
import sys
import threading
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

HIER = Path(__file__).resolve().parent
UI = HIER / "ui"
KERN = HIER.parent / "fox-kern"
if str(KERN) not in sys.path:
    sys.path.insert(0, str(KERN))

from fox_kern_instanzen import FoxKernInstanzen          # noqa: E402
from fox_kern_instanzen import verfassung as VERF        # noqa: E402

VERSION = "1.3.2"
SITZUNG_TTL = 12 * 3600
MAX_BODY = 8192
STATISCH = {
    "/style.css": ("style.css", "text/css; charset=utf-8"),
    "/app.js": ("app.js", "application/javascript; charset=utf-8"),
    "/schatten-3d.html": ("schatten-3d.html", "text/html; charset=utf-8"),
}
CSP = "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; frame-src 'self'; frame-ancestors 'self'; base-uri 'none'; form-action 'self'"


def loopback(host: str) -> str:
    h = "127.0.0.1" if host == "localhost" else host
    try:
        if not ipaddress.ip_address(h).is_loopback:
            raise ValueError
    except ValueError:
        raise ValueError("Die Enzo-Oberflaeche bindet nur an 127.0.0.1 (nicht an %s)." % host) from None
    return h


def code_lesen() -> str:
    pfad = os.environ.get("ENZO_UI_CODE_DATEI", "")
    if pfad:
        try:
            c = Path(pfad).read_text(encoding="utf-8").strip()
            if len(c) >= 8:
                return c
        except OSError:
            pass
    return ""


class Oberflaeche:
    def __init__(self, host: str = "127.0.0.1", port: int = 8890, code: str | None = None):
        self.host = loopback(host)
        self.port = int(port)
        self.code = code if code is not None else code_lesen()
        self.sitzungen: dict[str, float] = {}
        self.fehlversuche: list[float] = []
        self.lock = threading.Lock()
        self.fox: FoxKernInstanzen | None = None
        self.server: ThreadingHTTPServer | None = None
        self.thread: threading.Thread | None = None

    # --- Lebenszyklus ---
    def starten(self) -> "Oberflaeche":
        if not self.code:
            raise RuntimeError("Kein Zugangscode: ENZO_UI_CODE_DATEI setzen (mindestens 8 Zeichen). Ohne Code startet die Oberflaeche nicht.")
        self.fox = FoxKernInstanzen().starten()
        self.server = _Server((self.host, self.port), _Handler)
        self.server.app = self
        self.port = self.server.server_address[1]
        self.thread = threading.Thread(target=self.server.serve_forever, kwargs={"poll_interval": 0.2}, daemon=True, name="enzo-oberflaeche")
        self.thread.start()
        return self

    def stoppen(self) -> None:
        if self.server:
            self.server.shutdown()
            self.server.server_close()
        if self.thread:
            self.thread.join(timeout=5)
        if self.fox:
            self.fox.stoppen()
        self.server = None
        self.thread = None

    # --- Sitzungen ---
    def anmelden(self, code: str) -> str | None:
        jetzt = time.time()
        with self.lock:
            self.fehlversuche = [t for t in self.fehlversuche if t > jetzt - 60]
            if len(self.fehlversuche) >= 10:
                return None
        if not hmac.compare_digest(str(code).encode(), self.code.encode()):
            with self.lock:
                self.fehlversuche.append(jetzt)
            time.sleep(0.2)
            return None
        sid = secrets.token_urlsafe(32)
        with self.lock:
            self.sitzungen[sid] = jetzt + SITZUNG_TTL
        return sid

    def sitzung_ok(self, sid: str) -> bool:
        if not sid:
            return False
        with self.lock:
            bis = self.sitzungen.get(sid, 0)
            if bis < time.time():
                self.sitzungen.pop(sid, None)
                return False
        return True

    def abmelden(self, sid: str) -> None:
        with self.lock:
            self.sitzungen.pop(sid, None)

    # --- Fragen ---
    def frage(self, text: str) -> dict:
        r = self.fox.frage(text[:2000], "gast", 1)
        e = (r.get("ergebnisse") or [{}])[0]
        effekte = e.get("effekte") or []
        farbe = name = None
        for ef in effekte:
            if ef.get("farbe_hex"):
                farbe, name = ef["farbe_hex"][0], ef.get("farbe")
                break
        return {"antwort": VERF.bereinigen(r.get("antwort") or ""), "quelle": e.get("quelle"), "verfassung": e.get("verfassung"),
                "effekte": [x.get("id") for x in effekte], "effekt_farbe": farbe, "effekt_name": name,
                "freigabe_noetig": bool(e.get("freigabe_noetig")), "ausgefuehrt": False,
                "zustaende": {"waehrend_bearbeitung": "thinking", "waehrend_antwort": "speaking", "sonst": "idle"}}


class _Server(ThreadingHTTPServer):
    daemon_threads = True
    allow_reuse_address = True
    app: Oberflaeche


class _Handler(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"

    def log_message(self, *a):
        pass

    def _kopf(self, code: int, typ: str, laenge: int, extra: list[str] | None = None) -> None:
        self.send_response(code)
        self.send_header("Content-Type", typ)
        self.send_header("Content-Length", str(laenge))
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Referrer-Policy", "no-referrer")
        self.send_header("Content-Security-Policy", CSP)
        for h in extra or []:
            self.send_header(*h.split(": ", 1))
        self.end_headers()

    def _send(self, code: int, body: bytes, typ: str = "application/json; charset=utf-8", extra=None) -> None:
        self._kopf(code, typ, len(body), extra)
        self.wfile.write(body)

    def _json(self, code: int, obj: dict, extra=None) -> None:
        self._send(code, json.dumps(obj, ensure_ascii=False).encode(), extra=extra)

    def _sid(self) -> str:
        for teil in self.headers.get("Cookie", "").split(";"):
            k, _, v = teil.strip().partition("=")
            if k == "enzo_sitzung":
                return v
        return ""

    def _angemeldet(self) -> bool:
        return self.server.app.sitzung_ok(self._sid())

    def _datei(self, name: str, typ: str) -> None:
        try:
            self._send(200, (UI / name).read_bytes(), typ)
        except OSError:
            self._json(404, {"fehler": "nicht gefunden"})

    def do_GET(self):
        pfad = self.path.split("?", 1)[0]
        if pfad == "/healthz":
            return self._json(200, {"status": "ok", "version": VERSION})
        if pfad in ("/", "/index.html"):
            return self._datei("index.html", "text/html; charset=utf-8")
        if pfad in ("/style.css", "/app.js"):   # nur Gestaltung und Bedienlogik, keine Daten
            return self._datei(*STATISCH[pfad])
        if not self._angemeldet():
            return self._json(401, {"fehler": "Bitte anmelden."})
        if pfad in STATISCH:
            return self._datei(*STATISCH[pfad])
        if pfad == "/api/status":
            s = self.server.app.fox.status()
            return self._json(200, {"status": "ok", "version": VERSION, "verfassung": s.get("verfassung"), "instanzen_oben": s.get("oben")})
        self._json(404, {"fehler": "nicht gefunden"})

    def do_POST(self):
        pfad = self.path.split("?", 1)[0]
        try:
            n = int(self.headers.get("Content-Length", "0"))
            if n > MAX_BODY:
                return self._json(413, {"fehler": "zu gross"})
            d = json.loads(self.rfile.read(n) or b"{}")
            if not isinstance(d, dict):
                raise ValueError
        except Exception:
            return self._json(400, {"fehler": "ungueltig"})
        app = self.server.app
        if pfad == "/api/login":
            sid = app.anmelden(str(d.get("code", "")))
            if not sid:
                return self._json(401, {"fehler": "Anmeldung abgelehnt."})
            return self._json(200, {"status": "angemeldet"}, ["Set-Cookie: enzo_sitzung=%s; HttpOnly; SameSite=Strict; Path=/; Max-Age=%d" % (sid, SITZUNG_TTL)])
        if not self._angemeldet():
            return self._json(401, {"fehler": "Bitte anmelden."})
        if pfad == "/api/logout":
            app.abmelden(self._sid())
            return self._json(200, {"status": "abgemeldet"}, ["Set-Cookie: enzo_sitzung=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0"])
        if pfad == "/api/frage":
            text = str(d.get("auftrag", "")).strip()
            if not text:
                return self._json(400, {"fehler": "auftrag fehlt"})
            return self._json(200, app.frage(text))
        self._json(404, {"fehler": "nicht gefunden"})


def main() -> int:
    o = Oberflaeche(host=os.environ.get("ENZO_UI_HOST", "127.0.0.1"), port=int(os.environ.get("ENZO_UI_PORT", "8890")))
    try:
        o.starten()
    except RuntimeError as e:
        print(e, file=sys.stderr)
        return 2
    print("Enzo-Oberflaeche %s auf http://%s:%d (nur lokal, nur mit Anmeldung)" % (VERSION, o.host, o.port), flush=True)
    try:
        while True:
            time.sleep(3600)
    except KeyboardInterrupt:
        o.stoppen()
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
