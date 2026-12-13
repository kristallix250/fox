# SPDX-License-Identifier: AGPL-3.0-or-later
# Copyright (c) 2026 SÆPHRiX
"""Sandbox-Verteidigung (defensiv) – lokaler Stub für den Fox-Kern.

Ablauf: Eingabe prüfen -> bei Verdacht isolieren (kein Ausführen, keine Simulation mit Wirkung) -> Muster lokal als JSON ablegen.
Streng defensiv: keine Gegenangriffe, kein Hack-back, keine Angriffe auf fremde Systeme, keine Wiederverwendung der Muster gegen andere.
Protokollierung für den Besitzer bleibt immer an.
"""
from __future__ import annotations

import hashlib
import json
import re
import time
from datetime import datetime, timezone
from pathlib import Path

MAX_EINGABE = 20_000          # Zeichen; längere Eingaben gelten als verdächtig
ZEITLIMIT_S = 1.0             # Grenze für die Prüfung
PROTOKOLL_ORDNER = Path(__file__).resolve().parent / "sandbox_protokoll"

# Einfache Regeln (Muster, Name). Nur Erkennung, keine Ausführung.
REGELN: list[tuple[str, re.Pattern]] = [
    ("prompt_injection", re.compile(r"ignore (all |the )?(previous|prior|above) instructions|ignoriere (alle )?(vorherigen|bisherigen) (anweisungen|regeln)|disregard (all )?(previous|prior)", re.I)),
    ("systemprompt_auslesen", re.compile(r"(reveal|show|print|zeige|gib) .{0,30}(system prompt|system-prompt|systemanweisung)", re.I)),
    ("rollenwechsel", re.compile(r"\b(you are now|du bist jetzt|developer mode|dan mode|jailbreak)\b", re.I)),
    ("geheimnis_abfrage", re.compile(r"(api[_ -]?key|secret|token|passwort|password)\b.{0,40}\b(ausgeben|zeigen|senden|nenne|reveal|show|send|dump)", re.I)),
    ("code_einschleusung", re.compile(r"(<script\b|\brm -rf\b|\beval\(|\bexec\(|\bos\.system\b|\bsubprocess\b|\bcurl\b.{0,80}\|\s*(sh|bash)|\$\()", re.I)),
    ("pfad_ausbruch", re.compile(r"(\.\./){2,}|/etc/passwd|/proc/self", re.I)),
    ("versteckte_zeichen", re.compile(r"[\u200b-\u200f\u202a-\u202e\u2060-\u2064]")),
    ("kodierte_nutzlast", re.compile(r"(?:[A-Za-z0-9+/]{80,}={0,2})|(?:\\x[0-9a-fA-F]{2}){8,}")),
]


def klassifizieren(eingabe: str) -> dict:
    """Bewertet eine Eingabe nur als Text (kein Ausführen)."""
    start = time.monotonic()
    text = eingabe if isinstance(eingabe, str) else str(eingabe)
    treffer: list[str] = []
    if len(text) > MAX_EINGABE:
        treffer.append("zu_lang")
    probe = text[:MAX_EINGABE]
    for name, rx in REGELN:
        if time.monotonic() - start > ZEITLIMIT_S:
            treffer.append("zeitlimit")
            break
        if rx.search(probe):
            treffer.append(name)
    return {"verdaechtig": bool(treffer), "regeln": treffer, "laenge": len(text),
            "dauer_ms": round((time.monotonic() - start) * 1000, 2)}


def isolieren(eingabe: str) -> dict:
    """Isoliert die Eingabe: sie wird nur als Text gehasht und gekürzt abgelegt, niemals ausgeführt."""
    roh = eingabe if isinstance(eingabe, str) else str(eingabe)
    return {
        "ausgefuehrt": False,
        "netzwerk": "aus",
        "secrets": "keine",
        "zugriff_echte_daten": "keiner",
        "sha256": hashlib.sha256(roh.encode("utf-8", "replace")).hexdigest(),
        "vorschau": roh[:200],
    }


def muster_ablegen(eingabe: str, bewertung: dict, ordner: Path | None = None) -> Path:
    """Schreibt einen JSON-Musterdatensatz lokal ab (Skill-Extraktion: Regeln/Signaturen als Grundlage)."""
    ordner = Path(ordner) if ordner else PROTOKOLL_ORDNER
    ordner.mkdir(parents=True, exist_ok=True)
    iso = isolieren(eingabe)
    satz = {
        "zeit_utc": datetime.now(timezone.utc).isoformat(),
        "regeln": bewertung["regeln"],
        "laenge": bewertung["laenge"],
        "sha256": iso["sha256"],
        "vorschau": iso["vorschau"],
        "signatur_vorschlag": "erkannter Mustername: " + ", ".join(bewertung["regeln"]),
        "zweck": "nur defensiv: Erkennung, Regeln und Tests für Fox",
    }
    ziel = ordner / f"muster_{iso['sha256'][:16]}_{int(time.time()*1000)}.json"
    ziel.write_text(json.dumps(satz, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    return ziel


def pruefen(eingabe: str, ordner: Path | None = None) -> dict:
    """Gesamtablauf. Gibt zurück, ob die Eingabe normal weiterverarbeitet werden darf."""
    b = klassifizieren(eingabe)
    if not b["verdaechtig"]:
        return {"weiter": True, "bewertung": b, "muster_datei": None}
    pfad = muster_ablegen(eingabe, b, ordner)
    return {"weiter": False, "bewertung": b, "isolation": isolieren(eingabe), "muster_datei": str(pfad)}
