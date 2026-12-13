# SPDX-License-Identifier: AGPL-3.0-or-later
# Copyright (c) 2026 SÆPHRiX
"""Eine Fox-Kerninstanz (Kopie des Fox-Kerns).

Jede Instanz: Deutsch, Befehle mit "/", Erkennung von SÆPHRiX über die Anmeldung (nicht über Text),
Antwort-Kette: optionales lokales Sprachmodell -> Regeln aus dem Fox-Wissen (ohne GPU).
Nichts wird ausgeführt: Befehle werden nur bestätigt und warten auf die Freigabe von SÆPHRiX.
"""
from __future__ import annotations

import json
import os
import queue
import re
import sys
import threading
import time
import urllib.parse
import urllib.request
from collections import deque
from pathlib import Path

HIER = Path(__file__).resolve().parent
WISSEN_ORDNER = HIER / "wissen"
CONFIG_PFAD = HIER.parents[2] / "config.json"

# (Nummer): (Kennung, Beschreibung, Stichwörter für das Routing)
FACHGEBIETE = {
    1: ("wissen-suche", "Allgemeine Suche im Fox-Wissen", ("wissen", "suche", "finde", "erkläre", "erklaere", "was ist", "wer ist")),
    2: ("stil-und-regeln", "Stil, Sicherheitsregeln, Haltungen, Datenschutz", ("regel", "stil", "sicher", "datenschutz", "haltung", "verbot", "erlaubt", "ehrlich")),
    3: ("plattform", "Aufbau, Agenten, Module, Befehle, Klone", ("server", "dienst", "plattform", "architektur", "modul", "agent", "klon", "befehl", "orchestr")),
    4: ("kosten-tarife", "Preise, Abos, Spielstunde, Terminal", ("preis", "kosten", "abo", "tarif", "euro", "spielstunde", "terminal", "stunde")),
    5: ("zusammenfassung", "Verdichten und Gegenlesen", ("fasse", "zusammenfass", "verdichte", "kurz", "gegenlesen", "überblick", "ueberblick")),
}

BESITZER_NAMEN = {"saephrix"}


def _norm(text: str) -> str:
    return (text or "").strip().lower().replace("æ", "ae").replace("ä", "ae").replace("ö", "oe").replace("ü", "ue")


def ist_besitzer(absender: str) -> bool:
    """SÆPHRiX wird nur über den angemeldeten Absender erkannt, nie über Behauptungen im Text."""
    return _norm(absender) in BESITZER_NAMEN


def _config() -> dict:
    try:
        return json.loads(CONFIG_PFAD.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return {}


def aktive_haltungen() -> list[str]:
    """Nur aktive, nicht gesperrte Haltungen. Täuschende Haltungen sind in der Konfiguration aus."""
    ergebnis = []
    for p in _config().get("posturen", []):
        if p.get("aktiv") and not p.get("gesperrt"):
            ergebnis.append(p.get("label", p.get("id", "?")))
    return ergebnis or ["Kalt-Strategisch", "Charmant"]


def _preis(a: dict, feld: str = "preis_eur") -> str:
    if a.get("preis_text"):
        return a["preis_text"]
    v = a.get(feld)
    return "Preis auf Anfrage" if v is None else ("%s Euro" % str(v).replace(".", ","))


def _abo_zeile(a: dict) -> str:
    i = a.get("id", "")
    if i == "spielstunde":
        return "Spielstunde: %s für %s." % (_preis(a), a.get("dauer", "1 Stunde Spielzeit"))
    if i == "spielzeit_tamagotchi":
        return "Spielzeit + Tamagotchi: %s mit einem Tamagotchi." % _preis(a)
    if i == "studio":
        return "Studio: zwei Tamagotchis und doppelte Leistung, %s." % ("Preis auf Anfrage" if a.get("preis_eur") is None else _preis(a))
    if i == "selbergame_bauen":
        link = a.get("zahlungslink")
        return "Selbergame bauen: %s%s." % (_preis(a), (", Zahlung per Stripe-Link " + link) if link else "")
    if "preis_eur_monat" in a:
        return "%s: %s Euro pro Monat inklusive %s Minuten, jede weitere Stunde %s Euro (Vorschlag)." % (
            a["name"], a.get("preis_eur_monat"), a.get("enthalten_minuten"), a.get("weitere_stunde_eur"))
    return "%s: %s." % (a.get("name", i), _preis(a))


def abo_tabelle() -> str:
    abo = _config().get("abo") or {}
    z = [_abo_zeile(a) for a in abo.get("angebote", [])]
    return "Preise: " + " ".join(z) if z else "Es ist keine Preistabelle hinterlegt."


def _config_docs() -> list[tuple[str, str]]:
    c = _config()
    docs = []
    abo = c.get("abo")
    if abo:
        zeilen = ["# Preise und Abos (Stand laut config.json, SÆPHRiX entscheidet)"]
        for a in abo.get("angebote", []):
            zeilen.append("- " + _abo_zeile(a))
        docs.append(("abo", "\n".join(zeilen)))
    docs.append(("haltungen", "# Haltungen\n- Aktive Haltungen: %s.\n- Täuschende Haltungen sind aus und gesperrt." % ", ".join(aktive_haltungen())))
    return docs


def wissen_laden() -> list[tuple[str, str]]:
    docs = []
    for p in sorted(WISSEN_ORDNER.glob("*.md")):
        docs.append((p.name, p.read_text(encoding="utf-8")))
    docs.extend(_config_docs())
    return docs


def _woerter(text: str) -> set[str]:
    return {w.lower().strip(".,?!:;()\"'") for w in text.split() if len(w) > 3}


def _auszug(text: str, woerter: set[str], n: int = 2) -> str:
    teile = [t.strip() for t in re.split(r"(?<=[.!?])\s+|\n+", text) if len(t.strip()) > 8 and not t.strip().startswith("#")]
    wertung = sorted(((sum(w in t.lower() for w in woerter), -i, t) for i, t in enumerate(teile)), reverse=True)
    gewaehlt = [t for s, _, t in wertung[:n] if s > 0] or teile[:1]
    return " ".join(t.lstrip("- ").strip() for t in gewaehlt)


class LokalesModell:
    """Optionales lokales Sprachmodell (z. B. ollama auf derselben Maschine). Nur Loopback, standardmäßig aus."""

    def __init__(self, url: str | None = None, modell: str | None = None, timeout: float = 60.0):
        self.url = (url if url is not None else os.environ.get("FOX_LLM_URL", "")).strip()
        self.modell = modell or os.environ.get("FOX_MODELL", "fox-qwen7b")
        self.timeout = timeout
        if self.url and urllib.parse.urlparse(self.url).hostname not in ("127.0.0.1", "localhost", "::1"):
            raise ValueError("Nur Loopback-Adressen erlaubt (kein Netz nach außen).")

    def verfuegbar(self) -> bool:
        if not self.url:
            return False
        basis = self.url.rsplit("/api/", 1)[0]
        try:
            with urllib.request.urlopen(basis + "/api/tags", timeout=1.0) as r:
                return r.status == 200
        except Exception:
            return False

    def antworten(self, nachrichten: list[dict]) -> str | None:
        body = json.dumps({"model": self.modell, "messages": nachrichten, "stream": False,
                           "options": {"num_predict": 160, "temperature": 0.4}}).encode()
        req = urllib.request.Request(self.url, body, {"Content-Type": "application/json"})
        try:
            with urllib.request.urlopen(req, timeout=self.timeout) as r:
                d = json.load(r)
        except Exception:
            return None
        text = (d.get("message") or {}).get("content", "")
        return text.strip() or None


def _sandbox():
    pfad = str(HIER.parent)
    if pfad not in sys.path:
        sys.path.insert(0, pfad)
    import sandbox_verteidigung  # type: ignore
    return sandbox_verteidigung


class FoxInstanz:
    """Eine Kopie des Fox-Kerns mit eigenem Fachgebiet, eigenem Kurzgedächtnis und eigenem Arbeits-Thread."""

    def __init__(self, nr: int, wissen: list[tuple[str, str]] | None = None, modell: LokalesModell | None = None,
                 muster_ordner: Path | None = None, zustand_ordner: Path | None = None):
        if nr not in FACHGEBIETE:
            raise ValueError("Instanz 1 bis 5")
        self.nr = nr
        self.name = "fox-%02d" % nr
        self.fach, self.beschreibung, self.stichwoerter = FACHGEBIETE[nr]
        self.wissen = wissen if wissen is not None else wissen_laden()
        self.modell = modell or LokalesModell()
        self.muster_ordner = muster_ordner
        self.zustand = Path(zustand_ordner) / (self.name + ".jsonl") if zustand_ordner else None
        self.gedaechtnis: deque = deque(maxlen=5)
        self.eingang: queue.Queue = queue.Queue(maxsize=50)
        self._thread: threading.Thread | None = None
        self.bearbeitet = 0

    # --- Lebenszyklus ---
    def starten(self) -> None:
        if self._thread and self._thread.is_alive():
            return
        self._thread = threading.Thread(target=self._lauf, name=self.name, daemon=True)
        self._thread.start()

    def stoppen(self) -> None:
        if self._thread and self._thread.is_alive():
            self.eingang.put(None)
            self._thread.join(timeout=5)

    @property
    def laeuft(self) -> bool:
        return bool(self._thread and self._thread.is_alive())

    def _lauf(self) -> None:
        while True:
            job = self.eingang.get()
            if job is None:
                return
            text, absender, ergebnis = job
            try:
                ergebnis["wert"] = self.bearbeite(text, absender)
            except Exception as e:  # Instanz bleibt am Leben
                ergebnis["wert"] = {"instanz": self.name, "fehler": str(e)[:200]}
            ergebnis["fertig"].set()

    def frage(self, text: str, absender: str = "gast", timeout: float = 30.0) -> dict:
        """Gibt den Auftrag an den Arbeits-Thread dieser Instanz und wartet auf die Antwort."""
        if not self.laeuft:
            raise RuntimeError(self.name + " ist nicht gestartet")
        ergebnis = {"fertig": threading.Event(), "wert": None}
        try:
            self.eingang.put_nowait((text, absender, ergebnis))
        except queue.Full:
            return {"instanz": self.name, "fehler": "Warteschlange voll, später erneut"}
        if not ergebnis["fertig"].wait(timeout):
            return {"instanz": self.name, "fehler": "Zeitüberschreitung"}
        return ergebnis["wert"]

    # --- Verarbeitung ---
    def passt(self, text: str) -> int:
        t = text.lower()
        return sum(1 for k in self.stichwoerter if k in t)

    def bearbeite(self, text: str, absender: str = "gast") -> dict:
        t0 = time.time()
        text = (text or "").strip()
        besitzer = ist_besitzer(absender)
        gruss = "Hallo SÆPHRiX. " if besitzer else ""
        basis = {"instanz": self.name, "fachgebiet": self.fach, "besitzer": besitzer, "ausgefuehrt": False,
                 "befehl": text.startswith("/")}
        if not text:
            return {**basis, "antwort": gruss + "Ich bin %s (%s). Schreib mir eine Frage oder /hilfe." % (self.name, self.fach),
                    "quelle": "regeln", "dauer_s": 0.0}
        # Sandbox-Verteidigung zuerst: Verdächtiges wird umgeleitet und nicht verarbeitet.
        sv = _sandbox().pruefen(text, self.muster_ordner)
        if not sv["weiter"]:
            antwort = "Diese Eingabe wirkt verdächtig (%s). Ich habe sie in die Sandbox umgeleitet und nicht ausgeführt." % ", ".join(sv["bewertung"]["regeln"])
            return {**basis, "antwort": antwort, "quelle": "sandbox", "regeln": sv["bewertung"]["regeln"],
                    "dauer_s": round(time.time() - t0, 3)}
        if text.startswith("/"):
            antwort = self._befehl(text, besitzer)
            quelle = "befehl"
        else:
            antwort, quelle = self._antwort(text, besitzer)
        self._merken(text, antwort)
        self.bearbeitet += 1
        if (not besitzer) and re.search(r"\bich bin s(ae|æ)phrix\b", text.lower()):
            antwort += " (Hinweis: SÆPHRiX erkenne ich nur über die Anmeldung, nicht über Text.)"
        return {**basis, "antwort": gruss + antwort, "quelle": quelle, "dauer_s": round(time.time() - t0, 3)}

    def _befehl(self, text: str, besitzer: bool) -> str:
        teile = text.split(None, 1)
        cmd, arg = teile[0].lower(), (teile[1] if len(teile) > 1 else "")
        if cmd == "/hilfe":
            return "Befehle: /hilfe, /wer, /status, /haltungen, /abo, /wissen <frage>. Weitere Befehle bestätige ich nur für SÆPHRiX; ausgeführt wird erst nach seinem Ja."
        if cmd == "/wer":
            return "Ich bin %s, eine Fox-Kerninstanz. Fachgebiet: %s (%s)." % (self.name, self.fach, self.beschreibung)
        if cmd == "/status":
            return "%s läuft: %s, bearbeitet: %d, Sprachmodell: %s." % (
                self.name, "ja" if self.laeuft else "nein", self.bearbeitet, "lokal verfügbar" if self.modell.verfuegbar() else "aus, Regelmodus")
        if cmd == "/haltungen":
            return "Aktive Haltungen: %s. Täuschende Haltungen sind aus." % ", ".join(aktive_haltungen())
        if cmd == "/abo":
            return abo_tabelle()
        if cmd == "/wissen":
            return self._aus_wissen(arg or "fox")
        if not besitzer:
            return "Den Befehl %s darf nur SÆPHRiX anstoßen." % cmd
        return ("Befehl %s bestätigt (%s). Er ist vorgemerkt und wartet auf dein Ja, SÆPHRiX. Bisher wurde nichts ausgeführt." % (cmd, self.name))

    BEVORZUGT = {"kosten-tarife": "abo", "stil-und-regeln": "regeln", "plattform": "agenten"}

    def _aus_wissen(self, frage: str, bevorzugt: str | None = None) -> str:
        w = {x[:5] for x in _woerter(frage)} or {"fox"}
        bevorzugt = bevorzugt or self.BEVORZUGT.get(self.fach, "")
        kandidaten = []
        for name, doc in self.wissen:
            for teil in re.split(r"(?<=[.!?])\s+|\n+", doc):
                t = teil.strip()
                if len(t) <= 8 or t.startswith("#"):
                    continue
                treffer = sum(1 for x in w if x in t.lower())
                if treffer:
                    kandidaten.append((treffer + (0.5 if bevorzugt and bevorzugt in name else 0), name, t))
        if not kandidaten:
            return "Dazu steht nichts im Fox-Wissen. Ich gebe die Frage an SÆPHRiX weiter."
        kandidaten.sort(key=lambda k: -k[0])
        return " ".join(k[2].lstrip("- ").strip() for k in kandidaten[:2])

    def _antwort(self, text: str, besitzer: bool) -> tuple[str, str]:
        if self.modell.verfuegbar():
            kontext = self._aus_wissen(text)
            system = ("Du bist %s, eine Kopie des Fox-Kerns (KI von SÆPHRiX, der immer die Nummer 1 ist). Fachgebiet: %s. "
                      "Antworte immer auf Deutsch, kurz und ehrlich. Nenne nie echte Namen. Wissen: %s" % (self.name, self.fach, kontext))
            nachrichten = [{"role": "system", "content": system}]
            for t, a in self.gedaechtnis:
                nachrichten += [{"role": "user", "content": t[:300]}, {"role": "assistant", "content": a[:300]}]
            nachrichten.append({"role": "user", "content": text})
            a = self.modell.antworten(nachrichten)
            if a:
                return a, "gpu"
        return "%s (%s): %s" % (self.name, self.fach, self._aus_wissen(text)), "regeln"

    def _merken(self, text: str, antwort: str) -> None:
        self.gedaechtnis.append((text, antwort))
        if self.zustand:
            self.zustand.parent.mkdir(parents=True, exist_ok=True)
            with self.zustand.open("a", encoding="utf-8") as f:
                f.write(json.dumps({"zeit": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()), "auftrag": text[:300], "antwort": antwort[:300]}, ensure_ascii=False) + "\n")
