# FOX Gaming Studio – Erweiterung des bestehenden Leitstands
Die bestehende Verfassung, Kern-Engine, Marketingrolle, Prompts und Modelle werden nicht ersetzt.
Gaming wird über den vorhandenen Registry-, MCP- und Node-IPC-Mechanismus als dritte Rolle ergänzt.
Die 18 Phasen sind eine neue vorgeschlagene fachliche Konkretisierung; keine Rekonstruktion einer fehlenden Originaldatei. Keine FPS-Vorgabe.

## Fachlicher Umfang
Die maschinenlesbare Studiohierarchie in `src/gaming-curriculum.mjs` modelliert Studioleitung, Creative/Technical Direction, Produktion, Game/System/Level/Narrative Design, UX, Engine/Gameplay/Graphics/Physics/AI/Network/Tools, Art/Concept/Environment/Character/Technical Art/Animation/VFX, Audio, QA/Automation/Accessibility, Security, Build, Release, Live Ops, Community und Legal. Für jede Rolle gibt es Lernfelder, direkte Vorgesetzte, eine Kompetenzleiter und Phasenverantwortungen. Die Phasen enthalten Liefergegenstände, Abhängigkeiten und Abnahmekriterien. Rollen sind fachliche Zuständigkeiten, keine eigenständig trainierten Modelle.

**Lernen → Ausführen → Ergebnis → Prüfung → Evolution:** L0 ist der Ausgangszustand. L1–L6 erfordern zunehmende Evidenz; L6 (Transzendenz) setzt wiederholte Verbesserungen, keine kritische Regression und Owner-Abnahme voraus. Registry und Werkzeuge können übergebene Evidenz auswerten, aber nicht die Authentizität fremder Nachweise bestätigen. Kein automatisches Ändern der Verfassung, Gates oder Freigaben.

## Benutzung (Node.js 22+, auch Termux)
```sh
cd code/fox-leitstand
node src/entry.mjs gaming mcp
# Alternative: bestehender lokaler Leitstand, der Gaming-Tools zusätzlich listet
node src/leitstand.mjs
# IPC-Demo mit Plan, Pfad und generiertem Originalcode
node src/gaming-demo.mjs
# Echte Arbeitsteilung in vier lokalen Kindprozessen, erzeugt ein neues Projektverzeichnis
node src/gaming-studio.mjs ./fox-grid-new
cd fox-grid-new
node --test game.test.mjs
```
MCP-Client-Konfiguration: command `node`, args `["/ABSOLUTER/PFAD/code/fox-leitstand/src/entry.mjs","gaming","mcp"]`.
IPC: `openIpc("gaming")` aus `src/ipc-client.mjs`, dann `list()`, `call(name,args)`, `close()`.
Die Tool-Schemas sind über MCP tools/list, IPC list() und den bestehenden Leitstand abrufbar.

## Ausführbare Werkzeuge
Studio-Katalog, Rolle, Projektplanung, Gate-Bewertung, Kompetenzvorschlag, Economy, Wahrscheinlichkeit, Kampfbalance, A*-Pfadfindung, Ballistik, Frameprofil, GPU-Texturspeicher, Assetmanifest, Netzwerkbudget, PCM-Audio, Animation, QA-Matrix, Bug-Triage, Retention, kritischer Pfad, Originalcode mit Tests. Keine erfundenen Render- oder Lernnachweise. Die Vorlage generiert einen kleinen neuen Gridspiel-Kern; sie baut keine beliebigen Spiele oder Unity-/Unreal-Projekte.

## Sandbox
Tool-Registry arbeitet ohne Shell, Netzwerk, Dateien oder Gehirnzugriff; dies ist keine OS-Sandbox.
`src/gaming-sandbox.mjs` enthält einen explizit freizugebenden Docker-Adapter, NICHT über MCP freigegeben. Docker auf einem geeigneten Linux-Host und ein vorab geprüftes lokales Node-Image als sha256-ID sind erforderlich. Keine Downloads oder Ausführung auf dem Host als Fallback. Read-only Mount, no network, Prozess-, CPU-, RAM- und Zeitlimits, unprivilegierter Nutzer, Caps entfernt. Für den Read-only Mount müssen die Testartefakte für UID 65534 lesbar sein; kopiere ausschließlich freigegebene Artefakte in einen separaten lesbaren Ordner. Nicht als belastbare Android-Termux-Sandbox ausgeben. Ein Container ist keine VM. Nicht ungeprüfte fremde Images verwenden.

## Cloudflare
`cloudflare/worker.mjs` ist derselbe rechnerische Gaming-Toolkatalog als HTTP-Worker. Beim Upload werden die Module `src/gaming.mjs`, `src/gaming-curriculum.mjs` und `src/schema.mjs` als Geschwister von worker.mjs mitgeliefert.
GET /health ist minimal öffentlich; GET /tools und POST /run erfordern das Worker-Secret FOX_GAMING_TOKEN (mindestens 32 zufällige Zeichen), sonst fail-closed. Kein CORS, keine Dateizugriffe, kein KI-Provider, keine gespeicherten Eingaben. Secret im Cloudflare-Dashboard unter Settings/Variables and Secrets setzen und nie in den Code kopieren. POST /run: JSON `{"tool":"gaming_probability","args":{"probability":0.5,"attempts":2}}`. Kein automatisches Anlegen von Cloud-Abonnements.
Eine echte Cloud-Sandbox, Modellinferenz, Unity/Godot/Unreal-Editoren, externe MCP-Clients und leistungsabhängige Praxistests brauchen separate passende Laufzeiten und Berechtigungen.

## Abnahme
`node --test` prüft bestehende Werkzeuge sowie neue Studiohierarchie, numerische Funktionen, MCP-stdio, IPC, End-to-End-Codegenerierung mit ausgeführtem Test, Ablehnung nicht erlaubter Tools, Docker-Fail-closed und lokale Worker-HTTP-Verträge. Die Testabdeckung ist kein Beweis universeller Gaming-Perfektion.
