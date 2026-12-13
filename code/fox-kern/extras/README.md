# Fox-Kern · Zusatzmodule , INERT

Alle Module hier sind **AUS**. Sie starten nicht automatisch, rufen keine echten APIs auf und sind an kein Netzwerk angebunden.
Jedes Modul braucht vor dem Lauf eine **ausdrückliche Aktivierung und eine Entscheidung von SÆPHRiX** (Besitzer). Ohne diese Freigabe bleibt alles aus.
Der Schalterstand steht in extras_schalter.json. extras.py liest ihn nur und lehnt jedes Aktivieren und Starten ab.

| Modul | Datei | Zustand |
|---|---|---|
| Trading-Simulation | quellcode/fox_all_in_one.py | AUS (würde Kursdaten aus dem Netz laden) |
| Trading-IPC (Apex) | quellcode/apex.rs | AUS, nicht kompiliert |
| Trading (Shadow) | quellcode/shadow_eminence.rs | AUS, nicht kompiliert, Handelsrecht und Risiko vorher prüfen |
| Werkzeug-Bauer | quellcode/verified_tool_builder.py | AUS (würde ein KI-Modell aufrufen) |
| Orchestrator X | quellcode/x.py, quellcode/x_cli.py | AUS |
| Enzo-Sentinel | quellcode/sentinel.py | AUS (Original lauscht auf allen Schnittstellen) |

## Nicht kopiert
Shell-Verlauf, Konfigurationen, Schlüssel, Tokens, Signaturen, Zahlungs-, Hauptbuch- und Lizenzdaten sowie kompilierte Binärdateien.

## Prüfen
    cd code/fox-kern/extras && python3 -m unittest -v test_extras
