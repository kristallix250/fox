# FOX Studio – fünf Fachgebiete
Priorität: Gaming → Marketing → Technologie → Film → Serien. Erweiterung des existierenden FOX-Leitstands; Gehirn, Verfassung, ursprüngliche Fox-Tools und bereits vorhandene Marketing-Funktionen bleiben erhalten. Keine Nachahmung fremder Spiele oder proprietärer KI-Oberflächen.

## Fachliche und technische Architektur
Jedes Fach besitzt eine eigene hierarchische Organisationsstruktur, Lernfelder, aufeinander aufbauende Produktionsphasen und Abnahmekriterien, eine Fachrolle im bestehenden MCP/IPC-System sowie ausführbare Rechen-, Planungs-, Analyse- und Generierungswerkzeuge. Kompetenzstufen L0–L6 reichen von nicht nachgewiesen bis zur FOX-spezifischen Transzendenz. Die höchste Stufe verlangt eine lückenlose Belegkette, wiederholte Benchmark-Verbesserung, keine kritische Regression und Owner-Abnahme. Übermittelte Nachweise bleiben unbestätigt, bis eine unabhängige Prüfung stattfindet. Das ist keine Modellschulung.

- **Gaming:** 34 Fachrollen; 18 Phasen; vorhandene Spiel-, Grafik-, QA-, Wirtschaft-, Netzwerk- und Produktionswerkzeuge plus Zustandsgraph, Replay, Kollision, LOD und eigenständiges spielbares Webspiel. Modelliert Studioorganisation von Leitung bis Veröffentlichung.
- **Marketing:** Strategie, Research, Brand, Produkt, Creative, Content, SEO, Paid, Social, CRM, Analytics, CRO, Commerce und Compliance. Messbare Funnel/KPI, Budgetpacing, A/B-Analyse, LTV, Keyword-Heuristik, Attribution, UTM, Szenarien und Entwurfsbriefs; bestehende Marketing-Belegkette bleibt erhalten.
- **Technologie:** Architektur, Softwareentwicklung, Mobile, Daten, KI, Cloud, SRE, Security, Privacy, QA, CI/CD und Doku. SLO, Kapazität, Queue, Storage, OpenAPI, Rechte- und Risikoanalyse, Abhängigkeitsgraph, Latenz, Backup sowie Originalcode für einen lokal ausführbaren HTTP-Dienst samt Tests.
- **Film:** Producing, Regie, Drehbuch, Camera, Licht, Art, Script Supervision, Audio, Editing, VFX, Color und QC. Beat Sheet, Breakdown, Shot-Timeline, Sichtfeld, Belichtung, Drehplanung, Budget, Kontinuität, SRT, Speicherbedarf, Delivery QC und EDL.
- **Serien:** Showrunner, Writers' Room, Story Editing, Canon, Producer, Regie, Art, Post, QC und Release. Series Bible, Arc Map, Episode Beats, Wissens-/Canon-Prüfung, Staffelbudget, Blockplan, Kalender, Retention, Recap und Delivery Manifest.

## Start in normaler Termux-Shell (Node.js >=22)
```bash
cd code/fox-leitstand
node src/leitstand.mjs
```
Browser auf demselben Gerät: http://127.0.0.1:4173. Die Werkzeugkonsole listet die tatsächlichen Rollen und ihre Eingabeschemas. Kein öffentlicher Zugriff erforderlich.

MCP über stdio (je Fach ein Prozess):
```bash
node src/entry.mjs gaming mcp
node src/entry.mjs marketing mcp
node src/entry.mjs technology mcp
node src/entry.mjs film mcp
node src/entry.mjs series mcp
```
Für einen MCP-Client jeweils `command: node`, `args: ["/ABSOLUTER/PFAD/code/fox-leitstand/src/entry.mjs","gaming","mcp"]` (Rolle entsprechend austauschen). IPC: `openIpc(role)`, `list()`, `call(tool,args)`, `close()`.

## Fachübergreifende praktische Pipeline
```bash
node src/five-studio.mjs ./fox-five-example FOX-Original "Eigene Exploration mit spielerischen Herausforderungen"
```
Erstellt ausschließlich einen neuen Ausgabeordner, kein Überschreiben: originales Webspiel mit Code und Tests, Marketingplan und Beispielkalender, Technologie-Service mit OpenAPI und Tests, Film-Shotliste/EDL, Series Bible/Staffelbögen, prüfsummengebundenes Manifest. Der Beispielkalender ist ein Entwurf, kein Veröffentlichungsauftrag. Der SHA-256-Hash bindet Bytes, authentifiziert keinen Autor.
```bash
(cd fox-five-example/gaming && node --test game.test.mjs)
(cd fox-five-example/technology && node --test service.test.mjs)
```
Das HTML kann nach Kopie in einen zugänglichen Ordner lokal im Browser geöffnet werden. Kein externer Dienst, keine Abhängigkeiten oder fremde Assets.

## Sandbox und Cloudflare
Die bestehenden restriktiven MCP/IPC-Transportgrenzen gelten für alle Rollen. Keine Shell-Tool-Freigabe, kein direkter Zugriff auf Gehirne, Ausführung unbekannten Codes, externe Veröffentlichung oder ungefragte kostenpflichtige Vorgänge. Der bisherige Docker-Adapter bleibt ausdrücklich operator-only; auf Termux ohne kompatiblen Linux-Docker-Host keine echte OS-Isolation.
Der Cloudflare-Worker enthält die fünf reinen Spezialistenbereiche (alte Fox/Marketing-Belegübergabe nur lokal). GET /health, authentifiziert GET /tools?role=gaming bzw. role=marketing/technology/film/series, POST /run mit role, tool, args. Das vorhandene Secret FOX_GAMING_TOKEN bleibt erforderlich (mind. 32 Zeichen). Ohne gültiges Secret ist nur der minimale Health-Status erreichbar. Keine externen Modelle oder Cloud-Sandbox. Die Worker-Dateien werden gemeinsam hochgeladen, einschließlich aller importierten Module.

## Abnahme
`node --test` nach vollständiger Implementierung. Lokale Vertrags- und Transporttests, numerische Tests, tatsächliche Ausführung generierter Node-Programme. Realer Browser-Playtest, Engine-Rendering, professionelle Film-/Serienproduktion, Marktdaten und universelle Meisterschaft sind nicht dadurch bewiesen. Diese Anforderungen benötigen Zielhardware, reale Quellen, Produktionswerkzeuge und unabhängige Abnahme.
