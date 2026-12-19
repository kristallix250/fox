# FOX 0.7: Groq, Modellprofile, tatsächliche Werkzeugaufrufe und Ausführungsgrenzen

## Groq auf Termux

Groq ist als primärer Provider implementiert. Der gewählte Standard `openai/gpt-oss-20b` ist ein dokumentierter Groq-Modellname; der Account-Modellzugriff wird erst auf dem Betreibergerät geprüft. FOX sendet den Groq-Schlüssel ausschließlich an `https://api.groq.com/openai/v1`. Die native Werkzeugsteuerung lässt Groq nur tatsächlich registrierte Fachwerkzeuge vorschlagen; FOX validiert jeden Aufruf, führt ihn im lokalen IPC-Prozess aus und übergibt den tatsächlichen Befund. Es gibt ein festes Tool-Budget; keine Groq-Built-in-Werkzeuge, keinen Zugriff auf die Shell und keine automatische Veröffentlichung.

Wenn der Schlüssel bereits in `GROQ_API_KEY` liegt:

```bash
bash scripts/connect-groq.sh probe
bash scripts/connect-groq.sh chat
```

Ohne gesetzte Variable fragt das Script den Schlüssel unsichtbar in einem interaktiven Terminal ab und speichert ihn nicht. Alternativ eine bereits vorhandene private Datei angeben:

```bash
export GROQ_API_KEY_FILE="$HOME/.config/fox/groq.key"
chmod 600 "$GROQ_API_KEY_FILE"
bash scripts/connect-groq.sh probe
```

Der Probe-Befehl liest die Account-Modellliste und erlaubt ausdrücklich **einen Live-Inferenzaufruf** an Groq. Mögliche Providerkosten und Kontingente gelten für den eigenen Account. Der Test verwendet nur eine nicht personenbezogene Beispielkarte; FOXs eigener Architektur-IPC-Plan und Gaming-Replay prüfen vier gültige Züge. Chat bleibt lokal unter 127.0.0.1:4173. Nachrichten, Werkzeugbeschreibungen und konkrete Ergebnisse gehen dabei an den freigegebenen Provider.

Weitere Anbieter werden nicht automatisch verwendet. `FOX_MODEL_PROVIDER=gemini` verwendet eine ausdrücklich bereitgestellte **Gemini Developer API**-Berechtigung, nicht einen Firebase/App-Check-Schlüssel. `FOX_MODEL_PROVIDER=cloudflare` verwendet den ausdrücklich gesetzten Cloudflare Account und Token. `openai-compatible` verwendet die bereits unterstützte explizite URL und das zugehörige Token. `FOX_MODEL_PROFILE` kann auf ein nicht geheimes Routingprofil verweisen, z. B. example-model-profile.json. Mehrere Provider erfordern ein ausdrücklich gesetztes `allow_cross_provider_fallback: true`, weil Daten sonst ungewollt an einen zweiten Anbieter übertragen würden. Fallback nur bei ausgewählten temporären HTTP-Fehlern/Timeouts, nicht bei ungültigen Credentials, Berechtigungsfehlern oder ungültiger JSON-Antwort.

Dokumentation: https://console.groq.com/docs/openai, https://console.groq.com/docs/tool-use/local-tool-calling, https://ai.google.dev/api/generate-content, https://developers.cloudflare.com/workers-ai/configuration/open-ai-compatibility/.

## Sichere begrenzte Berechnung

`src/wasm-sandbox.mjs`: bewusst enges WebAssembly-Gastformat, kein Import, keine WASI, keine Tabellen, keine Startsektion, höchstens eine nicht geteilte 1-MiB-Memory, numerische Argumente und Ergebnisse. Freigabe und SHA-256 erforderlich. Ausführung im separaten, Node-Permission-beschränkten Prozess; Timeout und Outputlimit. Keine beliebige JavaScript- oder Shell-Ausführung und **keine OS-Container-Garantie**. Das bisherige Docker-Backend bleibt separat.

## Echte kleine Modellgewicht-Updates für Gaming

`npm run learn:policy -- ./fox-policy-new` trainiert eine kleine numerische Navigationspolicy anhand von Expert-Routen aus ursprünglichen synthetischen Karten. Gewichte werden tatsächlich per Gradienten verändert. Unabhängige, nicht im Training enthaltene Kartensignaturen dienen zur Abschlussprüfung. Besteht das Profil den festgelegten Vergleich mit der untrainierten Policy, werden Gewichte samt Prüfhash gespeichert; sonst nicht. Das ist **keine** LLM-Gewichtsanpassung und keine allgemeine Perfektionsbehauptung.

## Remote MCP

Der vorhandene private Worker bekommt `/mcp` als authentifizierten stateless HTTP-JSON-Transport für die fünf reinen Spezialistenbereiche (MCP-Version 2025-11-25, kompatible ältere Revisionen). Native Clients müssen den Betreiber-Token, JSON-/SSE-Accept-Header und das Protokoll verwenden. Browser-Origens sind gesperrt. Pagination statt unbegrenzter Tool-Liste; keine Session-SSE, keine Public-Freigabe, keine gebuchten KI-Ressourcen. Der Betreiber-Token bleibt unberührt. Die lokale IPC-/stdio-Anbindung bleibt bestehen.

Spezifikation: https://modelcontextprotocol.io/specification/2025-11-25/basic/transports
