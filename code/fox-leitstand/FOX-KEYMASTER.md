# FOX KEY MASTER · Fox Architects
## 0.11.0 — lokale Eigentümeridentität, Anbieterzugänge und Releasesignatur

FOX KEY MASTER ist die eigenständige Schlüssel- und Identitätsschicht für FOX. Sie ist vom Sprachmodell, den MCP-Fachwerkzeugen, der Kausalitätskette, dem Kompetenzspeicher, der Cloud und dem Releaseschlüssel-Nutzungszweck getrennt. Ziel ist eine einzige bewusste Freigabe und sichere lokale Verwaltung bereits autorisierter Zugangsdaten, keine Umgehung fremder Anmeldungen oder Berechtigungen.

### Aufbau

- Eigentümer wählt einen eigenen lokalen Identitätsnamen. Ein zufällig erzeugtes Ed25519-Schlüsselpaar stellt einen lokalen kryptografischen Identitätsnachweis bereit. Der Name allein authentifiziert niemanden.
- Der binäre private Schlüssel `fox-masterkey.bin` wird mit AES-256-GCM, individueller zufälliger Salt und Nonce sowie scrypt (N=131072, r=8, p=1) verschlüsselt. Private Schlüsseldateien und Tresor bleiben ausschließlich im lokalen owner-only Verzeichnis.
- Die PIN/Passphrase wird interaktiv ohne Terminal-Echo abgefragt. Für numerische PINs mindestens 16 zufällig gewählte Stellen; alternativ eine starke Passphrase mit mindestens 20 Zeichen. Die Schlüsselerzeugung selbst verwendet kryptografisch sicheren Zufall, nicht PIN, Projektzahlen oder Lizenztext als Zufallsquelle.
- Anbieterzugänge liegen separat in `fox-credentials.bin`, ebenfalls authentifiziert verschlüsselt, mit eigenem zufälligem Salt und Nonce sowie eigener Formatkennung. Die Entsperrung prüft die lokale Masterkey-Identität per zufälliger, intern signierter Challenge und bindet sie an den im Tresor gespeicherten öffentlichen Fingerabdruck. Der Owner kann zusätzlich einen separat vertrauenswürdig gespeicherten Fingerabdruck und Identitätsnamen vorgeben.
- FOX importiert ausdrücklich ausgewählte, bereits genehmigte Anbieterreferenzen aus den vereinbarten Umgebungsvariablen oder sicheren Schlüsseldateien. Er durchsucht keine anderen Dateien, Browser-Cookies, Konten oder Passwörter.
- Nur die lokale, vertrauenswürdige Provider-Adapterlogik bekommt einen Schlüssel passend zum genehmigten HTTPS-Origin. Der Sprachmodell-Prompt, das Toolprotokoll, die MCP-Fachwerkzeuge und Kindprozesse erhalten keinen Schlüsselwert.
- Cloudflare-Ausstellung: Mit einer zusätzlich vom Owner freigegebenen Ausstellerberechtigung kann FOX tatsächlich einen kurzlebigen Schlüssel für genau ein Konto und die Berechtigungsgruppe Workers AI Read erstellen. Das Token wird direkt in den Tresor geschrieben, nicht angezeigt. Eine Ausstellerberechtigung ist niemals als Modellcredential verwendbar. Keine automatische Wiederholung einer unklaren erfolgreichen Ausstellung, kein unkontrolliertes Rotieren und keine automatischen Kostenfreigaben.
- Groq, Gemini und OpenAI-kompatible Anbieterzugänge werden vom bereits autorisierten Bestand importiert oder nach einmaliger Einrichtung beim Anbieter lokal hinzugefügt. Universelle automatische Ausstellung für beliebige Anbieter ist nicht implementiert; dazu benötigt jeder Anbieter einen passenden offiziellen, autorisierten Ausstellungs- oder OAuth-Adapter. Der lokale Schlüssel kann keine fremde Anbieteridentität ersetzen.

### Termux: einmal einrichten

Node.js 22 oder neuer. Im Ordner `code/fox-leitstand`:

```bash
npm run keymaster -- init "Meine-Fox-Identitaet"
npm run keymaster -- providers
npm run keymaster -- import groq gemini cloudflare --approve
npm run keymaster -- list
```

Der Import nutzt nur bereits vorhandene `GROQ_API_KEY`, `GEMINI_API_KEY`, `CLOUDFLARE_API_TOKEN`, `FOX_MODEL_TOKEN` bzw. deren jeweilige `_FILE`-Referenzen. Fehlende Zugangsdaten werden als Einrichtungsbedarf angezeigt. Kein Secret gehört in Befehlsargumente, Git oder den Chat. Alternativ einen bereits genehmigten Groq-Schlüssel **verdeckt** eingeben:

```bash
npm run keymaster -- add groq GROQ_API_KEY --approve
```

Ab dann nur lokale Besitzerfreigabe zum Start einer FOX-Sitzung:

```bash
npm run keymaster -- chat
export FOX_LEARNING_PROFILE="$PWD/example-learning-profile.json"
npm run keymaster -- autonomous example-autonomy-manifest.json "$HOME/.fox-learning"
```

Die Lernanbieterkonfiguration bleibt die explizite Zustimmung zu Anbietern und Budgets. Für Dienste anderer Herkunft ist zuerst eine ausdrücklich passende sichere Bindung zu konfigurieren. Der normale Modellclient ohne Key Master bleibt kompatibel.

Optional kann der Owner den beim Einrichten zurückgegebenen öffentlichen Fingerabdruck separat sichern und bei späteren Sitzungen als `FOX_KEYMASTER_FINGERPRINT` und den selbst gewählten Namen als `FOX_KEYMASTER_OWNER` vorgeben. Diese Werte sind keine Geheimnisse. Der Tresorpfad ist standardmäßig `$HOME/.config/fox-architects`; alternativ `FOX_KEYMASTER_DIR`, außerhalb von Git und Android-Freigabespeichern.

### Autorisierte automatische Cloudflare-Ausstellung

Nur wenn beim Anbieter eine geeignete accountgebundene Token-Ausstellerberechtigung ausdrücklich erstellt und freigegeben wurde:

```bash
npm run keymaster -- add cloudflare CLOUDFLARE_ISSUER_TOKEN --approve
npm run keymaster -- issue-cloudflare "<freigegebene-account-id>" 24 --approve
```

Die erste Zeile fragt den Ausstellerschlüssel verdeckt ab. Die zweite fordert ein ausschließlich auf das ausgewählte Konto begrenztes Workers-AI-Read-Token mit 24 Stunden Laufzeit an und speichert es verschlüsselt. Die Account-ID ist keine PIN. Bei vorhandenen Runtime-Tokens erfolgt keine automatische Überschreibung; zuerst prüfen, beim Anbieter widerrufen und gezielt aus dem Tresor entfernen. Es werden keine Schlüssel ohne Anbieterberechtigung erzeugt.

### Reale private Signatur des FOX-Releases

Der Key Master verwendet denselben lokal erzeugten Eigentümer-Masterkey als Releasesignaturidentität, ohne dass Modellwerkzeuge private Signierfunktionen erhalten. Das Signaturformat ist ein binärer Ed25519-Nachweis (64 Bytes), mit einem separaten öffentlichen DER-Schlüssel. Der Signaturnachweis bindet die exakten Manifestbytes einschließlich SHA-256-Fingerabdrücken aller erfassten Release-Dateien und der separaten EULA.

```bash
npm run verify:architects
npm run architects:key -- sign
```

Die PIN wird verdeckt abgefragt. Eine bereits vorhandene Signatur wird nicht überschrieben. Veröffentlichung: ausschließlich die binäre Signatur und der öffentliche Schlüssel plus separat überprüfter Fingerabdruck. Private BIN-Dateien niemals veröffentlichen. Verifikation:

```bash
npm run architects:key -- verify "$HOME/.config/fox-architects/fox-public-key.der" "<vertrauenswuerdiger-oeffentlicher-sha256-fingerabdruck>" "$HOME/.config/fox-architects/fox-release-0.11.0.sig"
```

Die tatsächliche Owner-Signatur entsteht erst auf dessen Gerät. Testschlüssel dieser Abnahme sind zufällig generierte, kurzlebige Testartefakte und wurden entfernt. Kein echter privater Schlüssel wird aus dieser Arbeitsumgebung ausgeliefert. Softwareverschlüsselung schützt gespeicherte Dateien, nicht ein kompromittiertes oder bereits entsperrtes Endgerät; der Prozess hält zur Ausführung benötigte Secrets im Arbeitsspeicher. PIN vergessen oder Schlüssel verloren kann den Tresor unzugänglich machen; sichere getrennte Sicherung und Provider-Widerrufsmöglichkeiten vorsehen. Keine Wiederherstellbarkeit versprochen.

Die EULA `FOX-ARCHITECTS-EULA.md` ist ein separater Entwurf und ändert die bestehende AGPL-Lizenz nicht. Die Bedeutung der Angaben „109 ; 3,147 × Eula“ war nach der Korrektur nicht abschließend geklärt und wird nicht als Kryptographieparameter, Garantie oder gemessener Wert verwendet.

**Copyright (c) 2026 SÆPHRiX — AGPL-3.0-or-later**  
**Fox Architects — Projektzeichnung**

## xAI / Grok

`npm run keymaster -- add xai XAI_API_KEY --approve`; eigener gebundener Ursprung `https://api.x.ai`. Details und Live-Replay-Prüfung in [FOX-NERVOUS-SYSTEM.md](FOX-NERVOUS-SYSTEM.md). Groq und xAI sind unterschiedliche Anbieter.
