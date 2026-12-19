# FOX 0.9.0 — Werkzeug- und Kompetenzbank / METACAUSE

**Fester Weiterentwicklungsstand, 19. Dezember 2026.** Ausgangspunkt ist FOX 0.8.0 auf dem vorhandenen Entwicklungszweig `fox-gaming-studio`, Commit `53ff5d9d4229ffd6277470edffd8411c789d0026`. Der bestehende Kern, die Rollen, Projekte, Werkzeuge, Nachweise, MCP/IPC, WASM-Sandbox, Produktionsketten und die Multiplikatoren bleiben erhalten.

## Bestand

- 168 registrierte Fachwerkzeuge (FOX, Gaming, Marketing, Technologie, Film, Serien).
- 14 übergreifende Bankwerkzeuge (zuvor 6, hinzu kommen 8).
- 2.010 Wissensknoten: 178 Kompetenzen, 1.078 Methoden, 500 Prüfkriterien, 168 Tools, 80 Disziplinen, 6 Domänen. 2.191 gerichtete Beziehungen, darunter 47 kuratierte Voraussetzungen und 8 fachübergreifende Voraussetzungen. 140 Kompetenzen besitzen verknüpfte ausführbare Werkzeuge; bei den weiteren 38 fehlt eine direkte Tool-Verknüpfung. **Kein Nachweis vollständiger Fachbeherrschung.**
- Prüfkriterien werden nicht als bestanden markiert, nur weil sie in der Wissensbank stehen. Fachliche beziehungsweise manuelle Qualität muss separat überprüft werden.

## Zwei getrennte Kausalitätsketten

```text
FOX-PRODUCTION: Ziel / Auftrag -> freigegebene Strategie -> echte Tools
 -> vollständige Phase -> unveränderte Endprüfung -> Ergebnis/Nachweis
                                                  |
                                                  v
FOX-METACAUSE: Beobachtung -> Bewertung -> Lernkandidaten / Korrektur
 -> Nachweisprüfung -> geprüfte Strategie übernehmen -> Rückkopplung
                                                  |
                                                  v
               nächste FOX-PRODUCTION-Phase mit frischer Regression
```

Der zweite Strang ist **keine Änderung der FOX-Hauptidentität**. Im autonomen Lauf legt der Lernprozess seinen Bericht zunächst nur ab. Die gesonderte METACAUSE-Freigabe liest Bericht und ursprünglichen Vertrag wieder, prüft Fingerabdrücke, Eingaben und Nachweise gegen die unveränderten Bedingungen und übernimmt erst bei komplett bestandenem Portfolio die erfolgreichen Strategien. Der nächste Produktionszyklus führt echte Werkzeuge erneut aus, statt alte Ergebnisse einfach als bestanden anzuzeigen. Neue oder fehlgeschlagene Aufgaben werden innerhalb des freigegebenen Budgets von allen explizit konfigurierten Anbietern bearbeitet. Erfolgreiche Kandidaten werden nach expliziter Anbieterreihenfolge ausgewählt; sie trainieren nicht die Modellgewichte. Eine geänderte Tool-Quelle oder geänderte Verträge invalidieren das zugehörige Gedächtnis. Jede Ausführungsphase erhält eine abschließende Prüfung.

Die Zielgrößen sind Qualität als zwingendes Gate, wenige Modellaufrufe, geringe Ressourcen, praktische Effizienz und reproduzierbare Ergebnisse. Der unabhängige Strategiemotor vergleicht Varianten anhand derselben Tool-Kette und festen Prüfungen, stellt die nicht dominierten Varianten (Pareto) dar und ordnet sie nach expliziten Metrikgrenzen und Gewichten. So ist Wirtschaftlichkeit konkret prüfbar, wenn korrekte Eingangsdaten zu Aufwand, Kosten oder Ertrag vorliegen. Eine Vorhersage ist kein tatsächlicher Umsatz. Kein automatischer Kauf, unkontrolliertes Self-Deployment, unbegrenzte Modellanfragen oder Änderung der Prüfkriterien. Der autonome Zyklus stoppt am vereinbarten Budget oder nach vollständigem PASS und einem zusätzlichen frischen Regressionsdurchlauf ohne Modellaufruf. Für kontinuierliches Lernen den Runner mit neuen oder erweiterten, freigegebenen Verträgen erneut starten. Er ist kein dauerhaft laufender Dienst und startet nicht eigenmächtig bezahlte API-Nutzung.

## Start und Benutzung (Termux / Node.js 22+)

```bash
git clone --branch fox-gaming-studio --single-branch https://github.com/kristallix250/fox.git
cd fox/code/fox-leitstand
npm test
npm run bank:command -- --list
npm run bank:command -- :strategy example-strategy-contract.json
npm run leitstand
```

Lokaler Leitstand: `http://127.0.0.1:4173`. Direkte Befehle gehen ohne externen Modellaufruf an die Bank, auch ohne API-Key. Beispiel innerhalb des Chatfeldes:

```text
:route {"width":3,"height":3,"start":{"x":0,"y":0},"goal":{"x":2,"y":0},"blocked":[{"x":1,"y":0}]}
```

` :render ` verbindet Timeline und Renderbudget. ` :chain ` unterstützt begrenzte eigene Schrittketten mit `{"$input":["key"]}` und `{"$ref":["step","output_field"]}`, konkreten Checks und abschließender PHASE-Entscheidung. ` :strategy ` führt vergleichbare Varianten derselben Kette tatsächlich aus. Kein Shell-Zugang in diesen Befehlen. In MCP/IPC stehen die neuen Funktionen unter `bank` zur Verfügung:
- `fox_competence_inventory`, `fox_competence_search`, `fox_competence_describe`, `fox_competence_path`, `fox_competence_exam_chain`.
- `fox_command_catalog`, `fox_command_run`, `fox_strategy_engine`.

## Alle freigegebenen Modellschlüssel zum Lernen nutzen

Kopiere `example-learning-profile.json` als lokale, nicht geheime Konfiguration (Modelle und **Namen** der Variablen). Groq ist das primäre Beispiel. Ergänze ausdrücklich zugelassene Gemini-, Cloudflare- oder OpenAI-kompatible Profile mit eigenen gültigen Modellnamen und die zugehörigen Schlüssel als Umgebungsvariable oder private Schlüsseldatei. Pro Anbieter höchstens eine der beiden Secret-Quellen verwenden; die separate Freigabe `allow_parallel_learning` bestätigt die jeweilige Datenübermittlung. Bis zu vier unterschiedliche Anbieter/Modelle, begrenzte parallele Aufrufe, höchstens 200 Aufrufe je Lauf. Keine automatische Suche nach anderen Schlüsseln.

```bash
# Bereits sicher gespeicherter Schlüssel; Datei muss chmod 600 haben.
export GROQ_API_KEY_FILE="$HOME/.config/fox/groq.key"
export FOX_LEARNING_PROFILE="$PWD/example-learning-profile.json"
npm run learn:ensemble -- example-agent-contract.json "$HOME/.fox-learning"
npm run learn:autonomous -- example-autonomy-manifest.json "$HOME/.fox-autonomy"
```

Für mehrere Anbieter ausschließlich genehmigte Profile ergänzen. Das Beispiel enthält absichtlich nur Groq und keinen Schlüsselwert. Bestehende separate Chat-Routing-Konfiguration bleibt davon unabhängig. Echte API-Nutzung wurde in diesem Stand nicht verifiziert; die vorhandenen Anbieter-Adapter und die Mehranbieter-Mechanik wurden mit kontrollierten Testantworten geprüft.

## Abnahme / reproduzierbarer Nachweis

```bash
npm test
node scripts/metacause-proof.mjs "$HOME/.fox-proof-$(date +%s)"
```

`ABNAHME-METACAUSE.json` enthält den dokumentierten Endstand: 87/87 Tests, 20 kurze tatsächliche IPC-Routenketten (40 Fachtool-Aufrufe, null Modellaufrufe), die Strategieauswahl und die vollständige fünfdomänige Lerndemonstration mit zwei ausdrücklich simulierten Anbietern: erster Durchlauf FAIL, Korrektur PASS, zweiter Produktionszyklus frischer PASS ohne Modellaufruf. 20 simulierte Modellanforderungen, 25 reale lokale Fachtool-Aufrufe. Die vorherigen 100/1.000/10.000-Batchnachweise, Spiel-/Film-/Serien-/Marketing-Produktionsnachweise und deren Code bleiben im vorherigen Stand erhalten. Keine Aussage über universelle Perfektion, Marktdominanz oder die reale Rechenleistung externer Provider. Der vorhandene Cloudflare-Worker ist unverändert; die Neuerungen sind lokal via MCP/IPC und Loopback-Chat geprüft.
