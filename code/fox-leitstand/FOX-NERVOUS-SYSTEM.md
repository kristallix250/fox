# FOX Architects — Nervensystem & Eminence (0.14.0)

**Finite, überprüfbare Ausbaustufe.** Die bestehenden Haupt- und Metakausalitätsketten bleiben unverändert autorisiert. Neue Ketten verbinden Wissen, Nutzereingaben, Werkzeuge, Markt-/Designprüfung und Release-Bereitschaft. Kein unbeschränktes Selbstmodifizieren, keine versteckte Persistenz, keine ungewollte Veröffentlichung, keine behauptete Marktführerschaft.

## Termux: Grok (xAI), nicht Groq

Node.js >=22, in diesem Verzeichnis arbeiten. Den bestehenden Fox-Architects-Keymaster verwenden. Nur wenn noch keiner eingerichtet ist: `npm run keymaster -- init FOX`. In der offiziellen xAI-Konsole einen für das eigene Konto zugelassenen Schlüssel einrichten. Nicht im Chat, in Git, in Logs oder in Shell-Befehlsargumenten speichern. Die lokalen Befehle fragen verdeckt nach PIN und ggf. Schlüssel.

```bash
npm run keymaster -- add xai XAI_API_KEY --approve
export FOX_MODEL_PROVIDER=xai
export FOX_MODEL_NAME=grok-4.7
npm run nerve -- init --approve
npm run nerve -- import example-nerve-knowledge.json --approve
npm run nerve -- check-grok --approve --external-approve --keymaster
npm run nerve -- chat --approve --keymaster
```

Der einmalige Gedächtniszugangsschlüssel wird im lokalen Terminal angezeigt. Die Oberfläche bleibt an 127.0.0.1 gebunden. Der Schlüssel gehört separat ins Gedächtnisfeld, nicht in den Modellchat. Wissen wird nur ausgewählt und nach zweiter, ausdrücklicher Freigabe an **einen** Modellanbieter übertragen. Modellvorschläge führen keine Tools aus und speichern keine Erkenntnisse automatisch. Die gewöhnliche Chatfunktion bleibt getrennt. Das Grok-API-Modell kann kontospezifisch abweichen; mit `FOX_GROK_MODEL` lässt sich der Modellname für die Live-Prüfung einstellen. Der xAI-Adapter nutzt Responses API mit `store:false`; das bedeutet nicht, dass die Anbieter keinerlei Datenverarbeitung oder -aufbewahrung vornehmen. Der Nutzer akzeptiert die geltenden Anbieterbedingungen separat.

Für gebundene Geheimnisse kann der Keymaster alternativ bereits autorisierte private Referenzen importieren (`XAI_API_KEY` oder `XAI_API_KEY_FILE`, genau eine Quelle). Kein autonomer Zugriff auf fremde Zugangsdaten. Beispielprofile: `example-grok-model-profile.json`, `example-grok-learning-profile.json` (paralleles Lernen ausdrücklich genehmigen, begrenzte Requests).

## Das zentrale Gedächtnis

| Speicher | Aufgabe |
|---|---|
| knowledge | Angaben/Wissensquellen, ausdrücklich importiert |
| long_term | langfristige Ziele und geprüfte Hinweise |
| short_term | Sitzungsspeicher (RAM, maximal 64, TTL höchstens eine Stunde) |
| ui | freiwillig gespeicherte Präferenzen |
| automation | verifizierbare Befehls- und Prüfberichtreferenzen |
| play | wählbare, freiwillige Kompetenzübungen; keine behauptete Meisterschaft |
| security | Sicherheitsnotizen und Wiederherstellungshinweise |

Jeder dauerhafte Eintrag enthält Quelle, Typ, Sequenz, Zufallsnonce, UTC-Zeit, Vorgänger der gesamten Kette, Vorgänger seines Teilstroms und optionale frühere Referenzen. Lokale Uhrzeit ist keine vertrauenswürdige externe Zeitstempelautorität. AES-256-GCM mit separatem HMAC-SHA-256 schützt Einträge und Kopfzustand; mit der bereits vorhandenen Owner-Identität verifizierter, PIN-geschützter, domänenseparierter Schlüsselumschlag. Separate private Verzeichnisse (0700), Dateien 0600, kein Repo und kein Android Shared Storage. Jede Abfrage liest alle Bytes; ein unverändertes SHA-256-Abbild darf den im Prozess bereits authentifizierten Zustand wiederverwenden. Bei geänderten Bytes erfolgt vollständige Prüfung. Ein exklusiver Write-Lock, atomarer Rename und Sync begrenzen Schäden durch konkurrierende oder unterbrochene Schreibvorgänge. 512 Einträge / 4 MiB je Gedächtnis, kein stilles Überschreiben.

Korrekturen und Vergessen als neue Ereignisse: alte Notizen werden nicht mehr abgerufen oder an Modelle übertragen. **Keine physische Löschung** der verschlüsselten Historie und Backups durch Tombstones. Für tatsächliche Löschung bei Bedarf kontrolliert einen neuen Speicher mit ausschließlich erlaubten aktuellen Angaben anlegen, alte Schlüssel/Speicher und alle Sicherungen nach Prüfung gemäß Aufbewahrungsvorgaben entfernen. Die enthaltene Beispiel-Wissensdatei gibt ausschließlich allgemeine FOX-Projektziele wieder, keine private Chat-Historie oder umfassende Sammlung persönlichen Wissens. Besitzer kann eine eigene JSON-Datei nach demselben Schema importieren.

```bash
npm run nerve -- recall "performance"
npm run nerve -- verify
npm run nerve -- watch 12 5000 --approve
npm run nerve -- practice g_release relaxed --approve
npm run nerve -- chain ':route {"width":3,"height":3,"start":{"x":0,"y":0},"goal":{"x":2,"y":0},"blocked":[{"x":1,"y":0}]}' "route" --approve
```

Begrenzte Überwachung prüft erneut; der offene Leitstand prüft selbst alle zehn Sekunden im laufenden Prozess. Fehler isolieren die Sitzung; es gibt keinen versteckten Neustart oder selbstständiges Wiederherstellen. Der UI-Sperrbutton widerruft den Gedächtniszugriff und leert Sitzungsschlüssel und Kurzzeitdaten. Bereits ausdrücklich abgesendete externe Anfragen lassen sich nicht zwangsläufig zurückholen. Für mehrere Menschen getrennte Schlüsselverzeichnisse (`FOX_KEYMASTER_DIR`) und Gedächtnisordner (`FOX_NERVE_DIR`) nutzen; diese lokale Version ist **kein** fertig öffentliches Mehrmandanten-Identitätsportal.

## Signaturen und Wiederherstellung

```bash
npm run nerve -- anchor "$HOME/fox-nerve-anchor.json" --approve
npm run nerve -- backup "$HOME/fox-nerve-backup-01" --approve
export FOX_NERVE_ANCHOR="$HOME/fox-nerve-anchor.json"
npm run nerve -- verify
npm run nerve -- restore "$HOME/fox-nerve-backup-01" "$HOME/fox-nerve-restored" "$FOX_NERVE_ANCHOR" --approve
```

Owner-signierter Anker muss unabhängig vom aktiven Speicher und seiner Sicherung vertrauenswürdig aufbewahrt werden; aktuelle Anker regelmäßig ausdrücklich erzeugen und separat sichern. Vollständiges Zurückrollen eines gültigen alten Speichers ist nach Neustart ohne unabhängigen aktuellen Anker nicht zuverlässig nachweisbar. Der Owner-PIN und eine getrennt vertrauenswürdige Public-Key-Fingerprint-Referenz schützen die Identitätsprüfung; Angriffe mit vollständiger Kontrolle des laufenden Betriebssystems oder des Master-PINs bleiben außerhalb dieser Garantien. Wiederherstellung ausschließlich in einen neuen Ordner und mit vorhandenem Anker; keine Selbstreplikation, heimliche Persistenz oder Manipulationsunmöglichkeitsbehauptung.

## Eminence: gemeinsame Ordnung der Ketten

Zwei öffentlich sichtbare, read-only MCP-/IPC-Werkzeuge: `fox_eminence_chains`, `fox_eminence_bottlenecks`. Owner-only `nerve market` führt vier tatsächliche Marketing-/Design-Tools aus: Funnel, KPI, vorab definierte A/B-Analyse, originaler UI-Compiler. Prüft zusätzlich freiwillig bereitgestellte aggregierte Usability-Messungen. Synthetische Beispielwerte können nicht als echte Freigabe gelten. Verkauf/Marktfortschritt wird aus vom Betreiber verifizierten Quellen, nicht aus behaupteter Marktstellung abgeleitet. Keine Veröffentlichung, Finanzoperation, Werbeausgabe oder Preisänderung.

```bash
npm run nerve:benchmark
npm run nerve -- market example-market-review.json --approve
npm run nerve -- release example-release-review.json "$HOME/.fox-release-ledger" --approve
```

Letzter Befehl erzeugt einen geprüften **BLOCKED**-Bericht mit Beispielvertrag, solange reale Freigaben fehlen. In einer privaten Konfiguration können tatsächliche Marketingmessdaten (Verweis `market_contract`), private Rechtskonfiguration (`legal_profile`), Signaturpfade und vertrauenswürdiger Fingerprint (`signature`: `publicKeyPath`, `signaturePath`, `expectedFingerprint`) und Owner-Review angegeben werden. `--external-approve --keymaster` führt nach bestandener technischer Phase genau einen autorisierten Grok-Live-Test aus. Ohne Schlüssel kein Live-Test. Vollständiger lokaler Testlauf, gemessene warme IPC-Latenz, Datenintegrität, Grok, Markt-/Nutzerwerte, bestehende rechtliche/Owner-Sperre, Release-Signatur und ausdrückliche Review müssen gemeinsam stimmen. Selbst wenn alle erfüllt sind, Ergebnis nur `READY_FOR_MANUAL_RELEASE_REVIEW` – keine automatische Produktion oder Cloudflare-Veröffentlichung.

Optimierung: Engpässe anhand reproduzierbarer P95-Messungen und unveränderter Testfälle priorisieren. Schnellere CTO-/Marketing-/User-Ketten über direkte lokale deterministische Werkzeuge, nicht unnötige Modellaufrufe; erneutes Benchmarking nach jeder Änderung. Netz-/Modelllaufzeiten, mobile Endgeräte, Kaltstarts, Kosten und Konkurrenzbedingungen sind wechselnd und separat zu erfassen. Lichtgeschwindigkeit, ewige Engpassfreiheit, 100 % Sicherheit oder Marktführerschaft sind keine seriösen technischen oder wirtschaftlichen Garantien.

AGPL-3.0-or-later; Copyright (c) 2026 SÆPHRiX — **Fox Architects**. Bestehende Lizenz, EULA, Betreiberprofil, Owner- und rechtliche Sperren bleiben erhalten. Manifest ist signierbar; echte private Owner-Signatur ausschließlich mit seinem vorhandenen Schlüssel.
