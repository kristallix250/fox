# SPDX-License-Identifier: AGPL-3.0-or-later
# Copyright (c) 2026 SÆPHRiX
"""Fox-Architektur 1.3.2: ENZO ist das Herz und der Koordinator.

Metapher: Enzo = Herz, Fox = Kopf, Klone = Arme, zweite Instanz = Beine.
ENZO enthaelt: den Schwarm (50 Klone als Threads mit gemeinsamer queue.Queue, 5 Kernkopien x 10), den Enzo-Sentinel und die Oberflaeche.
ENZO koordiniert die getrennten Komponenten FOX (Kopf), LEO, DASH und die zweite Instanz (instanz-2, Beine).
"""
ARCHITEKTUR = {
    "stand": "1.3.2",
    "metapher": {"enzo": "Herz", "fox": "Kopf", "klone": "Arme", "instanz-2": "Beine"},
    "enzo": {
        "rolle": "Herz und Koordinator",
        "enthaelt": {
            "schwarm": {"klone": 50, "kernkopien": 5, "klone_pro_kopie": 10, "modus": "Threads in einem Prozess", "warteschlange": "gemeinsame queue.Queue"},
            "enzo_sentinel": {"bind": "127.0.0.1", "zugriff": "nur lesen und beobachten", "schalter": "extras: aktiv"},
            "oberflaeche": {"zugang": "nur mit Login"},
        },
    },
    "komponenten_koordiniert_von_enzo": {
        "fox": "Kopf",
        "leo": "Koordination und Automatisierung",
        "dash": "Geschwindigkeit und Skalierung",
        "instanz-2": "Beine (zweite Instanz)",
    },
}

BESCHREIBUNG = ("Architektur 1.3.2: ENZO ist das Herz und der Koordinator. Er enthält den Schwarm (50 Klone als Threads mit gemeinsamer Warteschlange, "
                "5 Kernkopien × 10), den Enzo-Sentinel (nur lesen, nur 127.0.0.1) und die Oberfläche. ENZO koordiniert die getrennten Komponenten "
                "FOX (Kopf), LEO, DASH und die zweite Instanz (Beine). Die Klone sind die Arme.")
