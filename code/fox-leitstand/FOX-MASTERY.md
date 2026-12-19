# FOX — Fachliche Tiefe, Ausführung, Lernen und Evolution

**Priorität:** Gaming → Marketing → Technologie → Film → Serien. FOX wird nicht durch einen Haufen generischer Jobtitel als fertig erklärt. Die bisherige Studiohierarchie bleibt erhalten; `src/specializations.mjs` ergänzt pro Disziplin konkrete Unterdisziplinen, Methoden, praktische Artefakte, Abnahmekriterien und gegebenenfalls bereits verknüpfte ausführbare Werkzeuge. Die Methoden erhalten stabile IDs für individuelle Nachweise. Nicht alle Methoden besitzen bereits einen automatisierten Ausführungsadapter; fehlende Engines und externe Werkzeuge werden nicht simuliert.

## Eine kohärente Lernphase

1. **Plan:** Ziel, Eingaben, Voraussetzungen, Budget, Artefakte, Abnahmekriterien und Reihenfolge vollständig vorab festlegen.
2. **Lernen:** Fachmethoden anhand konkreter Aufgaben anwenden; jedes Detail benötigt eigenen Nachweis.
3. **Ausführen:** Reale Toolprozesse, Outputs und Fehler erfassen. Keine vorzeitige Zertifizierung.
4. **Eine Abschlussprüfung am Ende:** Alle festgelegten Kriterien werden gemeinsam ausgewertet.
5. **Korrektur:** Fehlgeschlagene Aufgaben werden mit einem begrenzten, freigegebenen Reparaturverfahren korrigiert. Der vollständige Abschluss wird wiederholt, nicht nur der zuvor gescheiterte Einzeltest.
6. **Evolution:** Nach bestandener Abnahme die verifizierte Reparaturstrategie, Befunde und Hashes speichern. Spätere identische Aufgaben greifen auf die erfolgreiche Strategie zurück und werden trotzdem erneut geprüft.

Die höchste Kompetenzstufe ist keine Zahl aus einer Datenbank. Die Spezialistenprüfung verlangt Nachweise zu jedem einzelnen Methoden-ID-Feld und allen fachlichen Abnahmekriterien, einschließlich Owner-Zustimmung; fremde Belege bleiben bis zur unabhängigen Prüfung unbestätigt. Wiederholte Messwerte werden mit einer expliziten Referenz und einem Ziel verglichen. Kein automatischer Umbau des Kerns, keine gefälschte Perfektion.

## Praktisch lauffähiger Lernzyklus

In normaler Termux-Shell, Node.js >=22, im Verzeichnis `code/fox-leitstand`:

```bash
node src/learning-phase.mjs ./fox-learning-workspace
node src/learning-phase.mjs ./fox-learning-workspace
```

Der erste Lauf plant fünf reproduzierbare synthetische Fachbenchmarks. Er startet mit einfachen Ausgangsstrategien. Erst bei Abschluss aller fünf Aufträge erfolgt eine einzige unabhängige programmatische Prüfung. Fehlgeschlagene Aufgaben werden durch die jeweils implementierte sichere Reparaturmethode korrigiert: kürzester Pfad, begrenzte Budgetoptimierung, Failover-Kapazität, Drehplan, spoilerfreier Recap. Der gesamte Versuch wird wiederholt. Bei Erfolg schreibt FOX die akzeptierten Strategien in `learning-memory.json`. Der zweite Lauf nutzt diese Strategien erneut und prüft wiederum das vollständige Ergebnis. Die erzeugten Run-Ordner enthalten Plan, alle Versuche, Abschlussbericht und Hashes. Kein Netzwerk, keine Ausgaben, keine Veröffentlichung.

## Eigene Aufgaben mit gleicher Abschlusslogik

```bash
node src/configurable-learning.mjs example-learning-plan.json ./fox-custom-learning
```

Eine Datei definiert eigene fachliche Tools, geordnete Kandidaten und konkrete Assertions. FOX führt alle Aufgaben in der vereinbarten Reihenfolge aus, bewertet sie anschließend in einem Abschlussbericht, korrigiert fehlgeschlagene Aufgaben durch den nächsten freigegebenen Kandidaten und prüft erneut. Erfolgreiche Kandidaten werden planhashgebunden gelernt. Unbekannte oder nicht freigegebene Tools werden verworfen. Maximal fünf Korrekturschleifen; Unlösbarkeit wird als FAIL dokumentiert. Das System lernt überprüfte Strategien, **nicht Modellgewichte**; generisches selbstständiges Erfinden neuer Reparaturstrategien setzt eine tatsächliche Modell-/Engine-Anbindung voraus.

## Fachwerkzeuge für jede Spezialisierung

Über MCP/IPC pro Rolle:
- `<rolle>_specializations`: paginierter Fachkatalog.
- `<rolle>_specialty`: spezifische Methoden und Nachweis-IDs.
- `<rolle>_specialty_search`: Suche nach Methode, Artefakt, Fachbegriff.
- `<rolle>_practice_plan`: Lern- und Praxisplan von Anfang bis Ende.
- `<rolle>_final_exam`: alle Methoden und Akzeptanzkriterien in einer abschließenden Belegprüfung.
- `<rolle>_benchmark_evolution`: wiederholte Baseline/Kandidat-Messungen, Ziel und Regressionsgates.

Neue Berechnungsmethoden enthalten unter anderem: deterministische Labyrinthgenerierung, Kamera-Frustum, Physikschritt, Inventar, Sichtlinie, Texture Atlas, Jitter, Animation; RFM, Stichprobengröße, Preiselastizität, Media-Frequency, SEO-Metadatenprüfung, Budgetallokation; Migration, Quorum, Retry, Cache, Data Quality, Datenklassifikation, Token Bucket, Retrieval-Metriken und Failover; Schärfentiefe, Aspect Fit, Shot Coverage, Rendermodell und Audio-Sync; Serien-Timeline, Figurenpräsenz, offene Threads und Sprachabnahme.

## Technische Grenzen

Der Lernzyklus ist tatsächlich ausführbar, arbeitet jedoch mit begrenzten sicheren Tool-Rezepten und überprüfbaren Assertions. Die modellgestützte Inferenz-Schnittstelle, lokale Werkzeug-Chat-Funktion und echte Blender-/FFmpeg-Pipeline sind inzwischen in [FOX-AGENT-PRODUCTION.md](FOX-AGENT-PRODUCTION.md) dokumentiert. Ein wirklich angeschlossenes LLM, Unity/Unreal/Godot-Editorintegration, vollständige Filmproduktion, Live-Marktdaten und produktionsgeprüfte OS-Sandbox bleiben offene Integrationsaufgaben. Unbekannte oder noch nicht automatisierte Kompetenzen werden als solche angezeigt. Die Cloudflare-API stellt die reinen Spezialistentools zur Verfügung; die dauerhafte Lernlaufzeit bleibt lokal und wird nicht ungeschützt veröffentlicht. Keine neue Kostenbuchung.
