# FOX Architects — Adaptive System Architecture 0.12.0

Diese Erweiterung gilt für den gesamten FOX-Entwicklungsstand, nicht nur für eine Oberfläche. Sie verbindet die bisherigen Kompetenz-, Tool-, Lern-, Produktions-, Strategie-, Schlüssel- und Signaturketten mit einem systemweiten lokalen Checkpoint- und Kalibrierungsbereich. Die bestehende Verfassung, ursprüngliche Freigaberegeln und der FOX-Kern bleiben unverändert.

## Adaptive Designer-Tools und klassenbasierte UI

Drei eigenständige Layoutfamilien **Precision**, **Studio** und **Focus** nutzen gemeinsame Klassen (Shell, Navigation, Hero, Grid, Card, Kennzahl, Aktion, Footer). Der Compiler setzt strukturierte Daten in escaped semantisches HTML und responsives CSS um. Externe Skripte und Abhängigkeiten sind nicht eingebunden; Rechtsseiten gehören zur lokalen Vorschau. Die Farbkontraste der verwendeten Textpaare werden berechnet und müssen mindestens den implementierten Mindestwert 4,5 erreichen. Das ist keine umfassende Barrierefreiheitszertifizierung.

Marktwert, Wettbewerb und Vitalität werden zunächst als datierte, mit Quelle versehene, frei definierte 0–100-Eingaben behandelt. Sie wählen eine Design-Hypothese. Eine spätere Kalibrierung kann eine Variante nur bei vergleichbarer Stichprobe, gleichem Workload und nicht schlechterer Aufgabenlösung, Marktfit, Vitalität und Latenz vorschlagen. Die Vorlage enthält keine behaupteten echten Marktdaten. Marktbeobachtung und empirische Messung müssen durch genehmigte Datenquellen/Tests erfolgen. Die Kalibrierung erzeugt auf ausdrückliche Vorschaufreigabe eine neue Version und speichert diese; sie verändert nicht ungeprüft öffentlichen Code. Bestehende FOX-Oberflächen bleiben erhalten; neue Vorschauen lassen sich mit der einheitlichen Architektur erzeugen.

## FOX Terminal

```bash
npm run fox:terminal -- languages
npm run fox:terminal -- probe-all
npm run fox:terminal -- scaffold python "$HOME/fox-python-demo"
npm run fox:terminal -- demo javascript
npm run fox:terminal -- design example-adaptive-design.json "$HOME/fox-ui-v1"
npm run fox:terminal
```

Der interaktive Terminalbereich ist eine eigene sichere Befehlsoberfläche, kein allgemeiner Shell-Interpreter. 24 Sprachadapter enthalten feste Versionsprüfungen und kleine originale Starterprogramme. Acht Adapter besitzen eine Funktion für die Ausführung ausschließlich der eingebauten Demo. Das tatsächliche Ergebnis hängt von den installierten Toolchains ab. Fehlende Compiler/Interpreter werden als solche ausgewiesen. Installation, beliebiges Projektprogramm und externer Zugriff werden nicht als bereits vorhandene Sandboxing-Fähigkeit ausgegeben. Die vorhandenen Termux- und WASM-Wege bleiben erhalten.

## Systemweite Zeitstempel, Hash-Kette, Signatur und Sicherung

Standardpfad: `$HOME/.fox-system` (geschütztes lokales Verzeichnis außerhalb des Repositorys).
- Neue UI-Builds, Terminal-Probes/Demos, FOX-Befehlsresultate und ein vollständiger freigegebener Release erhalten eindeutig zufällige 256-Bit-Build-Kennungen, lokale ISO-Zeitstempel, Dateilisten mit SHA-256 und hashverkettete Checkpoints.
- Bei gesetztem `FOX_SYSTEM_LEDGER` sichern autonome Lernläufe ihren Ergebnisbericht zusätzlich in derselben gemeinsamen Checkpoint-Schicht.
- Der Eigentümer-Masterkey bleibt stabil; ein neuer zufälliger Stempel und neue Daten ergeben eine neue Signatur. Keine zufällig veränderten kryptografischen Algorithmen. Der Owner signiert Checkpoints separat mit Ed25519 und verdeckter PIN. Vor öffentlicher Identitätszuschreibung ist der öffentliche Fingerabdruck unabhängig zu vertrauen.
- Die Hash-Kette ist lokal manipulationsanzeigend, kein unveränderliches externes Register. Der lokale Zeitstempel ist keine externe Zeitstempelautorität. Wiederherstellung erzeugt einen neuen verifizierten Stand in einem neuen Ordner; sie überschreibt keine produktive Installation.

```bash
npm run fox:terminal -- checkpoint-release
npm run fox:terminal -- journal
npm run fox:terminal -- sign-checkpoint "<checkpoint-hash>"
npm run fox:terminal -- restore "<checkpoint-hash>" "$HOME/fox-restored"
```

## Impressum, Datenschutz, AGB

Die ursprüngliche Quellcode-Lizenz AGPL-3.0-or-later bleibt bestehen. [FOX-NUTZUNGSRICHTLINIE.md](FOX-NUTZUNGSRICHTLINIE.md) ist eine eigenständige Service-Richtlinie/AGB-Vorlage; sie entzieht keine Rechte an AGPL-lizenziertem Code. Die separate EULA bleibt erhalten. [FOX-RECHT-DATENSCHUTZ.md](FOX-RECHT-DATENSCHUTZ.md) beschreibt die erforderlichen Betreiberangaben, tatsächlichen Verarbeitungsvorgänge und die Freigabe. Die private Betreiber-Konfiguration wird nicht im öffentlichen Repository gespeichert.

```bash
chmod 600 "$HOME/.config/fox/FOX-OPERATOR-PROFILE.private.json"
export FOX_LEGAL_PROFILE="$HOME/.config/fox/FOX-OPERATOR-PROFILE.private.json"
npm run fox:terminal -- legal
```

Fehlende registrierte Unternehmensangaben, E-Mail, bestätigte Cloudflare-Weiterleitung und Datenschutzinformationen sowie fehlende individuelle Rechtsprüfung und Owner-Freigabe blockieren die Veröffentlichung. Die lokale Vorschau ist immer eine Vorschau, auch bei strukturell vollständig ausgefüllter Konfiguration. Die Cloudflare-DNS-Verbindung zeigte keine verfügbaren Zonen; es wurde nichts an DNS, Worker-Routen oder ausgehenden E-Mail-Diensten geändert. Es wird keine Domain erfunden.

## Abnahme

`npm test`, `npm run verify:architects` und `ABNAHME-ADAPTIVE-SYSTEM.json` dokumentieren den geprüften neuen Stand. Der visuelle Browser-Render konnte in dieser Arbeitsumgebung nicht abgeschlossen werden, weil der vorhandene Chromium-Starter keine Browser-Binärdatei vorfand. HTML/CSS-Generierung, Struktur, Farbkontrastwerte, Rechtsseiten, Checkpoints, Signatur, Codevorlagen und tatsächliche fest definierte lokale Programmläufe wurden geprüft. Keine Live-Marktkalibrierung, keine unbeaufsichtigte externe Schlüsselausstellung und keine öffentliche Veröffentlichung.

**Copyright (c) 2026 SÆPHRiX · AGPL-3.0-or-later**  
**Fox Architects — Projektzeichnung**

## Entkoppelbare persönliche Freigabesicherung
Der private Profilwert `approval.owner_hold` ist standardmäßig aktiv. Eine bewusste Entfernung dieses persönlichen Holds (`false`) zusammen mit `owner_release: true` entsperrt nur den Owner-Teil. Gesetzlich erforderliche Angaben, Rechtsprüfung und bestätigte Weiterleitung werden separat bewertet. Der erste rechtmäßige, belegte Zahlungseingang kann im privaten Profil als wirtschaftlicher Meilenstein mit Datum und Nachweisreferenz erfasst werden; er löst lediglich eine Prüfung von Lizenzbudget, Gründung und Ausbau aus, keine automatische Veröffentlichung oder Zahlung. Eine erforderliche Anmeldung zu Beginn der tatsächlichen gewerblichen Tätigkeit darf nicht bis zu einem späteren Zahlungseingang aufgeschoben werden (siehe [§ 14 GewO](https://www.gesetze-im-internet.de/gewo/__14.html)).
