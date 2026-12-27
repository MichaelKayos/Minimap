# Ollama-API: erste Befunde

Stand 19. Dezember 2026, Ollama **0.40.24** unter Linux x64 (Ubuntu, Installationsskript, systemd-Dienst `ollama`, `127.0.0.1:11434`). Rechner: 7,7 GB RAM, 8 Kerne, nur Intel Iris Xe, also reine CPU-Ausführung. Modelle: `qwen3:1.7b`, `llama3.2:1b`, `gemma3:1b`. Zu Ticket [01](../issues/01-research-ollama-api.md); offen sind macOS, Windows und Frage 6.

## 1. Verfügbarkeit ohne Modellanfrage

| Zustand | Erkennung |
| --- | --- |
| nicht installiert | keine Programmdatei `ollama` im `PATH` (hier `/usr/local/bin/ollama`) |
| installiert, Server läuft nicht | Verbindung zu `127.0.0.1:11434` abgelehnt (curl Exit 7, kein HTTP-Status) |
| bereit | `GET /api/version` → `{"version":"0.40.24"}` |

`/api/version` lädt kein Modell. `ollama --version` meldet `ollama version is 0.40.24`.

## 2. Modelle und Fähigkeiten

`GET /api/tags` liefert je Modell `name`, `model`, `modified_at`, `size`, `digest`, `details` (`family`, `parameter_size`, `quantization_level`, `context_length`, `format`, `runner`) und **`capabilities`**. `POST /api/show {"model": …}` liefert dieselben `capabilities` und in `model_info` `<familie>.context_length`.

| Modell | capabilities | Kontext laut Modell |
| --- | --- | --- |
| qwen3:1.7b | completion, tools, thinking | 40960 |
| llama3.2:1b | completion, tools | 131072 |
| gemma3:1b | completion | 32768 |

**Wichtig:** Geladen läuft das Modell mit dem Kontext des Servers, nicht dem des Modells. `GET /api/ps` zeigte für qwen3 `context_length: 4096`. Die Schleife muss `options.num_ctx` bewusst setzen oder mit 4096 rechnen.

## 3. Chat mit Werkzeugen (`POST /api/chat`)

- Stream ist NDJSON. Ein Werkzeugaufruf kommt **vollständig in einem Stück**, nicht in Teilen:
  `{"message":{"role":"assistant","content":"","tool_calls":[{"id":"call_ceioyzdk","function":{"index":0,"name":"read_file","arguments":{"path":"README.md"}}}]},"done":false}`
- `arguments` ist ein **Objekt**, kein JSON-Text. Es gibt eine `id` je Aufruf.
- Abschluss: `"done":true,"done_reason":"stop"` mit `total_duration`, `load_duration`, `prompt_eval_count`, `prompt_eval_cached_count`, `eval_count` (Token) und Dauern in ns.
- Rückgabe des Ergebnisses: Nachricht `{"role":"tool","tool_call_id":"call_1","tool_name":"read_file","content":"…"}`; qwen3 antwortete danach korrekt („The title … is "Minimap".“).
- Mit `"think":true` kommen Denkschritte als `message.thinking` in eigenen Stücken, getrennt von `content`. `"think":false` schaltet sie bei qwen3 ab.
- Beide Modelle mit Werkzeugen riefen das Werkzeug auf Anhieb richtig auf. Mehrere Aufrufe in einer Antwort und ungültige Argumente sind noch nicht geprüft.

Kaltstart: 2,9 bis 4,6 s Laden, dann etwa 30 Token/s auf dieser CPU.

## 4. Abbruch und Fehler

| Fall | Antwort | geschlossener Grund (Vorschlag) |
| --- | --- | --- |
| Werkzeuge an Modell ohne `tools` | HTTP 400 `{"error":"… does not support tools"}` | `model-without-tools` |
| `think` an Modell ohne `thinking` | HTTP 400 `{"error":"\"gemma3:1b\" does not support thinking"}` | `model-without-thinking` |
| unbekanntes Modell | HTTP 404 `{"error":"model 'nope:1b' not found"}` | `model-missing` |
| Server läuft nicht | Verbindung abgelehnt | `server-unreachable` |
| Speichermangel beim Laden | Verbindung bricht ab, kein HTTP-Status | `server-gone` |
| Verbindung mitten im Stream geschlossen | Server bricht ab (`cancel task` im Log), Modell bleibt geladen | Abbruch durch Minimap |

Fehlertexte sind frei formuliert. Der Adapter sollte nach HTTP-Status und Fähigkeiten aus `/api/show` entscheiden, nicht nach dem Text.

**Speichermangel:** Ollama schätzte „will leave 6296 MiB“ frei, obwohl andere Programme den Speicher belegten, lud ein zweites Modell neben das erste, und der Kernel beendete den Dienst (`oom-kill`). systemd startete ihn nach etwa 4 s neu. Folgen für Minimap: keinen Lauf still wiederholen, den Grund als Wort zeigen, nicht mehrere Modelle gleichzeitig vorschlagen; `keep_alive` bewusst wählen (`0` entlädt sofort, Vorgabe 5 Minuten).

## 5. Host und Sicherheit

Noch offen. Bekannt: Die API hat lokal keine Authentifizierung, der Dienst hört nur auf `127.0.0.1`; `OLLAMA_HOST` verschiebt das.

## macOS und Windows (aus Dokumentation und Quellcode, nicht auf echten Rechnern geprüft)

Quellen: <https://docs.ollama.com/faq>, <https://docs.ollama.com/macos>, <https://docs.ollama.com/windows>, Rohfassungen unter `https://raw.githubusercontent.com/ollama/ollama/main/docs/{faq,macos,windows}.mdx`. Die Quellcode-Ebene (`app/`, `cmd/`) wurde nicht eigens gelesen. Alles hier ist Dokumentationsstand, keine Messung.

### 1. Installationsorte

| | macOS (Apple silicon) | Windows x64 |
|---|---|---|
| App | `/Applications/Ollama.app` (bevorzugt; die App fragt beim ersten Start „Move to Applications?“) | `%LOCALAPPDATA%\Programs\Ollama` (ohne Administratorrechte; mit `OllamaSetup.exe /DIR=…` änderbar) |
| CLI-Binary | `Ollama.app/Contents/Resources/ollama` | `ollama.exe` im selben Ordner (Tray-App `ollama app.exe`; Dateiname aus Erinnerung, nicht in den Dokus) |
| CLI im PATH | Symlink `/usr/local/bin/ollama`, den die App beim Start anlegt, nach Rückfrage | Der Installer trägt den Ordner in den **Benutzer-PATH** ein |
| Daten, Logs | `~/.ollama` (Logs `~/.ollama/logs/app.log`, `server.log`) | `%HOMEPATH%\.ollama` (Modelle, Konfiguration); Logs und Updates in `%LOCALAPPDATA%\Ollama` (`app.log`, `server.log`, `upgrade.log`) |

PATH für eine per GUI gestartete Electron-App: Unter macOS erbt sie nicht den Shell-PATH, sondern nur den Launchd-Standard (`/usr/bin:/bin:/usr/sbin:/sbin`). `/usr/local/bin` fehlt dort womöglich, deshalb nicht auf `which ollama` verlassen, sondern feste Kandidaten prüfen (siehe 6). Unter Windows erbt die App den aktuellen Benutzer-PATH, der Ollama-Ordner steht darin (erst nach Neustart der Sitzung/des Prozesses wirksam, wenn Ollama nach dem Start der App installiert wurde).

### 2. Serverstart und Zustand „installiert, läuft nicht“

- **macOS:** Die Menüleisten-App startet den Server und trägt sich beim Installieren als Anmeldeobjekt ein (abschaltbar unter Einstellungen > Anmeldeobjekte > „Im Hintergrund erlauben“). Beendet der Nutzer die App (Menüleiste > Quit), läuft der Server nicht mehr; App und CLI sind da, Port 11434 verweigert die Verbindung.
- **Windows:** Die Tray-App startet den Server und ist als Autostart-Eintrag registriert (Task-Manager > Autostart > „ollama“ deaktivierbar). Nach „Quit“ im Tray ist die Lage wie oben. Neustart über das Startmenü.
- Eine Ollama-eigene Statusabfrage gibt es nicht; Docs nennen nur `ollama ps` (geladene Modelle) und die API unter `http://localhost:11434`. Ein Start ohne Tray-App ist über `ollama serve` möglich (Windows-Zip ebenfalls). Ob die Minimap-App den Server selbst starten soll, ist eine Produktfrage und hier nicht beantwortet (Hinweis: ADR 0028, zurückhaltend).

### 3. Host und Port

- Standard: `127.0.0.1:11434`, Änderung über `OLLAMA_HOST`.
- **macOS:** `launchctl setenv OLLAMA_HOST "0.0.0.0:11434"` je Variable, danach die Ollama-App neu starten. Die Umgebungsvariable ist also im Minimap-Prozess meist **nicht** sichtbar (Launchd-Umgebung, nicht Shell); Minimap kann `launchctl getenv OLLAMA_HOST` lesen (nicht dokumentiert, aus Erinnerung).
- **Windows:** Benutzer-Umgebungsvariable (Einstellungen > „Umgebungsvariablen für dieses Konto bearbeiten“), Ollama vorher über das Tray beenden und neu starten. Ollama erbt Benutzer- und Systemvariablen; Minimap sieht sie in `process.env`, sofern sie vor dem Start der App gesetzt waren.
- Folgerung: Standardadresse annehmen, `OLLAMA_HOST` aus `process.env` berücksichtigen (Wert ohne Schema, z. B. `host:port`, `:port` oder `0.0.0.0` → für den Client `127.0.0.1` nehmen), und eine abweichende Adresse in den Einstellungen erlauben.
- CORS: Anfragen von `127.0.0.1` und `0.0.0.0` sind standardmäßig erlaubt; für andere Ursprünge `OLLAMA_ORIGINS`. Der Main-Prozess (Node) sendet keinen Origin, betrifft ihn also nicht.

### 4. Modellordner

Standard `~/.ollama/models` (macOS) bzw. `C:\Users\%username%\.ollama\models` (Windows). Überschreibbar mit `OLLAMA_MODELS`. Minimap muss den Ordner nicht lesen; Modelle kommen aus `GET /api/tags`.

### 5. Unterschiede der HTTP-API

In den Dokus steht kein plattformabhängiger Unterschied für `/api/version`, `/api/tags`, `/api/show` (Fähigkeiten, `capabilities`), `/api/chat` (Streaming, Werkzeuge) oder Abbruch. Die API gilt als gleich wie unter Linux (siehe Abschnitte 1 bis 4 oben); der Abbruch durch Schließen der Verbindung hängt am Go-Server (Kontext der Anfrage), nicht am Betriebssystem. Unterschiede betreffen eher Hardware (Metal auf Apple silicon, CUDA/ROCm/Vulkan unter Windows): Ladezeit des ersten Tokens, Speicher, welche Modelle laufen. `/api/version` und `/api/tags` laden kein Modell, auf allen Systemen.

### 6. Erkennung in drei Zuständen

Ablauf auf beiden Systemen: erst HTTP, dann Dateisystem.

1. `GET http://127.0.0.1:11434/api/version` (kurzes Zeitlimit, z. B. 1 bis 2 s; Host aus `OLLAMA_HOST`, falls gesetzt). Antwort `{"version": …}` → **bereit** (dann `/api/tags` für Modelle).
2. Verbindung verweigert oder Zeitüberschreitung → Installation suchen:
   - **macOS:** existiert eine der Dateien `/Applications/Ollama.app`, `~/Applications/Ollama.app`, `/usr/local/bin/ollama`, `/opt/homebrew/bin/ollama` (Homebrew-Variante, aus Erinnerung)? Ja → **installiert, läuft nicht**.
   - **Windows:** existiert `%LOCALAPPDATA%\Programs\Ollama\ollama.exe` oder ein `ollama.exe` im PATH (`where`-Suche in `process.env.PATH`)? Ja → **installiert, läuft nicht**.
3. Nichts gefunden → **nicht installiert**.

Hinweise: Der Hinweistext im Zustand 2 sollte den Nutzer bitten, Ollama zu starten (macOS: Programm „Ollama“ öffnen; Windows: Startmenü); Minimap startet nichts selbst. Antwortet ein anderer Dienst auf Port 11434, schlägt die Prüfung des Felds `version` fehl → als „nicht bereit“ behandeln. Nicht in der Hand von Minimap: Standardinstallation weicht ab, wenn Nutzer eigene Pfade wählen; dann hilft nur die HTTP-Probe.

### Unsicherheiten

- Dateiname `ollama app.exe` und Homebrew-Pfade stammen aus dem Gedächtnis, nicht aus den Dokus.
- `launchctl getenv` und das Auswerten von `OLLAMA_HOST` ohne Schema sind nicht dokumentiert.
- Ob der Server unter macOS nach „Quit“ wirklich vollständig endet, steht nicht in den Dokus (Quellcode nicht gelesen).
- Plattformunterschiede der API: Fehlanzeige in den Dokus ist kein Beweis; auf echten Rechnern zu prüfen.

## Rohdaten

Die Ausgaben liegen außerhalb des Repositorys im Scratchpad der Sitzung. Für `fixtures/ollama/` eignen sich bereinigt: `chat-tool.ndjson`, `roundtrip.json`, `think.ndjson`, `abort.ndjson`, `show-*.json`, `tags.json` und die drei Fehlerantworten.

## Noch zu prüfen

- macOS und Windows: Pfad, Dienst, Erkennung.
- Mehrere Werkzeugaufrufe in einer Antwort, ungültige Argumente, Kontextüberlauf bei 4096.
- `OLLAMA_HOST` und entfernte Hosts (Frage 5); Referenzschleifen (Frage 6).
