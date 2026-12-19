# FOX Werkzeugbank und Multiplikator

FOX bietet jetzt eine gemeinsame, tatsächlich ausführbare Werkzeugbank. Sie inventarisiert die vorhandenen Fachrollen und registrierten Werkzeuge dynamisch; neue Werkzeuge in diesen Rollen werden automatisch auffindbar. Sie macht keine Behauptung, alle Tools der Welt zu besitzen. Nicht angeschlossene Dienste oder Engines benötigen genehmigte Adapter.

## Ein gemeinsamer Einstieg

```bash
npm run bank:mcp
# oder regulärer lokaler Leitstand:
bash scripts/connect-groq.sh chat
```

Im Leitstand ist **FOX-Werkzeugbank** als Fachbereich auswählbar. Groq kann mit nativen Function Calls die Bank durchsuchen, Detailinformationen abrufen, passende Werkzeugpakete empfehlen, einzelne reine Fachtools ausführen und konkrete Befunde zurückerhalten. FOX validiert sämtliche Aufrufe. Freigabe- und Selbstzertifizierungswerkzeuge bleiben direkte Owner-Aufgaben. Groq erhält die konkrete Anfrage und tatsächlich verwendeten Tool-Befunde; der Betreiber kontrolliert den API-Schlüssel und das Providerbudget.

Bank-Schnittstelle: `fox_bank_inventory`, `fox_bank_search`, `fox_bank_describe`, `fox_bank_kit`, `fox_bank_execute`, `fox_bank_multiplier`. Die Kits verbinden ausführbare Werkzeuge mit praktischen Techniken, Eingabevoraussetzungen und Abnahmepunkten für Gaming, Marketing, Technologie, Film und Serien. Die Bank kann im bestehenden lokalen MCP/IPC genutzt werden. Der Cloudflare-Worker enthält die bank-integrierte Teilmenge seiner verfügbaren fünf Fachbereiche, sofern der Betreiber sie authentifiziert zugänglich macht.

## Multiplikator-Stufen

| Stufe | Bedeutung |
|---|---|
| 100 | Bis zu 100 ausdrücklich freigegebene lokale Werkzeugaufrufe je Batch inklusive Reparaturen. |
| 1.000 | Bis zu 1.000 Aufrufe einschließlich Wiederholungsversuchen. |
| 10.000 | Bis zu 10.000 Aufrufe einschließlich Wiederholungsversuchen. |
| π | Dynamische Kombination und Erweiterung von Werkzeugketten, jeweils mit ausdrücklichem **endlichem** Budget bis 10.000 pro Batch. |

Die Zahl ist keine Behauptung über Intelligenz, Umsatz, Geschwindigkeit oder Leistungssteigerung. Vorab wird die Worst-case-Aufrufzahl geprüft. Der Operator muss den Lauf ausdrücklich freigeben. Maximal acht parallele IPC-Aufträge, kein automatisches externes Budget. Jede Aufgabe hat feste Kandidaten und eigene deterministische Akzeptanzkriterien. Die Bank schreibt reale Ergebnisse und SHA-256-Nachweise als JSONL. Erst nach allen Ausführungen erfolgt eine kombinierte Abnahme. Bei genehmigten Reparaturkandidaten wird die gesamte Phase erneut ausgeführt und nach Budget geprüft. Für datenabhängige DAGs bleibt `learn:workflow` verfügbar; π kann auf dieser Basis Kombinationen entwerfen, startet aber keine unendliche Schleife.

```bash
npm run bank:batch -- benchmark:100 ./fox-bank-runs --approved
npm run bank:batch -- benchmark:1000 ./fox-bank-runs --approved
npm run bank:batch -- benchmark:10000 ./fox-bank-runs --approved
```

Das sind kleine, synthetische, tatsächlich ausgeführte lokale Berechnungsaufträge über die fünf Fachbereiche. Keine Marktprognosen, keine realen Veröffentlichungen und keine Hochlastgarantie. Eigene JSON-Verträge können mit gleichem Format erstellt werden; die Tools und Assertions werden vor dem Lauf validiert.

## Strategische Positionierung

Die Differenzierung von FOX soll über drei nachprüfbare Dinge entstehen: **Entdecken** (eine konsistente, fachübergreifende Tool-Schnittstelle), **Kombinieren** (wiederverwendbare Kits, dynamische Workflows und gemeinsame Projektartefakte) und **Belegen** (tatsächliche Ausführung, feste Abnahmebedingungen, Korrektur und Nachweis). Das ist eine Produktstrategie, keine belegte Wettbewerbsüberlegenheit oder Absatzgarantie. Marktvalidierung, echte Nutzeranforderungen, Datenschutz, Rechte, Betrieb und unabhängige Qualitätsmessungen bleiben nötig.
