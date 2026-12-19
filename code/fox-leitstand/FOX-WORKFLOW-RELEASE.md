# FOX 0.6 – Fachabteilungen, Produktionsketten und Abnahme

## Durchgängige Teamsteuerung

`src/workflow.mjs` führt einen owner-definierten, gerichteten azyklischen Auftragsgraphen über die echten lokalen IPC-Prozesse aus. Die Abhängigkeiten und Referenzen werden vor der Ausführung festgelegt. Eine Referenz wie `{"$ref":["game","moves"],"scale":4}` verwendet einen echten Tool-Output; sie ist kein eval-Ausdruck. Unbekannte Abhängigkeiten, Zyklen, nicht zugelassene Tools und veränderliche feste Eingaben werden verworfen. Jeder ausgeführte Knoten enthält Eingaben, tatsächliches Ergebnis und Hashes der Vorgänger. Unabhängige Tasks laufen in der Fachreihenfolge; Abhängigkeiten haben Vorrang.

Erst nach Abarbeitung des gesamten Plans findet eine kombinierte Prüfung statt. Fehler können durch freigegebene Kandidaten oder über das ausdrücklich konfigurierte Modell repariert werden. Bei jedem Versuch wird die komplette Kette erneut ausgeführt und bewertet. Nur bestandene Strategien werden gespeichert und bei identischem Vertragsfingerabdruck einschließlich Modellidentität wieder geprüft. Kein Gewichts-Training, keine Selbständerung des Programmcodes, keine Veröffentlichungen.

```bash
npm run learn:workflow -- example-workflow.json ./fox-workflows
```

Der Beispielvertrag zeigt: Gaming-Replay → FOX-Beleg → Marketingentwurf → API-Vertrag → aus den tatsächlichen Spielzügen abgeleitete Filmzeit → Serienkontinuität. Im ersten Versuch ist die vorgegebene Route absichtlich falsch; der Beleg blockiert die Aussage, die Gesamtprüfung scheitert. FOX korrigiert die Route und führt alle Aufgaben erneut aus.

## Originaler gemeinsamer Produktionsauftrag: FOX Meridian

```bash
npm run studio:release -- ./fox-releases 20261219
```

Dies erzeugt eine eigenständige, offline lauffähige Kampagne mit sechs reproduzierbaren Sektoren, Signalrätseln, Lösungssuche über Position und Inventarzustand, Sterne-/Medaillebewertung, Eingabesteuerung und serverseitiger Replay-Bestätigung. Ein lokaler HTTP-Dienst akzeptiert ausschließlich Sektor und Aktionstabelle, nicht vom Client behauptete Ergebnisse. Der Marketingentwurf enthält Hypothesen und beleggebundene Fakten; nicht gemessene Leistungsversprechen bleiben gesperrt. Die Technologieabteilung erzeugt einen API-Vertrag. Blender animiert den tatsächlichen Lösungsweg eines Sektors über drei Kamerashots; FFmpeg codiert 48 Frames bei 24 Bildern/s. Die Serienabteilung liefert eine eigenständige Staffelstruktur mit sechs an die Spielsektoren gebundenen Episoden, Figurenwissen und spoilerfreien Recaps.

Die Abnahme prüft nach allen fünf Produktionsschritten gemeinsam Lösungsspielbarkeit, echte HTTP-Replays, abgewiesene manipulierte HTTP-Eingaben, UI-Auslieferung, GLB-Animation und tatsächlich decodierte Videoframes, Shotliste, Serienkontinuität, Marketing-Sperren und SHA-256-Manifest. Das Manifest enthält die auslieferbaren Artefakte (einzelne Renderframes sind temporäre Produktionsdaten). Die Ausgabe wird nicht öffentlich bereitgestellt. Auf Hosts ohne Blender/FFmpeg/FFprobe bleibt der Produktionsstatus FAIL; der unveränderte Spielserver kann unabhängig betrieben werden.

Nach bestandener Produktion in den Ordner `attempt-N/gaming` wechseln:

```bash
node server.mjs
```

Im eigenen Browser `http://127.0.0.1:4180` öffnen. Das Spiel ist eine isometrische Canvas-Anwendung, nicht ein WebGL- oder AAA-Spiel. Die 3D-Animation ist ein echter kurzer Blender-Render, kein Spielfilm. Für Termux wird Node >=22 vorausgesetzt; für die Filmproduktion ist ein kompatibler Produktionshost erforderlich. Die Browser-GPU, mobile Geräte, externe Modellqualität, Cloudflare-Hosting des Spiels und OS-Sandbox sind nicht automatisch durch diese Prüfung abgedeckt.
