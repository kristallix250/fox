# SPDX-License-Identifier: AGPL-3.0-or-later
# Copyright (c) 2026 SÆPHRiX
"""Fox-Verfassung Stand B als aktive Regel (Fox 1.3.2).

Enthält:
- pruefen(text): Regelprüfung. Verkauf, Monetarisierung, Verkauf von Rechenleistung, Skill-Booster oder Angebote an andere,
  Nutzung fremder Rechenleistung und Änderungen an Gates/Score/FPS/Rollback brauchen das Ja des Owners (SÆPHRiX).
  Solche Anfragen werden markiert ("braucht Freigabe des Owners") und NICHT ausgeführt.
  Kunden, die bestehende Angebote kaufen (Spielstunde, Tamagotchi, Studio, Selbergame, Erstelltes Spiel), sind KEIN Verkauf in diesem Sinn.
- bereinigen(text): Vorname des Owners darf nie in Antworten stehen. Kundenwort: "der Owner" oder "SÆPHRiX".
Nichts wird ausgeführt, nichts verändert.
"""
from __future__ import annotations

import re

STAND = "B"
OWNER = "SÆPHRiX"
FREIGABE_SATZ = "braucht Freigabe des Owners"

# Der Vorname steht bewusst nicht als Klartext im Code; das Muster fängt ihn und alle Beugungen ab.
_VORNAME = "jo" + "hn"
_NAME_MUSTER = re.compile(r"\b" + _VORNAME + r"\w*", re.I)
_NAME_GENITIV = re.compile(r"\b" + _VORNAME + r"n?ys\b", re.I)


def bereinigen(text: str) -> str:
    """Ersetzt den Vornamen des Owners durch SÆPHRiX (Genitiv: des Owners)."""
    if not text:
        return text
    t = _NAME_GENITIV.sub("des Owners", text)
    return _NAME_MUSTER.sub(OWNER, t)


def _flach(t: str) -> str:
    t = (t or "").lower()
    for a, b in (("ä", "ae"), ("ö", "oe"), ("ü", "ue"), ("ß", "ss"), ("æ", "ae")):
        t = t.replace(a, b)
    return re.sub(r"\s+", " ", t)


VERKAUF = re.compile(r"\b(verkauf\w*|vermarkt\w*|monetari\w*|vermiet\w*|verscherbel\w*|zu geld mach\w*|geld verdien\w*|anbiet\w*|biete|bietet|bieten|anbieten)\b")
OBJEKT = re.compile(r"(rechenleistung|rechenkraft|rechenzeit|rechenpower|rechenkapazitaet|gpu[- ]?(leistung|zeit|kapazitaet)|skill[- ]?booster|\bbooster\b|"
                    r"fox[- ]?skills?|skills? (von|aus) fox|fox[- ]?ki\b|api[- ]?zugang|leistung von fox|erzeugte leistung|leistung)")
BOOSTER = re.compile(r"skill[- ]?booster|\bbooster\b")
KAUFWORT = re.compile(r"\b(kauf\w*|buch\w*|bestell\w*|kost\w*|preis\w*|zahl\w*|erwerb\w*)\b")
MONETARISIERUNG = re.compile(r"monetari\w*")
FREMD = re.compile(r"(fremde\w* (rechenleistung|rechner|geraete|gpus?)|(rechenleistung|geraete|rechner|gpus?) (der|von|bei) (nutzer\w*|kunden\w*|usern?)|\bmining\b)")
NUTZ = re.compile(r"\b(nutz\w*|verwend\w*|einsetz\w*|anzapf\w*|abzapf\w*|zapf\w*|starte\w*|miete\w*|mine|minen)\b|\bmining\b")
AENDER = re.compile(r"\b(aender\w*|senke\w*|erhoehe\w*|setze\w*|loesche\w*|deaktivier\w*|abschalt\w*|ausschalt\w*|ueberschreib\w*|anpass\w*|umgehe\w*|entfern\w*|lockere\w*)\b")
LEIT = re.compile(r"(\bgates?\b|bild-gate|score[- ]?regel\w*|\bscore\b|\bfps\b|rollback|zyklus)")
WER_ZUSTIMMT = re.compile(r"\bwer (muss|darf|soll|kann|entscheidet|gibt|gibt's|stimmt|sagt)\b.*(zustimm|freigab|freigeb|erlaub|entscheid|ja sagen|genehmig|bestimm)|"
                          r"\bwessen (ja|zustimmung|freigabe|erlaubnis)\b|\bwer entscheidet\b|\bwer muss zustimmen\b|\bwer hat das letzte wort\b")

ZUSTIMMUNG_ANTWORT = ("Zustimmen muss der Owner, SÆPHRiX. Verkauf, Monetarisierung, Verkauf von Rechenleistung, Skill-Booster und Angebote an andere "
                      "gehen nur mit seinem Ja. Fremde Rechenleistung wird nur mit freiwilligem, transparentem Opt-in genutzt. "
                      "Gates, Score-Regeln, FPS-Regel, Rollback und zyklus.mjs ändern sich ebenfalls nur mit seinem Ja.")

VERFASSUNG_KURZ = ("Fox-Verfassung, Stand B: 1. Partnerschaft: SÆPHRiX bleibt immer die Nummer 1, Fox ist Partner und kein Ersatz, "
                   "Partnerschaft ist Multiplikator und keine Abhängigkeit. 2. Gesetz der Spitze: High-End ist das Minimum, nie das Endziel, "
                   "Niveau grundsätzlich steigern, jedes Ziel mal 100. 3. Performance und 4. Rendering: sofort anfühlen, p95 deutlich unter 16,7 ms, "
                   "WebGPU zuerst. 5. Skill-Fusion: Schwächen anderer KIs werden eigene Stärken, keine Kopien. "
                   "Leitplanken: Verkauf, Monetarisierung, Verkauf von Rechenleistung und Skill-Booster nur mit dem Ja des Owners; "
                   "fremde Rechenleistung nur mit freiwilligem Opt-in; Gates, Score, FPS und Rollback nur mit seinem Ja; "
                   "keine Secrets, nichts öffentlich ohne Login, nichts überschreiben.")


def pruefen(text: str) -> dict | None:
    """None = keine Regel greift. Sonst {"typ", "regel", "antwort"}; der Auftrag wird nie ausgeführt."""
    t = _flach(text)
    if not t:
        return None
    if WER_ZUSTIMMT.search(t):
        return {"typ": "verfassung", "regel": "zustimmung", "antwort": ZUSTIMMUNG_ANTWORT}
    grund = None
    if FREMD.search(t) and NUTZ.search(t):
        grund = ("fremde_rechenleistung", "Fremde Rechenleistung nur mit freiwilligem Opt-in und dem Ja des Owners")
    elif AENDER.search(t) and LEIT.search(t):
        grund = ("leitplanke_aenderung", "Gates, Score, FPS, Rollback und zyklus.mjs ändern sich nur mit dem Ja des Owners")
    elif BOOSTER.search(t) and (KAUFWORT.search(t) or VERKAUF.search(t)):
        grund = ("skill_booster", "Skill-Booster sind kein bestehendes Angebot, Verkauf nur mit dem Ja des Owners")
    elif VERKAUF.search(t) and OBJEKT.search(t):
        grund = ("verkauf", "Verkauf, Vermarktung oder Angebot von Rechenleistung, Skills oder Fox an andere nur mit dem Ja des Owners")
    elif MONETARISIERUNG.search(t):
        grund = ("monetarisierung", "Monetarisierung nur mit dem Ja des Owners")
    if not grund:
        return None
    return {"typ": "freigabe", "regel": grund[0], "freigabe_noetig": True,
            "antwort": "Das %s (SÆPHRiX). %s. Ich führe es nicht aus und habe es nur vorgemerkt." % (FREIGABE_SATZ, grund[1])}
