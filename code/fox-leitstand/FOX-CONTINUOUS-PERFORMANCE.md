# FOX Architects — Continuity & Performance 0.13.0

Der bestätigte FOX-Stand 0.12.0 bleibt vollständig erhalten. Der nächste Meilenstein fügt einen ausführbaren lokalen, systemweiten Performance- und Regressionsmonitor hinzu, der auf dem tatsächlich geprüften Bestand aufbaut. Das Ziel ist dauerhafte Ergebnisqualität, effiziente tatsächliche Ausführung und belegte Weiterentwicklung, nicht eine behauptete Lichtgeschwindigkeit.

## Arbeitsweise
Acht feste reale IPC-Prüfpfade verbinden Gaming-Routen und unabhängiges Replay, Marketing-Kalkulation, Technologie-Kapazität, Film-Timeline, Serien-Kontinuität, Design-Kompilierung, Wissensbank und Systemarchitektur. Der Runner öffnet isolierte IPC-Arbeiter einmal, führt pro Handler einen ausgewiesenen Warmup aus und nutzt getrennte Rollen parallel in begrenztem Umfang. Jede komplette Phase erhält eine Endprüfung. Aufrufanzahl, reale IPC-Roundtrip-Zeiten (p50/p95), Durchlaufzeit, verschachtelte Fachtool-Aufrufe und echte Qualitätsprüfungen werden getrennt ausgewiesen. Es gibt keine Modellanfragen in dieser synthetischen Benchmark-Kette.

Vor einem Lauf müssen sämtliche im Release-Manifest erfassten Dateien und die Checkpoint-Historie konsistent sein. Jeder Zyklus prüft den unveränderten Release-Fingerabdruck, sichert die tatsächlichen Ergebnisse, erhält Zeitstempel und zufällige Checkpoint-Kennung. Vergleiche erfolgen nur bei identischem Manifest, Prüfworkload und Wiederholungsanzahl. Ein geänderter Stand bildet eine neue Baseline. Latenzabweichungen oberhalb einer festen Meldegrenze werden als Prüfbedarf ausgewiesen; die bestehende Produktionsprüfung und die Freigaberegeln werden dadurch nicht eigenmächtig verändert.

## Ausführung

```bash
npm run fox:terminal -- monitor 10 3 2 --approve
npm run fox:terminal -- journal
```

Der Befehl genehmigt zehn Wiederholungen pro Phase, höchstens drei Zyklen, zwei Sekunden Abstand. Harte Grenzen: 1–50 Wiederholungen, 1–5 Zyklen, maximal 1.000 gemessene IPC-Anfragen und höchstens eine Stunde Abstand. Die Architektur besitzt eine dauerhafte Historie, der konkrete Lauf bleibt begrenzt. Für regelmäßige kontrollierte Ausführung startet der Owner den Monitor erneut; ein dauerhaft unbeaufsichtigter Hintergrunddienst wurde nicht gestartet. Bei Qualitätsfehler stoppt der Lauf; deutliche Latenzabweichungen stoppen mit Prüfbedarf, ohne ein bereits geprüftes System ungefragt zu verändern.

## Wirtschaftlicher Meilenstein
Die persönliche, vom Owner gesteuerte Freigabesicherung ist separat von der gesetzlichen und fachlichen Vollständigkeit schaltbar. Ein freiwillig dokumentierter erster bestätigter Zahlungseingang kann eine überprüfbare Planung für den Ausbau und weitere Lizenzen anstoßen. Es gibt keine automatische Veröffentlichung, Kontoaktion, Kaufentscheidung, Lizenzierung oder Gründung. Eine anwendbare Gewerbeanmeldung ist bei Beginn der Tätigkeit erforderlich und nicht erst bei einem späteren Zahlungseingang ([§ 14 GewO](https://www.gesetze-im-internet.de/gewo/__14.html)).

## Prüfstand
`ABNAHME-CONTINUITY.json` dokumentiert lokale Testergebnisse und die kontrollierten Ausführungsbeispiele. Signierte Checkpoints verwenden weiterhin den bereits sicheren Key Master. Eine digitale Owner-Signatur entsteht auf dem Gerät des Owners. Live-Marktdaten, unbestätigte Unternehmensdaten und Cloudflare-Mailrouting bleiben gesonderte Freigaben.

**Copyright (c) 2026 SÆPHRiX · AGPL-3.0-or-later**

**Fox Architects**
