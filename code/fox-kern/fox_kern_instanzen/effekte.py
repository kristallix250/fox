# SPDX-License-Identifier: AGPL-3.0-or-later
# Copyright (c) 2026 SÆPHRiX
"""Fox-Effekte-Tabelle (Fox 1.3.2): Befehlswort -> technische Handlung, Animation, Farbe.

Erkannte Befehle laufen in der Regelkette NACH Sandbox-Verteidigung und Verfassung B. Nichts wird ausgefuehrt:
Aktionen werden vorgemerkt oder aus dem Fox-Wissen beantwortet. Kaiserbefehl setzt nur die hoechste Prioritaet in der
Warteschlange des Verteilers (Prioritaets-Flag) und umgeht weder Sandbox noch Regeln.
Dimensionsdoppelgaenger verlangt mindestens 2 Klone fuer denselben Auftrag (im bestehenden Pool, nie ueber 5 Kopien bzw. 50 Klone).
Befehle mit Aktion "offen" sind nur bekannt; der Owner hat noch keine Handlung beschrieben, es wird nichts erfunden.
"""
from __future__ import annotations

import json
import re
from pathlib import Path

PFAD = Path(__file__).resolve().parent / "fox-effekte-1.3.2.json"


def tabelle() -> dict:
    return json.loads(PFAD.read_text(encoding="utf-8"))


_T = tabelle()
FARBEN = _T["farben"]
BEFEHLE = _T["befehle"]
_UML = (("ä", "(?:ä|ae)"), ("ö", "(?:ö|oe)"), ("ü", "(?:ü|ue)"), ("ß", "(?:ß|ss)"))


def _wort(w: str) -> str:
    p = re.escape(w.lower()).replace("\\ ", r"\s+")
    for a, b in _UML:
        p = p.replace(a, b)
    return p


def _muster(b: dict) -> list[re.Pattern]:
    """Normale Woerter zaehlen ueberall (auch mit /). Mehrdeutige Woerter (Essen, Fressen, Kratzen, Walkuere) nur am Textanfang."""
    out = [re.compile(r"(?<![\w])/?" + _wort(w) + r"(?![\w])", re.I) for w in b.get("woerter", [])]
    out += [re.compile(r"^\s*/?" + _wort(w) + r"(?![\w])", re.I) for w in b.get("woerter_am_anfang", [])]
    return out


_MUSTER = [(b, _muster(b)) for b in BEFEHLE]


def farbe_text(key: str | None) -> str:
    if not key:
        return "offen"
    f = FARBEN[key]
    if f["art"] == "verlauf":
        return "%s (%s)" % (f["name"], " → ".join(f["hex"]))
    return "%s (%s)" % (f["name"], " / ".join(f["hex"]))


def erkennen(text: str) -> list[dict]:
    """Alle erkannten Effekt-Befehle in der Reihenfolge ihres Auftretens (jeder Befehl einmal)."""
    treffer = []
    for b, mus in _MUSTER:
        pos = [m.search(text or "").start() for m in mus if m.search(text or "")]
        if pos:
            treffer.append((min(pos), b))
    treffer.sort(key=lambda x: x[0])
    return [dict(id=b["id"], befehl=b["wort"], handlung=b["handlung"], aktion=b["aktion"], animation=b["animation"],
                 farbe=FARBEN[b["farbe"]]["name"] if b["farbe"] else None, farbe_hex=FARBEN[b["farbe"]]["hex"] if b["farbe"] else [],
                 prioritaet=b.get("prioritaet", "normal"), modifikator=bool(b.get("modifikator")),
                 klone_mindestens=b.get("klone_mindestens", 1))
            for _, b in treffer]


def prioritaet(text: str) -> int:
    """0 = hoechste Prioritaet (Kaiserbefehl), 1 = normal. Nur eine Sortier-Flagge fuer die Warteschlange."""
    return 0 if any(e["id"] == "kaiserbefehl" for e in erkennen(text)) else 1


def klone_mindestens(text: str, maximum: int) -> int:
    """Dimensionsdoppelgaenger: mindestens 2 Klone, nie ueber das Limit des bestehenden Pools."""
    return min(maximum, max([1] + [e["klone_mindestens"] for e in erkennen(text)]))


def _rest(text: str) -> str:
    t = text or ""
    for b, mus in _MUSTER:
        for m in mus:
            t = m.sub(" ", t)
    return re.sub(r"\s+", " ", t).strip(" :,-;.")


def _zeile(e: dict, b: dict, rest: str, wissen_fn) -> str:
    if e["aktion"] == "offen":
        return "%s ist als Befehl bekannt. Die Handlung ist noch offen, es gibt keine Beschreibung vom Owner. Es wurde nichts ausgeführt." % e["befehl"]
    z = "%s: %s, Effekt %s, Farbe %s." % (e["befehl"], e["handlung"], e["animation"], farbe_text(b["farbe"]))
    if b.get("regeln"):
        z += " Regeln: " + b["regeln"]
    if e["aktion"] in ("wissensrecherche", "wissensaufnahme"):
        z += " " + (wissen_fn(rest) if (wissen_fn and rest) else "Nenne mir das Thema, dann suche ich im Fox-Wissen.")
    else:
        z += " Vorgemerkt, nichts wurde ausgeführt; es wartet auf das Ja des Owners (SÆPHRiX)."
    return z


def verarbeiten(text: str, wissen_fn=None) -> dict | None:
    """None = kein Effekt-Befehl. Sonst Antworttext, Effekte, Prioritaet und ggf. Rest fuer die normale Kette
    (nur wenn ausschliesslich Modifikatoren wie Kaiserbefehl / Dimensionsdoppelgaenger vorkommen)."""
    ef = erkennen(text)
    if not ef:
        return None
    rest = _rest(text)
    tab = {b["id"]: b for b in BEFEHLE}
    zeilen = []
    mods = [e for e in ef if e["modifikator"]]
    aktionen = [e for e in ef if not e["modifikator"]]
    for e in mods:
        if e["id"] == "kaiserbefehl":
            zeilen.append("Kaiserbefehl: höchste Auftragspriorität, Effekt %s, Farbe %s. Nur ein Prioritäts-Flag: Sandbox und Regeln gelten unverändert." % (e["animation"], farbe_text("tuerkis_gelb")))
        else:
            zeilen.append("%s: ein zweiter Fox-Klon bearbeitet denselben Auftrag parallel (bestehender Pool, höchstens 5 Kopien × 10 Klone), Effekt %s, Farbe %s." % (e["befehl"], e["animation"], farbe_text(tab[e["id"]]["farbe"])))
    for e in aktionen:
        zeilen.append(_zeile(e, tab[e["id"]], rest, wissen_fn))
    weiter = rest if (mods and not aktionen and rest) else None
    return {"antwort": " ".join(zeilen), "effekte": ef, "prioritaet": "hoechste" if any(e["id"] == "kaiserbefehl" for e in ef) else "normal",
            "aktion": aktionen[0]["aktion"] if aktionen else (mods[0]["aktion"] if mods else None), "weiter_mit": weiter,
            "klone_mindestens": max([1] + [e["klone_mindestens"] for e in ef])}


def uebersicht() -> str:
    z = ["Fox-Effekte (Befehlswort: Handlung, Animation, Farbe):"]
    for b in BEFEHLE:
        if b["aktion"] == "offen":
            z.append("%s: offen." % b["wort"])
        else:
            z.append("%s: %s, %s, %s." % (b["wort"], b["handlung"], b["animation"], farbe_text(b["farbe"])))
    z.append("Kaiserbefehl setzt nur die höchste Priorität in der Warteschlange; Sandbox und Regeln gelten immer.")
    return " ".join(z)
