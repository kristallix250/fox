# Fox-Agenten und Module
- Agenten: FOX (zentraler Strategiekopf), DASH (Geschwindigkeit und Skalierung), PANDORA (Daten und Wissen), ENZO (Kommunikation und Oberfläche), LEO (Automatisierung).
- Module: PANDORA, ENZO, LEO, EXODIA (Fusion), EXECUTE (Betrieb), MARKT (Strategie und Umsatz).
- Der Orchestrator zerlegt eine Anfrage in drei Hintergrundaufgaben für spezialisierte Agenten.
- Die Klon-Architektur: ein Verteiler nimmt Aufträge an, begrenzte Warteschlange, mehrere Klone antworten, ein Konsens wählt die ähnlichste Antwort. Ohne GPU antwortet jeder Klon regelbasiert aus dem Wissen.
