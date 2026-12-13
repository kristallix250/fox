# SPDX-License-Identifier: AGPL-3.0-or-later
# Copyright (c) 2026 SÆPHRiX
"""Enzo-Sentinel 1.3.2: Waechter im Herz (ENZO). NUR LESEN UND BEOBACHTEN.

Sicherheitsregeln (fest):
- bindet ausschliesslich an Loopback (127.0.0.1); jede andere Adresse, auch 0.0.0.0, wird abgelehnt
- keine neue Firewall-Regel, kein oeffentlicher Zugang; Zugriff mit Bearer-Token, wenn eines gesetzt ist
- stoppt, startet oder aendert keine Dienste, ruft keine Prozesse auf, schreibt keine Dateien
- startet nur, wenn der Schalter in extras/extras_schalter-1.3.2.json  module.enzo_sentinel.aktiv == true  steht
Das Original (quellcode/sentinel.py) lauschte auf allen Schnittstellen und bleibt unveraendert und AUS.
"""
from __future__ import annotations

import collections
import hmac
import ipaddress
import json
import os
import threading
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

from . import architektur as ARCH
from . import verfassung as VERF

VERSION = "1.3.2"
HIER = Path(__file__).resolve().parent
SCHALTER_PFAD = Path(os.environ.get("FOX_EXTRAS_SCHALTER", str(HIER.parent / "extras" / "extras_schalter-1.3.2.json")))
MAX_BODY = 4096


def schalter_aktiv(pfad: Path | None = None) -> bool:
    try:
        d = json.loads((pfad or SCHALTER_PFAD).read_text(encoding="utf-8"))
        return d["module"]["enzo_sentinel"].get("aktiv") is True
    except (OSError, ValueError, KeyError, TypeError):
        return False


def loopback_pruefen(host: str) -> str:
    h = "127.0.0.1" if host == "localhost" else host
    try:
        if not ipaddress.ip_address(h).is_loopback:
            raise ValueError
    except ValueError:
        raise ValueError("Enzo-Sentinel bindet nur an 127.0.0.1 (nicht an %s)." % host) from None
    return h


class EnzoSentinel:
    def __init__(self, host: str = "127.0.0.1", port: int = 0, snapshot=None, token: str | None = None, schalter: Path | None = None):
        self.host = loopback_pruefen(host)
        self.port = int(port)
        self.snapshot = snapshot
        self.token = token
        self.schalter = schalter
        self.signale: collections.deque = collections.deque(maxlen=100)
        self.anzahl = 0
        self.server: ThreadingHTTPServer | None = None
        self._thread: threading.Thread | None = None
        self._l = threading.Lock()

    # --- Lebenszyklus ---
    def starten(self) -> bool:
        """True = laeuft. False = Schalter aus (es wird nichts gestartet)."""
        if self.laeuft:
            return True
        if not schalter_aktiv(self.schalter):
            return False
        self.server = _Server((self.host, self.port), _Handler)
        self.server.sentinel = self
        self.port = self.server.server_address[1]
        self._thread = threading.Thread(target=self.server.serve_forever, kwargs={"poll_interval": 0.2}, name="enzo-sentinel", daemon=True)
        self._thread.start()
        return True

    def stoppen(self) -> None:
        """Stoppt NUR den Sentinel selbst, sonst nichts."""
        if self.server:
            self.server.shutdown()
            self.server.server_close()
        if self._thread:
            self._thread.join(timeout=5)
        self.server = None
        self._thread = None

    @property
    def laeuft(self) -> bool:
        return bool(self._thread and self._thread.is_alive())

    def info(self) -> dict:
        return {"aktiv": self.laeuft, "schalter": schalter_aktiv(self.schalter), "bind": self.host, "port": self.port if self.laeuft else None,
                "modus": "nur lesen", "signale": self.anzahl}

    # --- Inhalt ---
    def lage(self) -> dict:
        schwarm = None
        if self.snapshot:
            try:
                schwarm = self.snapshot()
            except Exception:
                schwarm = {"fehler": "Snapshot nicht verfuegbar"}
        return {"status": "online", "service": "Enzo Sentinel (nur lesen)", "version": VERSION, "bind": self.host,
                "architektur": ARCH.ARCHITEKTUR, "schwarm": schwarm, "signale": self.anzahl}

    def signal(self, daten) -> dict:
        """Protokolliert ein Guard-Signal nur im Speicher (begrenzt). Es wird nichts ausgefuehrt."""
        quelle = VERF.bereinigen(str((daten or {}).get("quelle", "unbekannt"))[:40]) if isinstance(daten, dict) else "unbekannt"
        with self._l:
            self.anzahl += 1
            self.signale.append({"zeit": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()), "quelle": quelle})
            n = self.anzahl
        return {"status": "success", "message": "Enzo Guard Signal empfangen (nur protokolliert, es wird nichts ausgefuehrt)", "signale": n}


class _Server(ThreadingHTTPServer):
    daemon_threads = True
    allow_reuse_address = True
    sentinel: EnzoSentinel


class _Handler(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"

    def log_message(self, *a):
        pass

    def _send(self, code: int, obj: dict) -> None:
        b = json.dumps(obj, ensure_ascii=False).encode()
        self.send_response(code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(b)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(b)

    def _auth(self) -> bool:
        tok = self.server.sentinel.token
        if not tok:
            return True   # nur Loopback erreichbar
        return hmac.compare_digest(self.headers.get("Authorization", "").encode(), ("Bearer " + tok).encode())

    def do_GET(self):
        if not self._auth():
            return self._send(401, {"fehler": "login noetig"})
        if self.path.split("?")[0] == "/api/enzo":
            return self._send(200, self.server.sentinel.lage())
        self._send(404, {"fehler": "unbekannt"})

    def do_POST(self):
        if not self._auth():
            return self._send(401, {"fehler": "login noetig"})
        if self.path.split("?")[0] != "/api/enzo":
            return self._send(404, {"fehler": "unbekannt"})
        try:
            n = int(self.headers.get("Content-Length", "0"))
            if n > MAX_BODY:
                return self._send(413, {"fehler": "zu gross"})
            daten = json.loads(self.rfile.read(n) or b"{}")
        except Exception:
            return self._send(400, {"fehler": "ungueltig"})
        self._send(200, self.server.sentinel.signal(daten))
