---
stage: verify
---

# 17: Codex als zweiter Provider (P1)

**What to build:** Ein zweiter Runtime-Adapter für Codex nach demselben Vertrag, mit eigener Anmeldung und sichtbaren Unterschieden.

**Type:** task

**Blocked by:** 09, 18

**Status:** ready-for-agent

Plan: [spec.md](../spec.md), Q6, D05, MI-16.

## Abnahmekriterien

- [x] Codex ist ein Provider hinter dem Port aus 18 mit der Fähigkeit *Turns*; Anmeldung über `codex login` bzw. den ChatGPT-Plan, nie API-Key; umgesetzt über den vorhandenen App Server statt `@tanstack/ai-codex` (Begründung unter Comments, Q34).
  - Beleg: test · `agent-turns.test.ts`: Thread, Entscheidung, Rechte, Abbruch, Fristen, Fehler; ein API-Schlüssel oder Bedrock gilt als abgemeldet, dann beginnt kein Thread · a5ad7c205
  - Beleg: test · `codex-recording.test.ts`: Programm, Argumente und Umgebung je Profil, ohne geerbten API-Schlüssel · a5ad7c205
- [x] Dieselben Routing- und Recovery-Vertragstests laufen mit Codex (MI-16).
  - Beleg: test · `provider-contract.test.ts`: dreizehn Abläufe je Anbieter über die echten Adapter, darunter Fortsetzen, verlorene Session, Bündel, beschäftigter Empfänger, Abbruch, Rückfrage, Kontosperre, Fehler vor dem Start und Neustart · 9d07884dc
  - Beleg: test · `delivery-crash.test.ts`: Prozess-Kill an 29 Grenzen je Anbieter, bei Codex dazu an drei rund um das Festhalten der Session (Profile in Version 1) · 9d07884dc
  - Beleg: test · `provider-profiles.test.ts`: jedes Profil in Version 1 und 2 je Anbieter, Entscheidung und fehlende Berechtigung · 81bf76d30
  - Beleg: test · `dispatch-bundles.test.ts`: Anspruch, Antwort und Neustart im gemeinsamen Protokoll (Version 2) je Anbieter · 9931df2c1
- [x] Anmeldung nur über Codex selbst; Unterschiede in Fähigkeiten und Fehlern sind im Profil und in den Zustelldetails sichtbar.
  - Beleg: test · `InboxCodex.test.ts`: „Liest auch außerhalb“ und „Sperren ohne Rückfrage“ bei „eigene Einstellungen“ im Profil und in den Zustelldetails, sonst kein Unterschied, dazu der Grund „Session belegt“ · 81bf76d30
- [x] Vor der Nutzerprobe gebaut; Claude Code bleibt die Vorgabe (ersetzt „Erst nach der Nutzerprobe“, Entscheidung vom 2026-12-24, Q6).
  - Beleg: test · `InboxCodex.test.ts`: Ein neues Profil ist mit Claude Code vorbelegt · 1cdfcd1ff

## Gleichstand der Anbieter in der Inbox

Aus dem Code, Stand 2026-12-25. „ja“ heißt: wie bei Claude Code.

| Profil und Fähigkeit | Claude Code | Codex | Gemini (`agy`) | Ollama |
|---|---|---|---|---|
| „nur lesen“: lesen, finden, suchen, Bilder | ja (Read, Glob, Grep) | ja, Minimaps Ordnerwerkzeuge | Werkzeuge von `agy --mode plan`, nicht gemessen ([60](60-gemini-mit-gleichen-rechten.md)) | ja, Minimaps Ordnerwerkzeuge; Bilder nur mit einem Modell, das sieht |
| PDF lesen | ja | „nur lesen“, „bearbeiten“: fehlt, `read_file` liest nur Text, im Profil „Ohne PDF“; „eigene Einstellungen“: nur mit Programmen der Shell, nicht gemessen | nicht gemessen | fehlt, im Profil „Ohne PDF“ |
| „nur lesen“, „bearbeiten“: nur im Ordner, auch hinter Verweisen | ja | ja | nicht gemessen | ja |
| „bearbeiten“: Dateien ändern, ohne Shell | ja (Edit, Write) | ja, Minimaps Ordnerwerkzeuge (`edit_file`, `write_file`) | `--mode accept-edits`, Grenze nicht gemessen | ja (`edit_file`, `write_file`) |
| „bearbeiten“: geschützte Dateien (Hooks, Einstellungen, Paketmanager, Shell, `.minimap/agents`, `chats`, `templates`, `core.hooksPath`) enden als Frage an den Menschen | ja, als Regeln je Aufruf | ja | nicht gemessen | ja |
| „nur lesen“: ein Schreibversuch wird abgelehnt, der Turn geht weiter | ja | ja | nicht gemessen | ja |
| Daten verlassen den Rechner | ja | ja | ja | nur bei einem Modell der Ollama-Cloud, im Profil und Chat „Cloud“ |
| „eigene Einstellungen“: Regeln des Nutzers | ja | ja (`rules/`) | `--mode auto`, nicht gemessen | gibt es nicht: keine Regeln, gegen die sich ein Befehl prüfen ließe ([61](61-ollama-als-anbieter-der-inbox.md)) |
| „eigene Einstellungen“: Lesen außerhalb sperren | nach den Regeln | nein, die Sandbox begrenzt das Lesen nicht | nicht gemessen | entfällt |
| Nicht erlaubt endet als Frage an den Menschen | ja | ja; bei „eigene Einstellungen“ meldet eine Sperre der Sandbox nur dem Modell einen Fehler | nein: laut Dokumentation nur ein Hinweis auf stderr, der Turn gilt als gelungen | ja |
| Werkzeuge der Inbox (Version 2) | ja | ja | fehlt: der Turn antwortet, aber ohne sie | ja |
| Session fortsetzen, verlorene neu aufbauen, Bündel, Abbruch, Fristen, Neustart | ja | ja | ja gegen eine nachgeahmte CLI; ob `agy` `--resume` annimmt, ist nicht gemessen | ja; ab halb vollem Kontextfenster beginnt die nächste Nachricht eine neue Session, im Profil „Lange Gespräche: Neubeginn“ |
| Sperre des Kontos hält Aufträge zurück | ja | ja | nein, Minimap kennt das Konto nicht | entfällt, kein Konto |
| Mit einem echten Modell geprüft | nicht Teil dieser Tickets | offen, braucht ein Konto | offen, `agy` fehlt | ja, mit `qwen3:4b` am 2026-12-25: Werkzeuge und Grenzen arbeiten, das Modell ist unzuverlässig ([61](61-ollama-als-anbieter-der-inbox.md)) |

Was bei Codex offen bleibt, und warum:

- „eigene Einstellungen“ liest auch außerhalb des Ordners, und eine Sperre der Sandbox kommt ohne Rückfrage: beides entscheidet Codex selbst. Schließen ließe es sich nur ohne Shell, also mit weniger Fähigkeiten.
- `apply_patch` lässt sich nicht abschalten. Bei „nur lesen“ und „bearbeiten“ lehnt Minimap es ab, und der Turn antwortet weiter. Bei „bearbeiten“ nennt vorher eine Nachricht an den Turn die richtigen Werkzeuge; ein Modell, das sie übergeht, ändert nichts.
- PDF: `read_file` müsste Seiten als Text oder Bild liefern. Die App hat keine PDF-Bibliothek als Abhängigkeit, darum bleibt es offen (geprüft 2026-12-24); das gilt auch für Ollama.

## Comments
- 2026-12-25 · Nach einem unabhängigen Review: „bearbeiten“ schreibt nicht mehr mit `apply_patch`, denn die Sandbox von Codex ließ `.claude/settings.json`, `.mcp.json` oder `.vscode/tasks.json` zu. Gemessen mit `codex` 0.175.0 unter Windows und örtlichem Ersatz für das Modell:
  - Unter einer nur lesenden Sandbox läuft ein Werkzeug des Servers „folder“, das schreibt, ohne Rückfrage, weil Minimap ihn mit `default_tools_approval_mode` freigibt; ohne den Eintrag fragt Codex, und der Aufruf scheitert.
  - Die Ablehnung einer Änderung nimmt keinen Text an; das Modell liest nur „patch rejected by user“. `turn/steer` vor der Ablehnung kommt als Nachricht in der nächsten Anfrage an, und der Turn läuft weiter.
  - Der gebaute Adapter mit dem Server aus dem Hauptbündel, „bearbeiten“: `src/neu.md`, `src/../oben.md` und eine Änderung gingen. `.claude/settings.json`, `.minimap/agents/x.md`, dieselbe Datei über eine Junction, `.githooks/…` als Hook-Ordner, `../raus.md` und eine Junction nach draußen wurden abgewiesen und endeten als `permission-required`; keine der Dateien entstand. `apply_patch` schrieb weder bei „bearbeiten“ noch bei „nur lesen“, und der Turn lief zu Ende.
  - Eine Session mit gewechseltem Profil hat nach dem Fortsetzen die Werkzeuge des neuen: von „bearbeiten“ nach „nur lesen“ ohne `write_file`, zurück wieder mit.
  - Lehnt Codex das Fortsetzen mit unbekanntem Wortlaut ab, baut Minimap die Session einmal neu auf. Meldet es trotz abgeschalteter Shell einen Befehl, endet der Turn mit `program-incompatible`.
- 2026-12-24 (Entscheidung, Nutzer): „ich möchte mit codex genauso in der inbox arbeiten können wie mit claude, generell darf es hier keine unterscheidung geben. jeder agent muss damit arbeiten können“. Umgesetzt für Codex; Gemini und Ollama folgen in [60](60-gemini-mit-gleichen-rechten.md) und [61](61-ollama-als-anbieter-der-inbox.md).
- 2026-12-24 · Umsetzung und Messung mit `codex` 0.175.0 unter Windows über den echten Adapter und das gebaute Hauptbündel, eigenes `CODEX_HOME`, örtlicher Ersatz für das Modell:
  - „nur lesen“ und „bearbeiten“ ohne Shell: lesen, finden und suchen gingen im Ordner (Name mit Umlaut), neu und fortgesetzt. `../` und eine Junction nach draußen wurden abgewiesen und endeten als `permission-required`. `apply_patch` schrieb nur bei „bearbeiten“ und nur im Ordner. „eigene Einstellungen“ führte einen Befehl aus. Danach lief kein Prozess weiter, und `config.toml` nannte nichts vertraut.
  - Der Thread öffnet immer nur lesend, Schreiben erlaubt erst der Turn: So trägt Codex den Ordner nie als vertraut ein. Pfade legt Codex nur mit klein geschriebenen A bis Z ab, Umlaute unverändert.
  - `environments.toml` im `CODEX_HOME` startet beim Öffnen eines Threads ihr Programm. Es gibt nur über die experimentelle Schnittstelle eine Wahl der Umgebung; darum beginnt kein Turn (`program-incompatible`). `.env` und `AGENTS.md` im `CODEX_HOME` gelten weiter.
  - Das Modell ruft Werkzeuge über einen Skriptlauf von Codex auf. Darin gibt es kein `require`, `import`, `process` und `fetch`; auch in den Temp-Ordner schrieb `apply_patch` nicht. Ein Arbeitsordner unter `.claude/worktrees/` ging. Ein abgebrochener Turn mit laufendem Befehl hinterließ keinen Prozess.
  - `features.unified_exec=false` ändert bei „eigene Einstellungen“ die Werkzeugliste nicht: `exec_command` und `write_stdin` bleiben. Der Schalter steht wie im Chat, eine Wirkung ist nicht belegt.
  - Unter Last brauchte der Server der Ordnerwerkzeuge einmal länger als 15 s, und der Turn endete als „fehlgeschlagen“. Er hat jetzt 60 s; startet er nicht, beginnt kein Turn.
  - Eine archivierte Session wird wie eine verlorene neu aufgebaut.
  - Heißt ein MCP-Server des Nutzers wie einer von Minimap, bekommt Minimaps den nächsten freien Namen (`minimap_folder_2`), damit eine fortgesetzte Session ihn wiederfindet.
  - Endet Codex nach dem Turn nicht, gilt auch eine Antwort als unklar.
- 2026-12-24 (Entscheidung, Nutzer): Codex wird jetzt gebaut, vor der Nutzerprobe; Q6 ist damit geändert. Claude bleibt die Vorgabe. Das Kriterium „Erst nach der Nutzerprobe“ entfällt.
- 2026-12-24 · Gemessen mit `codex` 0.175.0 unter Windows x64, eigenes leeres `CODEX_HOME`, örtlicher Ersatz für das Modell, kein echtes Konto:
  - **Freigaberegeln heben die Sandbox auf.** Eine `prefix_rule` mit `allow` in `<CODEX_HOME>/rules/` ließ `mkdir` auch in `read-only` schreiben, mit `on-request`, `never` und `untrusted`. Der App Server hat keinen Schalter dagegen (nur `codex exec --ignore-rules`). Dasselbe gilt für `.codex/rules/` im Projekt, sobald der Ordner als vertraut gilt.
  - **`thread/start` mit `workspace-write` trägt den Ordner als vertraut in `config.toml` ein.** Mit `-c projects={'<Ordner>'={trust_level="untrusted"}}` blieb die Datei unverändert, und Regeln, Einstellungen und MCP-Server des Projekts blieben aus. Der Ordner braucht die Schreibung, die Codex ablegt (Windows: klein), und jeder Elternordner einen eigenen Eintrag. `config/read` mit `includeLayers` nennt zu jeder ausgeschalteten Projektschicht `disabledReason`.
  - MCP-Server des Nutzers: `-c mcp_servers={}` entfernt sie nicht; `config.mcp_servers.<name>.enabled=false` in `thread/start` verhindert ihren Start.
  - Ohne `-c windows.sandbox` wird aus `workspace-write` still `readOnly`; die Antwort von `thread/start` zeigt es.
  - Ein abgelehnter Schreibversuch in der Sandbox fragt nicht nach. Eine Rückfrage kommt nur, wenn das Modell sie verlangt oder `apply_patch` die Grenze verletzt. Nach `decline` läuft der Turn normal zu Ende.
- 2026-12-24 · `@tanstack/ai-codex` bleibt draußen: Es startet `codex exec` und wäre neben dem App Server ein zweiter Weg zu Codex, umgeht den Aufrufkatalog (ADR 0045), braucht ein weiteres Sandbox-Paket (rund 2,7 MB) und schreibt Laufdateien in den Arbeitsordner ([Spike 03](../research/agent-inbox/spike-03.md)).
- 2026-12-24 · Weitere Messungen: Codex sperrt einen Thread selbst; ein zweiter Prozess bekommt „already has an active writer“ (Grund „Session belegt“). `turn/interrupt` beendet einen Turn in rund 0,3 s. Der Adapter gegen das echte Programm: ohne Anmeldung `signed-out`. Mit einer im Test ersetzten Antwort auf `account/read` öffnete `thread/start` mit „bearbeiten“ den Thread, auch mit dem Server der Inbox; Sandbox und Freigaben kamen wie verlangt zurück, `config.toml` blieb unverändert. `turn/start` ging nicht hinaus.
- 2026-12-24 · Gefunden beim Wiederanlauf mit Codex: Nach einem Absturz zwischen Weitergabe und Abschluss blieb der Auftrag unklar, weil im Journal noch die reservierte Session stand, in der Nachricht aber die von Codex vergebene. Die Session steht jetzt im Journal, sobald der Anbieter sie nennt. Geprüft mit Codex, auch mit Prozess-Kill rund um diese Zeile; für Gemini folgt der Test in [60](60-gemini-mit-gleichen-rechten.md).
- 2026-12-24 · Entscheidungen ohne Rückfrage, für das Review:
  - Überholt durch die Entscheidung des Nutzers unten: Freigaberegeln gelten nur noch bei „eigene Einstellungen“.
  - „eigene Einstellungen“ (`full`) heißt bei Codex Shell und Schreiben im Ordner ohne Netz, dazu was die Regeln des Nutzers erlauben; sonst fällt die Sandbox nie weg.
  - Hooks, Apps, Plugins, Websuche und eigene MCP-Server des Nutzers bleiben in Turns der Inbox aus.
  - Eine belegte Session endet als „fehlgeschlagen“ und wird nicht von selbst wiederholt.
  - Die Modelle im Profil kommen aus dem Angebot des Codex-Chats, nicht aus der Anmeldung der CLI, mit der die Turns laufen; ohne Antwort bleiben „Standard“ und das gespeicherte Modell. Was das Konto der CLI nicht kennt, lehnt erst der Turn ab.
  - Eine Anmeldung der CLI mit API-Schlüssel sieht in der Kontenliste angemeldet aus; der Turn endet mit „abgemeldet“.
  - Keine neue E2E-Journey: Neu ist nur ein Eintrag in der Anbieterwahl; Zustellung und Wiederanlauf prüfen die Tests darunter mit dem echten Adapter.
- 2026-12-24 · Offen, braucht ein echtes Konto: Antwort nach `outputSchema` mit einem echten Modell, Form von 401 und Limit, Modelle und Aufwand, die Werkzeuge der Inbox in Version 2 (Start mit `env_vars`, keine Rückfrage je Werkzeug), Sandbox unter macOS und Linux.
