# Fox · zusammengeführte KI (öffentliche Fassung 1.3.2)

Besitzer: SÆPHRiX. Fox ist eine lokale Multi-Agenten-KI: Kern-Engine, Leitstand mit MCP/IPC-Werkzeugen, defensive Sandbox-Verteidigung und Konfiguration.

## Inhalt
| Datei / Ordner | Was |
|---|---|
| system-prompt.txt | Chat- und Orchestrator-Anweisung, Fox-Regeln, Sandbox-Verteidigung, ehrliche Haltungen |
| config.json | Persona, Modelle, Agenten, Module, Haltungen, Strategien, Befehle, Begleiter-Daten, Abo-Tabelle, Prinzipien/Sicherheit |
| code/fox-kern | Kern-Engine (Zustand, Befehle, IPC) plus sandbox_verteidigung.py (lokaler defensiver Stub) |
| code/fox-kern/extras | Zusatzmodule (Trading-Simulation, Werkzeug-Bauer, Orchestrator X, Sentinel) als inerte Kopien, alle AUS |
| code/fox-leitstand | Lokaler Leitstand mit MCP/IPC-Werkzeugen |

## Neu in 1.3.2 (13.12.2026)
- **Fox-Verfassung Stand B als aktive Regel** (code/fox-kern/fox_kern_instanzen/verfassung.py, Text in verfassung/FOX-VERFASSUNG-B.md). Verkauf, Monetarisierung, Verkauf von Rechenleistung, Skill-Booster und Angebote an andere, fremde Rechenleistung und Änderungen an Gates, Score, FPS und Rollback werden mit "braucht Freigabe des Owners" markiert und nie ausgeführt. Kunden, die bestehende Angebote kaufen, sind kein Verkauf. Der Vorname des Owners wird nie ausgegeben.
- **Fox-Effekte** (fox-effekte-1.3.2.json): Befehlswort, Handlung, Animation, Farbe. Kaiserbefehl setzt nur die höchste Priorität, Sandbox und Regeln gelten weiter. Dimensionsdoppelgänger startet einen parallelen Klon im bestehenden Pool. Ghostwriter räumt nur in der Sandbox auf. Neun weitere Namen sind bekannt, ihre Handlung ist offen.
- **Architektur**: Enzo = Herz und Koordinator (Schwarm mit 50 Klonen als Threads, gemeinsame Warteschlange, 5 Kernkopien × 10, Enzo-Sentinel, Oberfläche), Fox = Kopf, Klone = Arme, zweite Instanz = Beine.
- **Enzo-Sentinel** (enzo_sentinel.py): nur 127.0.0.1, nur lesen, stoppt keine Dienste, kein öffentlicher Zugang. Läuft nur, wenn code/fox-kern/extras/extras_schalter-1.3.2.json enzo_sentinel aktiv true hat.
- Prüfen: cd code/fox-kern && python3 -m unittest discover

## Neu in 1.3.2: Shadowwalker und Schatten 3D
- **Shadowwalker** ist als Effekt-Befehl bekannt, die Handlung ist offen (keine Beschreibung). Die Effekt-Tabelle hat 19 Einträge.
- **Enzo-Oberfläche mit Schatten 3D** (code/enzo-oberflaeche-1.3.2/): WebGL-Fuchs ohne externe Bibliothek und ohne CDN. Zustände: idle, thinking während eine Anfrage bearbeitet wird, speaking während die Antwort gezeigt wird; bei einem Effekt-Befehl färbt sich der Avatar in der Effektfarbe. Nur 127.0.0.1, nur mit Anmeldung; der Zugangscode kommt aus einer eigenen Datei (ENZO_UI_CODE_DATEI) und liegt nicht im Repository.
    cd code/enzo-oberflaeche-1.3.2 && ENZO_UI_CODE_DATEI=/pfad/zu/eigener-code-datei python3 oberflaeche.py
    cd code/enzo-oberflaeche-1.3.2 && python3 -m unittest test_enzo_oberflaeche

## Prüfen
    cd code/fox-kern && node --test
    cd code/fox-kern && python3 -m unittest -v test_sandbox_verteidigung
    cd code/fox-kern && python3 -m unittest -v test_fox_kern_instanzen test_verfassung_b test_effekte test_architektur_sentinel
    cd code/fox-kern/extras && python3 -m unittest -v test_extras
    cd code/fox-leitstand && node --test
    cd code/fox-leitstand && node src/leitstand.mjs   # dann http://127.0.0.1:4173 am selben Rechner

## Regeln
- Keine Secrets, keine Zugangsdaten und keine personenbezogenen Daten in diesem Repository.
- Fox nutzt nur ehrliche Haltungen; keine Täuschung von Kundinnen und Kunden.
- Zusatzmodule laufen nur nach ausdrücklicher Freigabe von SÆPHRiX.
- Sandbox-Verteidigung ist streng defensiv: keine Gegenangriffe, kein Hack-back.

## Preise (Stand 1.3.1, Vorgabe von SÆPHRiX, 13.12.2026)
- Spielstunde: 15,90 Euro für 1 Stunde Spielzeit, Stripe-Link https://buy.stripe.com/cNi14p1zlfkL6gtdrp67S0k
- Spielzeit + Tamagotchi: 51,99 Euro mit einem Tamagotchi, Stripe-Link https://buy.stripe.com/aFa28t6TF7Sj0W9evt67S0l
- Studio: zwei Tamagotchis, doppelte Leistung, 109,99 Euro. Stripe-Link https://buy.stripe.com/00w4gB3HtgoPgV71IH67S0n
- Selbergame bauen: 70 Euro, Stripe-Link https://buy.stripe.com/14AbJ3di3fkLfR30ED67S0m
- Erstelltes Spiel kaufen: 119,90 Euro, Stripe-Link https://buy.stripe.com/14AdRbcdZ7Sj7kx9b967S0j
- Fox Terminal: 5 Euro pro Monat inklusive 30 Minuten, jede weitere Stunde 8 Euro (Vorschlag)

Maßgeblich ist config.json, Abschnitt abo. /abo gibt die Preistabelle aus.

## Lizenz
Copyright (c) 2026 SÆPHRiX.

Der Quellcode steht unter der **GNU Affero General Public License v3.0 oder später** (`AGPL-3.0-or-later`), siehe [LICENSE](LICENSE). Wer Fox verändert und weitergibt oder als Netzwerkdienst betreibt, muss den vollständigen Quellcode seiner Fassung unter derselben Lizenz offenlegen.

**Nicht lizenziert, alle Rechte vorbehalten:** die Namen SÆPHRiX, Fox, E'L Pandora und Foxfire, alle Logos, die Stimme sowie Lore, Texte und Artwork. Kommerzielle Nutzung außerhalb der AGPL nur mit schriftlicher Genehmigung von SÆPHRiX. Details: [NOTICE](NOTICE).
