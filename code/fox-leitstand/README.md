# Fox-Plattform × Fox-Marketing – lokale Plattform-Werkzeuge

**Aktueller Entwicklungsstand 0.13.0:** [FOX Continuity & Performance](FOX-CONTINUOUS-PERFORMANCE.md) – verifizierter, messbarer Regressionsmonitor und Checkpoint-Fortführung. Alle älteren Stände bleiben historisch nachgewiesen.

**Aktueller Entwicklungsstand 0.12.0:** [FOX Architects – Adaptive System Architecture](FOX-ADAPTIVE-ARCHITECTURE.md) mit Designer-Tools, eigenem Terminal, Checkpoint-/Signaturarchitektur und Rechtsseiten-Vorlagen. Vorige Versionsstände bleiben in der Git-Historie erhalten.

**Aktueller Entwicklungsstand 0.11.0:** [FOX KEY MASTER – lokale Eigentümeridentität, verschlüsselter Anbieter-Tresor und echte Releasesignatur](FOX-KEYMASTER.md). Frühere Stände bleiben historisch nachgewiesen.

**Aktueller Entwicklungsstand 0.10.0:** [FOX TRANSCENDENCE – Entwicklungsziel, Lizenz und Projektzeichnung Fox Architects](FOX-TRANSCENDENCE.md). Der Stand 0.9.0 und seine Nachweise bleiben erhalten. Die nachfolgenden historischen Abschnitte beschreiben frühere Plattformstände.

Eigenständiges, neu geschriebenes Schnittstellen-Repository. **Gehirne sind nicht Teil dieses Repos.** Es wurden keine vorhandenen Gehirne, Prompts, Wissensspeicher, Modellgewichte oder privaten Laufzeitdateien geöffnet, kopiert oder verändert. Das Projekt implementiert keine KI-Inferenz. Vorhandene Stände werden nur als Fundstellen aufgeführt.

## Start

Node.js 22 oder neuer. Keine npm-Abhängigkeiten für den Betrieb.

**Leitstand:** ZIP entpacken und im entpackten Verzeichnis `node src/leitstand.mjs` starten. Danach [http://127.0.0.1:4173](http://127.0.0.1:4173) im Browser **auf demselben Computer** öffnen. Bei belegtem Port unter macOS/Linux `PORT=4180 node src/leitstand.mjs` wählen. Stoppen mit Strg+C.

1. »Testfall einsetzen« → »Entwurf erstellen«: Der Gaming-Claim erscheint im Entwurf, der unbestätigte Sicherheits-Claim bleibt zurück.
2. Für eigene Projekte den Testfall überschreiben. Jede vertrauenswürdige Aussage kontrollieren; das Feld `verified` ist **deine Kennzeichnung**, kein Nachweis durch das Programm.
3. In der Werkzeug-Konsole sind die zehn real erreichbaren Werkzeuge mit ihren Eingabeschemas verfügbar.
4. App und API sind nur an IPv4-Loopback gebunden und nicht öffentlich zu hosten. Andere lokale Prozesse mit Netzzugriff sind keine Sicherheitsgrenze. Der Leitstand speichert nichts; Eingaben bleiben bis zum Neuladen im Formular. Keine APK, kein öffentliches Hosting und kein Zugriff auf Originale.

**Weitere Start- und Prüfkommandos:**

```sh
node --test
node src/demo.mjs
node src/entry.mjs fox mcp
node src/entry.mjs marketing mcp
```

Die letzten zwei Kommandos warten jeweils im **MCP-stdio**-Modus auf einen Client. Beispielkonfiguration: `examples/mcp.json`; dort einen absoluten Pfad zu `src/entry.mjs` eintragen. Optionale Abnahme mit dem offiziellen Python-SDK: `python3 test/mcp_sdk.py`, setzt das Paket `mcp` voraus. MCP selbst öffnet keinen Serverport und benötigt keine Cloud-Anmeldung.

**IPC:** `openIpc("fox")` oder `openIpc("marketing")` aus `src/ipc-client.mjs`. Der Client startet je Rolle einen Kindprozess mit privatem, geerbtem Node-IPC-Kanal. Unterstützt sind `list()`, `call(tool,args)` und `close()`. Dies ist Rechner-IPC, kein Android-Binder-Adapter. Der Demo-Ablauf verwendet beide voneinander getrennten Prozesse.

## Tatsächliche Werkzeuge

| Fox-Plattform | Fox-Marketing |
|---|---|
| Frame-Zeit, P95/P99 und Budgetverletzungen | Kampagnenentwurf mit übergebenen Belegreferenzen |
| Enzo-/LEO-Renderbeleg mit Projektbindung | Gewinnschwellenrechnung aus Eingaben |
| Deklarierte Werkzeugrechte gegen feste Policy prüfen | Content-Kalender mit UTC-Daten |
| WCAG-Kontrastrechner | |
| Anime-Shots und Frame-Timecodes | |
| Abhängigkeitsgraph, Ausführungswellen und kritische Dauer | |
| Belegumschlag mit SHA-256 für Fox-Marketing | |

**Fusion:** Fox erstellt auf ausdrücklichen Aufruf einen Belegumschlag. Der Aufrufer übergibt ihn explizit an Fox-Marketing. Fox-Marketing prüft die Prüfsumme, übernimmt nur Claims mit passender Belegreferenz und hält andere zurück. Es veröffentlicht nichts und gibt keine Sicherheits- oder Produktfreigabe. Die Prüfsumme bindet die Daten, authentifiziert den Absender aber nicht. Die Wahrheit der Nutzerbelege überprüft dieser Workflow nicht unabhängig.

## Sicherheitsgrenzen

- Beide MCP-Server arbeiten über stdin/stdout, beide IPC-Rollen über den Elternprozess; keine Listener, kein HTTP, keine Shell-, Datei-, Provider-, Geheimnis- oder Gehirnwerkzeuge.
- Werkzeugnamen, Felder, Größen und zulässige Aktionen sind begrenzt. IPC-Kindprozesse bekommen eine leere Anwendungsumgebung; der autorisierte Elternprozess bleibt Vertrauensgrenze.
- Quellcodegrenzen und Eingabevalidierung sind **keine OS-Sandbox**. Bei späterer Vernetzung separate Authentisierung, echte Signaturen und Berechtigungen ergänzen.
- Ergebnisse auf einem Linux-Rechner geprüft. GitHub Copilot, Android, iOS und produktive Hosting-Integration sind keine nachgewiesenen Bestandteile.

## Bestehende Quellen und offene Anschlüsse

DASH 2.0 und NEXUS ONE 0.2.0 sind im früheren privaten Drive-Paket erhalten. Ihre Laufzeiten wurden in diesem Repository nicht geöffnet oder verbunden. Jarvis, KRYPTEX, Pandora Hub und die weiteren Projektstände bleiben als separate Originale erhalten. Der Enzo-/LEO-Belegadapter verarbeitet ausschließlich ausdrücklich übergebene JSON-Daten in der bestehenden Schnittstellenform.

**Offen:** eindeutig zuordenbare Quellstände für Blitz, Donner/Club, Exodia, Genesis und Nemesis sowie der Fox-Marketing-Originalexport. Diese Namen werden nicht mit erfundenen Modulen gefüllt. Ein Anschluss braucht eine dokumentierte Schnittstelle oder einen freigegebenen Export, nicht den Zugriff auf ein Gehirn.

## FOX Gaming Studio
Die zusätzliche Gaming-Rolle erweitert denselben Leitstand, MCP und IPC. Details, Befehle und Grenzen: [GAMING.md](GAMING.md).

## FOX Studio: fünf Fachbereiche
Gaming, Marketing, Technologie, Film und Serien, jeweils mit eigenem Rollenprofil, Curriculum, Werkzeugen, MCP/IPC-Schnittstelle und gemeinsamer Artefaktpipeline.
[FOX-STUDIO.md](FOX-STUDIO.md)

## FOX Mastery – detaillierte Methoden und fortlaufende Korrektur
[FOX-MASTERY.md](FOX-MASTERY.md) dokumentiert die tiefere Spezialistenstruktur, individuellen Methodennachweise, ausführbare Fachwerkzeuge sowie den Lernzyklus mit einer Abschlussprüfung pro vollständigem Versuch, Reparatur und dauerhaftem Strategiegedächtnis.

## FOX Agent und Produktionslaufzeit
[FOX-AGENT-PRODUCTION.md](FOX-AGENT-PRODUCTION.md) beschreibt den zusätzlichen modellgestützten Lernzyklus mit unveränderlichen Abnahmekriterien, den lokalen Chat mit tatsächlichen IPC-Werkzeugaufrufen und die getestete Blender-/FFmpeg-Produktionspipeline. Der maschinenlesbare Nachweis steht in [ABNAHME-AGENT.json](ABNAHME-AGENT.json). Ein echtes Sprachmodell muss der Betreiber ausdrücklich konfigurieren; kein Anbieter wird automatisch gebucht.

## FOX 0.6 – Team-Workflows und gemeinsame Produktion
[FOX-WORKFLOW-RELEASE.md](FOX-WORKFLOW-RELEASE.md) dokumentiert die datenabhängige fachübergreifende Auftragssteuerung und den Original-Produktionsauftrag FOX Meridian (sechs Sektoren, Replay-Service, Marketingentwürfe, echter animierter 3D-Clip und Serienbibel).

## FOX 0.7 – Groq und Runtime
[FOX-GROQ-RUNTIME.md](FOX-GROQ-RUNTIME.md): Anbindung mit sicherer Schlüsselreferenz, native Groq-Funktionsaufrufe über FOX IPC, begrenzte WASM-Ausführung, tatsächliche Navigation-Policy-Gewichtsanpassung und authentifizierter HTTP-MCP-Transport.

## FOX 0.8 – Werkzeugbank und Multiplikator
[FOX-TOOLBANK.md](FOX-TOOLBANK.md): ein gemeinsamer MCP-/IPC-Einstieg für registrierte Fachwerkzeuge, Suchfunktion, fachübergreifende Kits, sichere Ausführung, finite Multiplikatorprofile und kombinierte Abnahme.

## FOX Nervensystem und Eminence 0.14.0

[FOX-NERVOUS-SYSTEM.md](FOX-NERVOUS-SYSTEM.md) — Grok (xAI), verknüpfte verschlüsselte Gedächtnisse, lokale Nutzerauswahl, sichere Wiederherstellung, Engpassprüfung und gemeinsame Release-Kette. Die vorhandenen Freigaben bleiben erhalten.
