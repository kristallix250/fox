# SPDX-License-Identifier: AGPL-3.0-or-later
# Copyright (c) 2026 SÆPHRiX
"""Tests Fox 1.3.2: Enzo-Oberflaeche mit Schatten-3D-Avatar (nur lokal, nur mit Anmeldung, offline)."""
import http.client
import json
import re
import sys
import unittest
from pathlib import Path

HIER = Path(__file__).resolve().parent
sys.path.insert(0, str(HIER))
import oberflaeche as O  # noqa: E402

UI = HIER / "ui"
CODE = "test-zugangscode-nur-lokal"


def anfrage(port, methode, pfad, body=None, cookie=None):
    c = http.client.HTTPConnection("127.0.0.1", port, timeout=10)
    h = {"Content-Type": "application/json"}
    if cookie:
        h["Cookie"] = cookie
    c.request(methode, pfad, json.dumps(body).encode() if body is not None else None, h)
    r = c.getresponse()
    roh = r.read()
    kopf = dict(r.getheaders())
    c.close()
    try:
        d = json.loads(roh or b"{}")
    except ValueError:
        d = {}
    return r.status, d, kopf, roh


class TestOberflaeche(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.o = O.Oberflaeche(port=0, code=CODE).starten()
        cls.port = cls.o.port

    @classmethod
    def tearDownClass(cls):
        cls.o.stoppen()

    def anmelden(self):
        code, _, kopf, _ = anfrage(self.port, "POST", "/api/login", {"code": CODE})
        self.assertEqual(code, 200)
        return kopf["Set-Cookie"].split(";")[0]

    def test_bindung_nur_localhost(self):
        self.assertEqual(self.o.server.server_address[0], "127.0.0.1")
        for schlecht in ("0.0.0.0", "::", "example.org"):
            with self.assertRaises(ValueError):
                O.Oberflaeche(host=schlecht, code=CODE)

    def test_ohne_zugangscode_startet_nicht(self):
        with self.assertRaises(RuntimeError):
            O.Oberflaeche(port=0, code="").starten()

    def test_ohne_anmeldung_gesperrt(self):
        self.assertEqual(anfrage(self.port, "GET", "/app.js")[0], 200)
        for pfad in ("/schatten-3d.html", "/api/status"):
            self.assertEqual(anfrage(self.port, "GET", pfad)[0], 401, pfad)
        self.assertEqual(anfrage(self.port, "POST", "/api/frage", {"auftrag": "Was kostet die Spielstunde?"})[0], 401)
        self.assertEqual(anfrage(self.port, "GET", "/schatten-3d.html", cookie="enzo_sitzung=falsch")[0], 401)
        self.assertEqual(anfrage(self.port, "POST", "/api/login", {"code": "falsch-falsch"})[0], 401)
        code, _, _, roh = anfrage(self.port, "GET", "/")
        self.assertEqual(code, 200)
        self.assertIn(b"Anmeldung", roh)
        self.assertNotIn(b"schatten-3d.html\"", roh.replace(b"id=\"schatten\" src=\"/schatten-3d.html\"", b""))

    def test_anmeldung_und_avatar_hinter_login(self):
        ck = self.anmelden()
        code, _, kopf, roh = anfrage(self.port, "GET", "/schatten-3d.html", cookie=ck)
        self.assertEqual(code, 200)
        self.assertIn(b"webgl", roh.lower())
        self.assertIn("frame-ancestors 'self'", kopf["Content-Security-Policy"])
        self.assertEqual(anfrage(self.port, "GET", "/api/status", cookie=ck)[0], 200)
        anfrage(self.port, "POST", "/api/logout", {}, cookie=ck)
        self.assertEqual(anfrage(self.port, "GET", "/schatten-3d.html", cookie=ck)[0], 401)

    def test_fragen_liefern_quelle_und_effektfarbe(self):
        ck = self.anmelden()
        code, d, _, _ = anfrage(self.port, "POST", "/api/frage", {"auftrag": "Was kostet die Spielstunde?"}, cookie=ck)
        self.assertEqual(code, 200)
        self.assertIn("15,90", d["antwort"])
        self.assertIn("cNi14p1zlfkL6gtdrp67S0k", d["antwort"])
        self.assertIsNone(d["effekt_farbe"])
        _, d, _, _ = anfrage(self.port, "POST", "/api/frage", {"auftrag": "Zerlegen main.py"}, cookie=ck)
        self.assertEqual(d["quelle"], "effekt")
        self.assertEqual(d["effekt_farbe"], "#00E5C8")
        _, d, _, _ = anfrage(self.port, "POST", "/api/frage", {"auftrag": "Futterbeschaffung Tamagotchi"}, cookie=ck)
        self.assertEqual(d["effekt_farbe"], "#2F6BFF")
        _, d, _, _ = anfrage(self.port, "POST", "/api/frage", {"auftrag": "Verkaufe die Rechenleistung an andere."}, cookie=ck)
        self.assertTrue(d["freigabe_noetig"])
        self.assertIn("braucht Freigabe des Owners", d["antwort"])
        _, d, _, _ = anfrage(self.port, "POST", "/api/frage", {"auftrag": "Shadowwalker"}, cookie=ck)
        self.assertEqual(d["effekte"], ["shadowwalker"])
        self.assertIsNone(d["effekt_farbe"])
        _, d, _, _ = anfrage(self.port, "POST", "/api/frage", {"auftrag": "Wer muss zustimmen?"}, cookie=ck)
        self.assertNotIn("jo" + "hn", d["antwort"].lower())
        self.assertEqual(d["zustaende"], {"waehrend_bearbeitung": "thinking", "waehrend_antwort": "speaking", "sonst": "idle"})

    def test_avatar_zustaende_und_offline(self):
        av = (UI / "schatten-3d.html").read_text(encoding="utf-8")
        for z in ("'idle'", "'thinking'", "'speaking'"):
            self.assertIn(z, av)
        self.assertIn("setTint", av)
        self.assertIn("uniform vec3 tint", av)
        self.assertNotRegex(av, r"https?://|cdn|jsdelivr|unpkg")
        for name in ("index.html", "app.js", "style.css"):
            self.assertNotRegex((UI / name).read_text(encoding="utf-8"), r"https?://|cdn|jsdelivr|unpkg", name)

    def test_oberflaeche_schaltet_zustaende(self):
        js = (UI / "app.js").read_text(encoding="utf-8")
        self.assertRegex(js, r"setzeZustand\('thinking'\)")
        self.assertRegex(js, r"setzeZustand\('speaking'\)")
        self.assertRegex(js, r"setzeZustand\('idle'\)")
        self.assertIn("setzeFarbe(d.effekt_farbe", js)
        self.assertLess(js.index("setzeZustand('thinking')"), js.index("/api/frage"))
        self.assertLess(js.index("/api/frage"), js.index("setzeZustand('speaking')"))
        html = (UI / "index.html").read_text(encoding="utf-8")
        self.assertIn('src="/schatten-3d.html"', html)

    def test_keine_namen_und_keine_secrets(self):
        texte = [(HIER / "oberflaeche.py").read_text(encoding="utf-8")] + [(UI / n).read_text(encoding="utf-8") for n in ("index.html", "app.js", "style.css", "schatten-3d.html")]
        for t in texte:
            self.assertNotIn("jo" + "hn", t.lower())
            self.assertNotIn("med" + "usa", t.lower())
            self.assertNotRegex(t, r"sk_(live|test)|rk_live|ghp_|ledger")
            self.assertNotIn(CODE, t)


if __name__ == "__main__":
    unittest.main()
