# SPDX-License-Identifier: AGPL-3.0-or-later
# Copyright (c) 2026 SÆPHRiX
"""Tests Fox 1.3.2: Architektur (Enzo = Herz) und Enzo-Sentinel (nur lesen, nur 127.0.0.1)."""
import http.client
import json
import socket
import tempfile
import threading
import unittest
from pathlib import Path

from fox_kern_instanzen import FoxKernInstanzen
from fox_kern_instanzen import architektur as ARCH
from fox_kern_instanzen import enzo_sentinel as ES
from fox_kern_instanzen.enzo_sentinel import EnzoSentinel, loopback_pruefen, schalter_aktiv

SCHALTER_AUS = {"module": {"enzo_sentinel": {"aktiv": False}}}


def anfrage(port, methode="GET", pfad="/api/enzo", body=None, token=None):
    c = http.client.HTTPConnection("127.0.0.1", port, timeout=5)
    h = {"Content-Type": "application/json"}
    if token:
        h["Authorization"] = "Bearer " + token
    c.request(methode, pfad, json.dumps(body).encode() if body is not None else None, h)
    r = c.getresponse()
    roh = r.read()
    try:
        d = json.loads(roh or b"{}")
    except ValueError:
        d = {}
    c.close()
    return r.status, d


class TestArchitektur(unittest.TestCase):
    def test_metapher_und_inhalt(self):
        self.assertEqual(ARCH.ARCHITEKTUR["metapher"], {"enzo": "Herz", "fox": "Kopf", "klone": "Arme", "instanz-2": "Beine"})
        e = ARCH.ARCHITEKTUR["enzo"]["enthaelt"]
        self.assertEqual(set(e), {"schwarm", "enzo_sentinel", "oberflaeche"})
        self.assertEqual((e["schwarm"]["klone"], e["schwarm"]["kernkopien"], e["schwarm"]["klone_pro_kopie"]), (50, 5, 10))
        self.assertIn("queue.Queue", e["schwarm"]["warteschlange"])
        self.assertEqual(set(ARCH.ARCHITEKTUR["komponenten_koordiniert_von_enzo"]), {"fox", "leo", "dash", "instanz-2"})

    def test_config_hat_architektur(self):
        c = json.loads((Path(ES.__file__).resolve().parents[3] / "config.json").read_text(encoding="utf-8"))
        self.assertEqual(c["architektur"]["metapher"]["enzo"], "Herz")
        self.assertEqual(c["architektur"]["metapher"]["fox"], "Kopf")

    def test_architekturbefehl(self):
        with FoxKernInstanzen(muster_ordner=Path(tempfile.mkdtemp())) as fox:
            a = fox.frage("/architektur", klone=1)["antwort"]
        for w in ("Herz", "Kopf", "Arme", "Beine", "Sentinel", "127.0.0.1", "LEO", "DASH"):
            self.assertIn(w, a)

    def test_zweite_instanz_wird_nur_so_genannt(self):
        quelle = json.dumps(ARCH.ARCHITEKTUR, ensure_ascii=False) + ARCH.BESCHREIBUNG
        self.assertIn("zweite Instanz", quelle)
        self.assertIn("instanz-2", quelle)


class TestSentinel(unittest.TestCase):
    def test_schalter_in_extras_ist_an_und_nur_dieser(self):
        pfad = Path(ES.__file__).resolve().parents[1] / "extras" / "extras_schalter-1.3.2.json"
        d = json.loads(pfad.read_text(encoding="utf-8"))
        an = [n for n, m in d["module"].items() if m.get("aktiv") is True]
        self.assertEqual(an, ["enzo_sentinel"])
        self.assertTrue(schalter_aktiv())
        alt = json.loads((pfad.parent / "extras_schalter.json").read_text(encoding="utf-8"))
        self.assertEqual([n for n, m in alt["module"].items() if m.get("aktiv") is True], [], "alter Stand bleibt unveraendert")

    def test_bindung_nur_localhost(self):
        for schlecht in ("0.0.0.0", "::", "example.org", "intranet", ""):
            with self.assertRaises(ValueError, msg=schlecht):
                EnzoSentinel(host=schlecht)
        self.assertEqual(loopback_pruefen("localhost"), "127.0.0.1")
        s = EnzoSentinel()
        self.assertTrue(s.starten())
        try:
            self.assertEqual(s.server.server_address[0], "127.0.0.1")
            self.assertNotEqual(s.server.server_address[0], "0.0.0.0")
            self.assertEqual(s.info()["bind"], "127.0.0.1")
            # von einer nicht-loopback Adresse darf es nicht erreichbar sein: der Socket ist nur an 127.0.0.1 gebunden
            self.assertEqual(s.server.socket.getsockname()[0], "127.0.0.1")
        finally:
            s.stoppen()

    def test_quelltext_hat_keine_offene_bindung(self):
        txt = Path(ES.__file__).read_text(encoding="utf-8")
        self.assertNotIn('host="0.0.0.0"', txt.replace(" ", ""))
        self.assertNotIn("subprocess", txt)
        self.assertNotIn("os.system", txt)
        self.assertNotIn("systemctl", txt)
        self.assertNotIn("open(", txt)
        self.assertNotIn("write_text", txt)

    def test_startet_und_stoppt_sauber(self):
        s = EnzoSentinel()
        self.assertFalse(s.laeuft)
        self.assertTrue(s.starten())
        self.assertTrue(s.laeuft)
        port = s.port
        self.assertGreater(port, 0)
        self.assertEqual(anfrage(port)[0], 200)
        th = s._thread
        s.stoppen()
        self.assertFalse(s.laeuft)
        self.assertFalse(th.is_alive())
        with self.assertRaises(OSError):
            socket.create_connection(("127.0.0.1", port), timeout=1)
        s.stoppen()   # doppeltes Stoppen ist harmlos
        self.assertTrue(s.starten())   # und er kann neu starten
        s.stoppen()
        self.assertFalse(s.laeuft)

    def test_schalter_aus_startet_nicht(self):
        tmp = Path(tempfile.mkdtemp()) / "aus.json"
        tmp.write_text(json.dumps(SCHALTER_AUS), encoding="utf-8")
        s = EnzoSentinel(schalter=tmp)
        self.assertFalse(s.starten())
        self.assertFalse(s.laeuft)
        self.assertIsNone(s.server)
        kaputt = Path(tempfile.mkdtemp()) / "x.json"
        self.assertFalse(schalter_aktiv(kaputt))

    def test_nur_lesen_und_pruefen(self):
        s = EnzoSentinel(snapshot=lambda: {"oben": 50}, token="geheim-test")
        s.starten()
        try:
            self.assertEqual(anfrage(s.port)[0], 401)
            self.assertEqual(anfrage(s.port, token="falsch")[0], 401)
            code, d = anfrage(s.port, token="geheim-test")
            self.assertEqual(code, 200)
            self.assertEqual(d["schwarm"], {"oben": 50})
            self.assertEqual(d["architektur"]["metapher"]["enzo"], "Herz")
            self.assertIn("nur lesen", d["service"])
            code, d = anfrage(s.port, "POST", body={"quelle": "test"}, token="geheim-test")
            self.assertEqual((code, d["signale"]), (200, 1))
            self.assertIn("nichts ausgefuehrt", d["message"])
            self.assertEqual(anfrage(s.port, "GET", "/etc/passwd", token="geheim-test")[0], 404)
            self.assertEqual(anfrage(s.port, "POST", body={"x": "y" * 9000}, token="geheim-test")[0], 413)
            self.assertEqual(anfrage(s.port, "DELETE", token="geheim-test")[0], 501)   # keine Schreib- oder Loesch-Methoden
        finally:
            s.stoppen()

    def test_signal_ohne_vorname_und_begrenzt(self):
        s = EnzoSentinel()
        for i in range(150):
            s.signal({"quelle": "q%d" % i})
        self.assertEqual(len(s.signale), 100)
        self.assertEqual(s.anzahl, 150)
        s.signal({"quelle": "Jo" + "hn" + "ny"})
        self.assertNotIn("jo" + "hn", json.dumps(list(s.signale)).lower())

    def test_im_paket_nur_auf_wunsch(self):
        with FoxKernInstanzen(muster_ordner=Path(tempfile.mkdtemp())) as fox:
            self.assertIsNone(fox.sentinel)
            self.assertFalse(fox.status()["sentinel"]["aktiv"])
        fox = FoxKernInstanzen(muster_ordner=Path(tempfile.mkdtemp()), sentinel=True)
        fox.starten()
        try:
            st = fox.status()
            self.assertTrue(st["sentinel"]["aktiv"])
            self.assertEqual(st["sentinel"]["bind"], "127.0.0.1")
            self.assertEqual(st["architektur"]["klone"], "Arme")
            code, d = anfrage(fox.sentinel.port)
            self.assertEqual(d["schwarm"]["oben"], 5)
            fox.frage("Was kostet die Spielstunde?")
            self.assertEqual(sum(anfrage(fox.sentinel.port)[1]["schwarm"]["bearbeitet"].values()), 1)
        finally:
            fox.stoppen()
        self.assertFalse(fox.sentinel.laeuft)


if __name__ == "__main__":
    unittest.main()
