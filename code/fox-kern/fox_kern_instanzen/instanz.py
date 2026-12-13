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

from . import verfassung as VERF
from . import effekte as EFF
from . import architektur as ARCH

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

VERSION = "1.3.2"
VERFASSUNG_STAND = VERF.STAND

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
    link = a.get("zahlungslink")
    zahl = (", Stripe-Link " + link) if link else ""
    if i == "spielstunde":
        return "Spielstunde: %s für %s%s." % (_preis(a), a.get("dauer", "1 Stunde Spielzeit"), zahl)
    if i == "spielzeit_tamagotchi":
        return "Spielzeit + Tamagotchi: %s mit einem Tamagotchi%s." % (_preis(a), zahl)
    if i == "studio":
        preis = "Preis auf Anfrage" if a.get("preis_eur") is None else _preis(a)
        buchen = a.get("zahlung") if str(a.get("zahlung", "")).startswith("Buchen") else ""
        zusatz = (", Stripe-Link " + link + ".") if link else ((" " + buchen + ".") if buchen else "")
        return "Studio: zwei Tamagotchis und doppelte Leistung, %s%s" % (preis, zusatz if zusatz else ".")
    if i == "selbergame_bauen":
        return "Selbergame bauen: %s%s." % (_preis(a), zahl)
    if i == "erstelltes_spiel_kaufen":
        return "Erstelltes Spiel kaufen: %s%s." % (_preis(a), zahl)
    if "preis_eur_monat" in a:
        return "%s: %s Euro pro Monat inklusive %s Minuten, jede weitere Stunde %s Euro (Vorschlag)." % (
            a["name"], a.get("preis_eur_monat"), a.get("enthalten_minuten"), a.get("weitere_stunde_eur"))
    return "%s: %s." % (a.get("name", i), _preis(a))


PREIS_WORT = re.compile(r"preis|kost|teuer|euro|€|tarif|\babo\b|spielstunde|tamagotchi|studio|selbergame|selber bauen|spiel bauen|erstelltes spiel|terminal|zahl|bezahl|buchen", re.I)


def preis_antwort(text: str) -> str | None:
    """Preisfragen direkt aus der Preistabelle (config.json, abo). None = keine Preisfrage."""
    t = (text or "").lower()
    angebote = {a.get("id"): a for a in ((_config().get("abo") or {}).get("angebote") or [])}
    if not PREIS_WORT.search(t) or not angebote:
        return None
    ids = []
    if "studio" in t or "zwei tamagotchi" in t or "2 tamagotchi" in t or "zwei agenten" in t:
        ids.append("studio")
    elif "tamagotchi" in t:
        ids.append("spielzeit_tamagotchi")
    if "spielstunde" in t or ("stunde" in t and "tamagotchi" not in t and "terminal" not in t and "studio" not in t):
        ids.append("spielstunde")
    if "erstellt" in t or "119" in t:
        ids.append("erstelltes_spiel_kaufen")
    elif "selbergame" in t or "selber" in t or "spiel bauen" in t:
        ids.append("selbergame_bauen")
    if "terminal" in t or "übersetzer" in t or "uebersetzer" in t:
        ids.append("terminal_abo")
    zeilen = [_abo_zeile(angebote[i]) for i in ids if i in angebote]
    if not zeilen:
        if not re.search(r"preis|kost|teuer|euro|€|tarif|\babo\b", t):
            return None
        zeilen = [_abo_zeile(a) for a in angebote.values()]
    return "Preise: " + " ".join(zeilen) + " Weitere Preise gibt es nicht; SÆPHRiX entscheidet."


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


def _teile(doc: str) -> list[tuple[str, str]]:
    """Saetze/Zeilen eines Dokuments mit der Ueberschrift ihres Abschnitts (Ueberschriften selbst sind keine Antwort)."""
    out, kopf = [], ""
    for zeile in doc.splitlines():
        z = zeile.strip()
        if z.startswith("#"):
            kopf = z.lstrip("# ").strip()
            continue
        for teil in re.split(r"(?<=[.!?])\s+", z):
            t = teil.strip()
            if len(t) > 8:
                out.append((t, kopf))
    return out


UNSICHER = "Das weiß ich gerade nicht sicher. Dazu finde ich nichts Passendes im Fox-Wissen. Ich gebe die Frage an SÆPHRiX weiter."

FUNKTIONSWOERTER = {
    "zwei", "drei", "vier", "fünf", "fuenf", "eine", "einer", "eines", "einem", "einen", "kein", "keine", "nicht", "auch", "noch",
    "schon", "sehr", "mehr", "viel", "alle", "alles", "oder", "aber", "denn", "dann", "dass", "wenn", "weil", "doch", "nur",
    "fasse", "fassen", "fassen", "zusammen", "zusammenfassung", "sätze", "saetze", "satz", "sätzen", "saetzen", "kurz", "nenne",
    "nennt", "gib", "gibt", "bitte", "kannst", "kann", "können", "koennen", "soll", "sollte", "möchte", "moechte", "will",
    "welche", "welcher", "welches", "warum", "wieso", "wann", "woher", "wohin", "etwas", "über", "ueber", "unter", "nach",
    "vor", "mit", "ohne", "für", "fuer", "von", "vom", "zum", "zur", "beim", "beim", "sich", "mich", "dich", "uns", "euch",
    "ihre", "ihrer", "seine", "seiner", "diese", "dieser", "dieses", "dazu", "davon", "dabei", "hier", "dort", "heute", "morgen",
    "ideen", "idee", "frage", "fragen", "antwort", "antworten", "erkläre", "erklaere", "erklär", "erklaer", "bedeutet", "heißt",
    "heisst", "macht", "machen", "wird", "werden", "wurde", "worden", "sein", "sind", "bist", "habe", "haben", "hat", "hatte",
}


def _inhaltswoerter(text: str) -> set[str]:
    woerter = re.findall(r"[\wäöüßæ]+(?:-[\wäöüßæ]+)*", (text or "").lower())
    out = set()
    for w in woerter:
        w = w.strip("-")
        if len(w) < 4 or w in FUNKTIONSWOERTER or w.replace(",", "").replace(".", "").isdigit():
            continue
        out.add(w)
        if "-" in w:
            out.update(t for t in w.split("-") if len(t) >= 4 and t not in FUNKTIONSWOERTER)
    return out


def _stamm(w: str) -> str:
    for endung in ("ungen", "ung", "en", "er", "es", "e", "n", "s"):
        if w.endswith(endung) and len(w) - len(endung) >= 4:
            return w[: -len(endung)]
    return w


def _trifft(w: str, text: str) -> bool:
    if w in text:
        return True
    st = _stamm(w)
    if len(st) >= 5 and st in text:
        return True
    for teil in re.findall(r"[\wäöüß]{5,}", text):
        ts = _stamm(teil)
        if len(ts) >= 5 and ts != w and (w.endswith(ts) or (len(w) >= 6 and ts.startswith(w))):
            return True
    return False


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
            return {**basis, "antwort": VERF.bereinigen(antwort), "quelle": "sandbox", "verfassung": VERF.STAND, "regeln": sv["bewertung"]["regeln"],
                    "dauer_s": round(time.time() - t0, 3)}
        regel = VERF.pruefen(text)
        if regel:
            # Verfassung B: Freigabe-Pflicht und Zustimmungsfrage, nichts wird ausgefuehrt
            antwort, quelle = regel["antwort"], "verfassung" if regel["typ"] == "verfassung" else "freigabe"
            extra = {"regel": regel["regel"], "freigabe_noetig": bool(regel.get("freigabe_noetig"))}
        elif EFF.erkennen(text) and not text.strip().lower().startswith("/effekte"):
            # Fox-Effekte (nach Sandbox und Verfassung): Handlung, Animation, Farbe; Kaiserbefehl = nur Prioritaets-Flag
            ef = EFF.verarbeiten(text, self._aus_wissen)
            antwort, quelle = ef["antwort"], "effekt"
            extra = {"effekte": ef["effekte"], "aktion": ef["aktion"], "prioritaet": ef["prioritaet"]}
            if ef["weiter_mit"]:
                a2, _q = self._antwort(ef["weiter_mit"], besitzer)
                antwort = antwort + " " + a2
        elif text.startswith("/"):
            antwort = self._befehl(text, besitzer)
            quelle = "befehl"
            extra = {}
        else:
            antwort, quelle = self._antwort(text, besitzer)
            extra = {}
        self._merken(text, antwort)
        self.bearbeitet += 1
        if (not besitzer) and re.search(r"\bich bin s(ae|æ)phrix\b", text.lower()):
            antwort += " (Hinweis: SÆPHRiX erkenne ich nur über die Anmeldung, nicht über Text.)"
        final = VERF.bereinigen(gruss + antwort)
        return {**basis, **extra, "antwort": final, "quelle": quelle, "verfassung": VERF.STAND,
                "namensfilter": final != gruss + antwort, "dauer_s": round(time.time() - t0, 3)}

    def _befehl(self, text: str, besitzer: bool) -> str:
        teile = text.split(None, 1)
        cmd, arg = teile[0].lower(), (teile[1] if len(teile) > 1 else "")
        if cmd == "/hilfe":
            return "Befehle: /hilfe, /wer, /status, /haltungen, /abo, /verfassung, /effekte, /architektur, /wissen <frage>. Weitere Befehle bestätige ich nur für SÆPHRiX; ausgeführt wird erst nach seinem Ja."
        if cmd == "/wer":
            return "Ich bin %s, eine Fox-Kerninstanz. Fachgebiet: %s (%s)." % (self.name, self.fach, self.beschreibung)
        if cmd == "/status":
            return "%s läuft: %s, bearbeitet: %d, Sprachmodell: %s." % (
                self.name, "ja" if self.laeuft else "nein", self.bearbeitet, "lokal verfügbar" if self.modell.verfuegbar() else "aus, Regelmodus")
        if cmd == "/haltungen":
            return "Aktive Haltungen: %s. Täuschende Haltungen sind aus." % ", ".join(aktive_haltungen())
        if cmd == "/abo":
            return abo_tabelle()
        if cmd == "/architektur":
            return ARCH.BESCHREIBUNG
        if cmd == "/effekte":
            return EFF.uebersicht()
        if cmd == "/verfassung":
            return VERF.VERFASSUNG_KURZ
        if cmd == "/wissen":
            return self._aus_wissen(arg or "fox")
        if not besitzer:
            return "Den Befehl %s darf nur SÆPHRiX anstoßen." % cmd
        return ("Befehl %s bestätigt (%s). Er ist vorgemerkt und wartet auf dein Ja, SÆPHRiX. Bisher wurde nichts ausgeführt." % (cmd, self.name))

    BEVORZUGT = {"kosten-tarife": "abo", "stil-und-regeln": "regeln", "plattform": "agenten"}

    def _aus_wissen(self, frage: str, bevorzugt: str | None = None) -> str:
        """Regeln aus dem Fox-Wissen mit Relevanzschwelle (1.3.1).
        Nur Inhaltswoerter zaehlen (Funktionswoerter wie 'zwei', 'drei', 'fasse', 'saetze' werden ignoriert).
        Ein Treffer braucht zwei Inhaltswoerter, oder ein langes Wort (>= 8 Zeichen), oder das einzige Inhaltswort der Frage.
        Ohne relevanten Treffer kommt eine ehrliche Antwort statt einer beliebigen Wissenszeile."""
        inhalt = _inhaltswoerter(frage)
        bevorzugt = bevorzugt or self.BEVORZUGT.get(self.fach, "")
        kandidaten = []
        if inhalt:
            for name, doc in self.wissen:
                for t, ueberschrift in _teile(doc):
                    tl_quelle = (t + " " + ueberschrift).lower()
                    hits = {w for w in inhalt if _trifft(w, tl_quelle)}
                    if not hits:
                        continue
                    ok = len(hits) >= 2 or any(len(w) >= 8 for w in hits) or (len(inhalt) == 1 and len(next(iter(hits))) >= 5)
                    if not ok:
                        continue
                    punkte = sum(len(w) for w in hits) + (2 if bevorzugt and bevorzugt in name else 0)
                    kandidaten.append((punkte, name, t))
        if not kandidaten:
            return UNSICHER
        kandidaten.sort(key=lambda k: -k[0])
        beste = kandidaten[0][0]
        gewaehlt = [k for k in kandidaten[:2] if k[0] >= beste * 0.6]
        return " ".join(k[2].lstrip("- ").strip() for k in gewaehlt)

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
        preis = preis_antwort(text)
        if preis:
            return "%s (%s): %s" % (self.name, self.fach, preis), "preise"
        return "%s (%s): %s" % (self.name, self.fach, self._aus_wissen(text)), "regeln"

    def _merken(self, text: str, antwort: str) -> None:
        self.gedaechtnis.append((text, antwort))
        if self.zustand:
            self.zustand.parent.mkdir(parents=True, exist_ok=True)
            with self.zustand.open("a", encoding="utf-8") as f:
                f.write(json.dumps({"zeit": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()), "auftrag": text[:300], "antwort": antwort[:300]}, ensure_ascii=False) + "\n")
