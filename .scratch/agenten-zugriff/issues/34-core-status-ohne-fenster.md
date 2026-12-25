# 34: Operation `core.status`; `view.*` ohne Fenster

**What to build:** Der Katalog bekommt `core.status`, die erste Operation, die ohne Fenster eine Antwort mit `ok: true` gibt, und die `view.*`-Operationen antworten ohne Fenster mit einem geschlossenen Grund statt mit einem Fehler.

**Type:** task

**Blocked by:** 24, 32

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 2 · Entscheidungen 11, 19, 185

**Anforderungen:** A1, A3, A5

Baut auf PR #351 auf (E12). Rezept: `docs/howto/neue-operation-der-agenten-api.md`. Den Weg zu einem Token ohne Fenster bringt 35; hier erteilt der Test den Zugriff im Register. Zu E19: `no-window` ist ein eigener Grund von `view.show` und `view.capture` (`VIEW_REASONS`, nicht exportiert). `view.windows` hat keine eigenen Gründe und antwortet ohne Fenster mit einer leeren Liste; das bleibt so (E185). Einen Grund `unreachable` gibt es nicht: Ohne Stufe antwortet das Tor mit dem Grund des Registers. `core.status` ist eine Operation des Kerns (Zeile in `KERNEL_OPERATIONS`, Handler in `agentApiHandlers`, Nebennummer von `AGENT_API_VERSION`); diese Dateien teilen 39 und workflow-board/67, die danach laufen.

## Abnahmekriterien

- [ ] `core.status` steht im Katalog als Operation des Kerns mit Stufe `see` und Wirkung „lesen“. Ihr Ausgabeschema nennt Version der App, Version der API, ob ein Fenster offen ist, und die Stufe des Aufrufers. `tools/list` des Servers `minimap` und `minimap core status --help` zeigen sie, abgeleitet aus dem Katalog. Sobald 40 das Merkmal „MCP-Werkzeug“ bringt, trägt `core.status` es.
  - Prüfung: standard · Unit-Test des Katalogs, des MCP-Gesichts und des CLI-Gesichts · manual
- [ ] Gegen einen Kern ohne Fenster antwortet `minimap core status --json` einem Aufrufer mit Client-Token und erteiltem Zugriff `see` mit `{ apiVersion, ok: true, result }` und „kein Fenster“; nach dem Öffnen eines Fensters nennt dieselbe Abfrage das Fenster.
  - Prüfung: standard · Test über die Tür gegen den Kern ohne Fenster, Zugriff im Register des Tests erteilt · manual
- [ ] Dieselbe Operation gibt über stdio-MCP, HTTP-MCP und die CLI dieselbe Antwort aus demselben Handler hinter demselben Tor.
  - Prüfung: standard · Test über alle drei Wege mit einem Aufrufer · manual
- [ ] Ohne Token antwortet `core.status` mit `no-caller`, mit Token ohne Zugriff mit dem Grund des Registers; der Handler läuft in beiden Fällen nicht.
  - Prüfung: review · Test: Handler nicht aufgerufen, Gründe wie bei `view.*` · manual
- [ ] `view.show` und `view.capture` antworten gegen einen Kern ohne Fenster einem Aufrufer mit der Stufe mit dem bestehenden Grund `no-window`; `view.windows` antwortet ihm mit einer leeren Liste (E185). Ein Aufrufer ohne die Stufe bekommt wie heute den Grund des Registers, nie `operation-failed` und nie einen Wurf. Wer die Stufe nicht hat, erfährt so nicht, ob es ein Fenster gibt.
  - Prüfung: review · Test je Operation gegen den Kern ohne Fenster, mit und ohne Stufe · manual
- [ ] `docs/howto/neue-operation-der-agenten-api.md` oder die Übersicht der Operationen nennt `core.status` und was `view.show`, `view.capture` und `view.windows` ohne Fenster antworten.
  - Prüfung: standard · Inhalt mit dem Katalog verglichen · manual

## Comments

- 2026-12-24 (Zielarchitektur): Nach dem Abgleich mit Pull Request #351 (Stand `55827835a`) berichtigt: Es gibt keinen Grund `unreachable`. `view.windows` bleibt ohne Fenster bei der leeren Liste (E185).
- 2026-12-25 (Entscheidung des Nutzers): E261: Ein Fenster, das nur noch im Tray liegt, zählt nicht als offen; `core.status` nennt dann „kein Fenster“.
