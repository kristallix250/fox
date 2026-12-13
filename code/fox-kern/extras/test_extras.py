# SPDX-License-Identifier: AGPL-3.0-or-later
# Copyright (c) 2026 SÆPHRiX
import json, unittest
from pathlib import Path
import extras

class T(unittest.TestCase):
    def test_alles_aus(self):
        self.assertEqual(extras.aktive_module(), [])
    def test_aktivieren_ohne_freigabe(self):
        with self.assertRaises(extras.NichtAktiviert):
            extras.aktivieren("trading_simulation")
    def test_aktivieren_mit_freigabe_bleibt_inert(self):
        with self.assertRaises(extras.NichtAktiviert):
            extras.aktivieren("orchestrator_x", freigabe_von_saephrix=True)
    def test_starten_verboten(self):
        with self.assertRaises(extras.NichtAktiviert):
            extras.starten("werkzeug_bauer")
    def test_keine_secrets_und_umbenannt(self):
        q = extras.HIER / "quellcode"
        text = "\n".join(p.read_text(encoding="utf-8", errors="ignore") for p in q.iterdir())
        self.assertNotIn("hostile" + "_subjugated", text)
        self.assertNotRegex(text, r"(sk_live_|sk_test_|[0-9]{8,}:[A-Za-z0-9_-]{30,})")

if __name__ == "__main__":
    unittest.main()
