# SPDX-License-Identifier: AGPL-3.0-or-later
# Copyright (c) 2026 SÆPHRiX
"""Inerte Zusatzmodule der Fox-Kern-Engine.

Standard: alles AUS. Dieses Modul startet nichts, ruft kein Netz auf und führt keinen Quellcode aus.
Es liest nur den Schalter-Stand und listet die hinterlegten Dateien.
"""
import json
from pathlib import Path

HIER = Path(__file__).resolve().parent
SCHALTER = HIER / "extras_schalter.json"


class NichtAktiviert(RuntimeError):
    pass


def status() -> dict:
    return json.loads(SCHALTER.read_text(encoding="utf-8"))


def aktive_module() -> list:
    return [n for n, m in status()["module"].items() if m.get("aktiv") is True]


def aktivieren(name: str, freigabe_von_saephrix: bool = False) -> None:
    """Schreibt nichts. Ohne Freigabe des Besitzers wird immer abgelehnt; auch mit Freigabe bleibt es inert."""
    if not freigabe_von_saephrix:
        raise NichtAktiviert(f"{name}: Aktivierung braucht die ausdrückliche Freigabe von SÆPHRiX.")
    raise NichtAktiviert(f"{name}: Freigabe erkannt, aber dieses Modul ist bewusst inert und startet nichts automatisch.")


def starten(name: str) -> None:
    raise NichtAktiviert(f"{name}: Zusatzmodule sind inert. Kein Autostart, keine API-Aufrufe.")
