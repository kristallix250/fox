# Fox · zusammengeführte KI (öffentliche Fassung 1.1)

Besitzer: SÆPHRiX. Fox ist eine lokale Multi-Agenten-KI: Kern-Engine, Leitstand mit MCP/IPC-Werkzeugen, defensive Sandbox-Verteidigung und Konfiguration.

## Inhalt
| Datei / Ordner | Was |
|---|---|
| system-prompt.txt | Chat- und Orchestrator-Anweisung, Fox-Regeln, Sandbox-Verteidigung, ehrliche Haltungen |
| config.json | Persona, Modelle, Agenten, Module, Haltungen, Strategien, Befehle, Begleiter-Daten, Abo-Tabelle, Prinzipien/Sicherheit |
| code/fox-kern | Kern-Engine (Zustand, Befehle, IPC) plus sandbox_verteidigung.py (lokaler defensiver Stub) |
| code/fox-kern/extras | Zusatzmodule (Trading-Simulation, Werkzeug-Bauer, Orchestrator X, Sentinel) als inerte Kopien, alle AUS |
| code/fox-leitstand | Lokaler Leitstand mit MCP/IPC-Werkzeugen |

## Prüfen
    cd code/fox-kern && node --test
    cd code/fox-kern && python3 -m unittest -v test_sandbox_verteidigung
    cd code/fox-kern/extras && python3 -m unittest -v test_extras
    cd code/fox-leitstand && node --test
    cd code/fox-leitstand && node src/leitstand.mjs   # dann http://127.0.0.1:4173 am selben Rechner

## Regeln
- Keine Secrets, keine Zugangsdaten und keine personenbezogenen Daten in diesem Repository.
- Fox nutzt nur ehrliche Haltungen; keine Täuschung von Kundinnen und Kunden.
- Zusatzmodule laufen nur nach ausdrücklicher Freigabe von SÆPHRiX.
- Sandbox-Verteidigung ist streng defensiv: keine Gegenangriffe, kein Hack-back.

## Lizenz
Copyright (c) 2026 SÆPHRiX.

Der Quellcode steht unter der **GNU Affero General Public License v3.0 oder später** (`AGPL-3.0-or-later`), siehe [LICENSE](LICENSE). Wer Fox verändert und weitergibt oder als Netzwerkdienst betreibt, muss den vollständigen Quellcode seiner Fassung unter derselben Lizenz offenlegen.

**Nicht lizenziert, alle Rechte vorbehalten:** die Namen SÆPHRiX, Fox, E'L Pandora und Foxfire, alle Logos, die Stimme sowie Lore, Texte und Artwork. Kommerzielle Nutzung außerhalb der AGPL nur mit schriftlicher Genehmigung von SÆPHRiX. Details: [NOTICE](NOTICE).
