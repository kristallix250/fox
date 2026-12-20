# SPDX-License-Identifier: AGPL-3.0-or-later
# Copyright (c) 2026 SÆPHRiX
"""Das Paket: fünf Fox-Kerninstanzen in einem Prozess, mit Verteiler und Konsens."""
from __future__ import annotations

from pathlib import Path

from . import effekte as EFF
from . import architektur as ARCH
from .enzo_sentinel import EnzoSentinel
from .instanz import FoxInstanz, LokalesModell, wissen_laden, VERSION, VERFASSUNG_STAND


def _woerter(t: str) -> set[str]:
    return {w.lower().strip(".,!?:;()\"'") for w in t.split() if len(w) > 2}


def konsens(ergebnisse: list[dict]) -> tuple[dict | None, float]:
    """Wählt die Antwort, die den anderen am ähnlichsten ist (wie im Klon-Verteiler)."""
    ok = [e for e in ergebnisse if e.get("antwort")]
    if not ok:
        return None, 0.0
    if len(ok) == 1:
        return ok[0], 1.0
    mengen = [_woerter(e["antwort"]) for e in ok]
    def sim(a, b):
        return len(a & b) / max(1, len(a | b))
    punkte = [sum(sim(mengen[i], mengen[j]) for j in range(len(ok)) if j != i) / (len(ok) - 1) for i in range(len(ok))]
    i = max(range(len(ok)), key=lambda k: punkte[k])
    return ok[i], round(punkte[i], 3)


class FoxKernInstanzen:
    """Startet fox-01 bis fox-05. Kein eigenes Deployment, keine GPU nötig (Regelmodus)."""

    ANZAHL = 5

    def __init__(self, modell: LokalesModell | None = None, muster_ordner: Path | None = None, zustand_ordner: Path | None = None, sentinel: bool = False, nexus=None):
        self.nexus = nexus
        wissen = wissen_laden()
        modell = modell or LokalesModell()
        self.instanzen = [FoxInstanz(n, wissen, modell, muster_ordner, zustand_ordner) for n in range(1, self.ANZAHL + 1)]
        # Enzo-Sentinel (nur lesen, nur 127.0.0.1, nur wenn der Schalter in extras aktiv steht)
        self.sentinel = EnzoSentinel(port=0, snapshot=self._lage) if sentinel else None

    def starten(self) -> "FoxKernInstanzen":
        for i in self.instanzen:
            i.starten()
        if self.sentinel:
            self.sentinel.starten()
        return self

    def stoppen(self) -> None:
        if self.sentinel:
            self.sentinel.stoppen()
        for i in self.instanzen:
            i.stoppen()

    def __enter__(self):
        return self.starten()

    def __exit__(self, *a):
        self.stoppen()

    def waehle(self, text: str) -> FoxInstanz:
        """Routing nach Fachgebiet; ohne Treffer übernimmt fox-01 (wissen-suche)."""
        if text.strip().startswith("/"):
            return self.instanzen[0]
        beste = max(self.instanzen, key=lambda i: (i.passt(text), -i.nr))
        return beste if beste.passt(text) > 0 else self.instanzen[0]

    def frage(self, text: str, absender: str = "gast", klone: int = 1) -> dict:
        """klone=1: eine passende Instanz. klone=2..5: mehrere Instanzen, Konsens wählt die beste Antwort."""
        if self.nexus is not None:
            return self.nexus.invoke(self._frage, text, absender, klone)
        return self._frage(text, absender, klone)

    def _frage(self, text: str, absender: str, klone: int) -> dict:
        klone = max(1, min(self.ANZAHL, int(klone)))
        klone = max(klone, EFF.klone_mindestens(text, self.ANZAHL))   # Dimensionsdoppelgaenger: mindestens 2 Kopien, nie ueber 5
        erste = self.waehle(text)
        reihe = [erste] + [i for i in self.instanzen if i is not erste]
        gewaehlt = reihe[:klone]
        ergebnisse = [i.frage(text, absender) for i in gewaehlt]
        best, score = konsens(ergebnisse)
        return {"auftrag": text, "klone": klone, "antwort": best and best["antwort"], "gewaehlt": best and best["instanz"],
                "konsens_score": score, "ergebnisse": ergebnisse}

    def _lage(self) -> dict:
        lage = {"instanzen": self.ANZAHL, "oben": sum(1 for i in self.instanzen if i.laeuft), "bearbeitet": {i.name: i.bearbeitet for i in self.instanzen}}
        if self.nexus is not None:
            lage["nexus"] = self.nexus.snapshot()
        return lage

    def status(self) -> dict:
        modell = self.instanzen[0].modell
        oben = [i.name for i in self.instanzen if i.laeuft]
        return {"version": VERSION, "verfassung": VERFASSUNG_STAND, "architektur": ARCH.ARCHITEKTUR["metapher"],
                "sentinel": self.sentinel.info() if self.sentinel else {"aktiv": False, "hinweis": "nicht angefordert"}, "instanzen": self.ANZAHL, "oben": len(oben), "namen": oben,
                "backend": "gpu" if modell.verfuegbar() else "regeln",
                "fachgebiete": {i.name: i.fach for i in self.instanzen},
                "bearbeitet": {i.name: i.bearbeitet for i in self.instanzen}}
