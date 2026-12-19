# FOX — Modellgestützte Lern- und Produktionslaufzeit

## Abnahmevertrag und Korrekturschleife

`src/agent-learning.mjs` ergänzt die vorherigen algorithmischen Lernrezepte: Ein ausdrücklich konfiguriertes Modell plant zulässige Eingaben für alle vereinbarten Aufgaben, ehe die IPC-Ausführung beginnt. Die fünf Fachbereiche laufen in der Reihenfolge Gaming, Marketing, Technologie, Film, Serien. Die Aufgaben werden einzeln ausgeführt, aber **erst nach Abschluss aller Aufgaben** durch die unveränderlichen Owner-Assertions gemeinsam bewertet. Bei FAIL bekommt das Modell nur die fehlgeschlagenen Aufgaben mit ihren Befunden zur Korrektur; anschließend wird die ganze Phase erneut geprüft. Bei PASS wird die konkrete Eingabestrategie samt Prüfhash dauerhaft gespeichert und bei einem identischen Vertrag/Modell erneut verwendet. Ein FAIL speichert keine erfolgreiche Strategie.

Der Owner bestimmt Werkzeug, unveränderliche Eingaben, veränderliche Felder, Ziel, Behauptungen und Reparaturbudget. FOX kann keine weiteren Tools, Shell-Befehle, eigenen Prüfbedingungen oder feste Eingaben einschleusen. Die Modellantwort ist untrusted JSON und wird gegen lokale Schemas geprüft. Aussagen und Befunde lassen sich nicht durch frei formulierte Modelltexte ersetzen. Keine Gewichtsänderung, kein unbegrenztes Selbsttraining, kein selbstständiges Umschreiben des Kerns. Fachliche Verträge müssen tatsächlich die gewünschten Eigenschaften prüfen.

## Termux / lokaler Host

Node.js >=22. Einen **bereits eingerichteten, ausdrücklich freigegebenen** Chat-Completions-kompatiblen Modellserver wählen. Ohne Modellserver ist der Modellbetrieb nicht möglich. Beispiel für einen lokalen kompatiblen Server:

```bash
cd fox/code/fox-leitstand
export FOX_MODEL_URL=http://127.0.0.1:11434/v1/chat/completions
export FOX_MODEL_NAME='HIER_DEN_TATSAECHLICH_INSTALLIERTEN_MODELLNAMEN_EINTRAGEN'
npm run learn:agent -- example-agent-contract.json ./fox-agent-memory
npm run leitstand
```

Der Chat ist über http://127.0.0.1:4173 erreichbar. Er lässt FOX pro gewähltem Fachbereich bis zu vier registrierte, reine IPC-Tools auswählen und ausführen; Ergebnisse erscheinen als überprüfbare Tool-Nachweise. Die Konsole bleibt ohne Modell verfügbar. Die letzten Nachrichten werden an den explizit konfigurierten Modellserver gesendet. Ein HTTPS-Dienst kann einen vom Betreiber gesetzten `FOX_MODEL_TOKEN` verwenden; keine Tokens in Git, URLs oder Chat. Externe Modellanbieter können Kosten verursachen; FOX bucht keinen Dienst selbst. Der Testserver simuliert Modellantworten, nicht Modellqualität.

## Reale Produktion

Auf einem Host mit Blender, FFmpeg und FFprobe:

```bash
npm run studio:production -- ./fox-production
# Optional: eigene validierte Levelbeschreibung
npm run studio:production -- ./fox-production /pfad/zur/level.json
```

Die Pipeline prüft eine tatsächlich spielbare Route, erzeugt aus begrenzten Gitterdaten eine originelle modulare 3D-Szene in Blender und schreibt eine editierbare BLEND-Datei, ein GLB-Asset, ein PNG und ein H.264-Vorschauvideo. FFprobe und ein GLB-Parser prüfen Exporte, Gittertiles, Hindernisse, Spawn/Goal, Geometry, Bildformat, Videoauflösung, Dauer und Frames. Artefakt-Hashes und abschließendes PASS/FAIL stehen in `final-exam.json`. Das Video ist ein Kamerazoom auf einen Render, kein voll animierter Film. Keine fremden Assets, kein beliebiges Python oder Modellskript. Blender und FFmpeg sind lokale, vom Betreiber installierte vertrauenswürdige Programme, **keine OS-Sandbox**. Für untrusted generierten Code bleibt die separate Sandbox erforderlich. Auf Android können diese Programme fehlen; hierfür ist ein kompatibler Produktionshost nötig.

Cloudflare stellt weiterhin die bereits eingerichteten reinen Fachtools bereit. Die Modell- und Produktionslaufzeit läuft lokal. Keine automatische öffentliche Freigabe und keine Cloud-Kostenänderung.
