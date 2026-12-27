# 135: Ein Weg für „etwas ist passiert“

**What to build:** Jede Tatsache „etwas ist passiert“ läuft über den Ereigniskatalog. Hauptprozess, Renderer und Erweiterungen hören dort zu. Daneben gibt es nur noch Zustandskanäle für Ansichten, Ströme und Befehle, jeweils in einer Liste erfasst. Ein Lint-Test hält die Liste vollständig.

**Type:** task

**Blocked by:** 124, 127, 128, 131

**Status:** ready-for-agent

Plan: [Ereignisse je Erweiterung, Workflows und Git](../specs/ereignisse-workflows-git.md) (E6). Bestandsaufnahme vom 19. Dezember 2026 unter Comments.

## Entscheidungen

Der Nutzer hat am 19. Dezember 2026 entschieden: Für Ereignisse gilt dasselbe wie für Git, eine Schnittstelle und kein Wildwuchs. Die Umsetzung schlägt der Orchestrator vor:

- **Drei Arten von Kanälen.** Jeder `event()`-Eintrag in `src/shared/contract/**` steht in genau einer Klasse:
  - `state`: Zustand für eine Ansicht, mit Revision, etwa `workflow.snapshot`, `sessions.changed`, `explorer.listing`, `monitor.snapshot`.
  - `stream`: hohe Frequenz oder Teile einer Antwort, etwa `terminal.data`, `search.*`, `git-actions.output`.
  - `command`: Frage, Befehl oder Antwort mit `requestId`, etwa `app.quit-question` oder `explorer.*Chosen`.
  
  Reine Änderungssignale ohne Zustand gibt es danach nicht mehr. Die Klasse steht am Eintrag (`event(channel, schema, { kind })`) oder in einer Liste neben dem Vertrag. Der Lint-Test schlägt fehl, wenn ein Kanal keine Klasse hat.
- **Tatsachen werden Ereignisse.** Diese Signale werden zu Ereignissen des Katalogs oder entfallen:
  - `user-extensions.disabled` doppelt `extension.disabled` und entfällt.
  - `user-extensions.reloaded` wird `extension.reloaded`.
  - `workflow-runs.changed` deckt 128 ab.
  - `workflow.independent-review-changed` wird ein Ereignis des Reviews.
  - `native.mail-changed` und `mcp-endpoint.token-changed` werden Ereignis oder Zustand. Für einen Token kommt nie ein Wert in die Nutzlast.
  - `git.looked`, `browser.source-changed` und `browser.closed` bekommen eine Klasse oder werden ein Ereignis.
  
  Ein Zustandskanal darf bleiben, wenn die Ansicht den Zustand braucht. Er wird dann aus dem Ereignis abgeleitet, statt parallel gemeldet.
- **Der Hauptprozess hört im Katalog.** `EventSink` bekommt ein internes `on(name, handler, { where })` mit derselben Form wie `events.on` aus 124. Eigene Listener-Mengen, die eine Tatsache des Katalogs doppeln, entfallen:
  - `board.watch.onSnapshot` für Autopilot, `wire-reviews` und `workflow-runs`: Sie hören auf `ticket.*`.
  - `settings.onSet` für `disabledPlugins`: hört auf `extension.*`.
  - `worktrees.onViewsChanged`: hört auf `worktrees.*` aus 127.
  - `activity.onListed` und `native overview.onChanged`, sofern `session.*` reicht.
  
  Listener, die keine Tatsache des Katalogs sind, bleiben in einer erfassten Liste mit Grund: `claudeReady`, Sprache, Tray, Adapter-Emitter von Electron und node-pty, Zeitpläne.
- **Polling, das eine Tatsache sucht, hört stattdessen auf das Ereignis.** Den 5-Sekunden-Tick der Workflow-Auslöser ersetzt 129. Die Fragen des Autopiloten und das Inbox-Polling (`autopilot-questions.ts`, `agent-inbox/index.ts`) hören auf `inbox.*` aus 127, wo das reicht. Zeitpläne bleiben.
- **`terminal.exit`** ist das Ende des Stroms (Klasse `stream`), `terminal.ended` die Tatsache. Beide bleiben, und die Liste sagt warum.
- Der Renderer hört auf Ereignisse über `api.events.on`, wo eine Ansicht nur neu lesen muss.

## Abnahmekriterien

- [ ] Jeder `event()`-Kanal hat eine Klasse. Ein Lint-Test schlägt bei einem Kanal ohne Klasse fehl und bei einem Kanal der Klasse `state`, der keinen Zustand trägt.
  - Prüfung: critical · Lint-Test mit Proben · test
- [ ] Die genannten Signale sind Ereignisse oder entfallen. Kein Kanal meldet dieselbe Tatsache wie ein Ereignis, außer den Paaren in der Liste mit Grund.
  - Prüfung: critical · Lint-Test über Katalog und Liste, Review · test
- [ ] Autopilot, Review, Workflow-Läufe und Menü hören über den Sink auf `ticket.*`, `extension.*`, `worktrees.*` und `session.*`. Die doppelten Listener-Mengen sind entfernt. Das Verhalten bleibt gleich.
  - Prüfung: critical · bestehende Unit-Tests grün ohne gelockerte Zusicherung, neue Tests mit `recordingEvents` · test
- [ ] Polling, das eine Tatsache des Katalogs sucht, gibt es nicht mehr. Ein Lint-Test listet die erlaubten Timer (`poll`, `setInterval`) mit Grund.
  - Prüfung: standard · Lint-Test · test
- [ ] `docs/ereignisse.md` erklärt die drei Klassen und wann ein neuer Kanal ein Ereignis sein muss. `docs/howto/anfrage-oder-ereignis.md` führt dorthin. `docs/breaking-changes.md` nennt entfallene Kanäle.
  - Prüfung: standard · Review · manual

## Comments

2026-12-19 (Orchestrator), Bestandsaufnahme:
- Der Vertrag hat etwa 74 `event()`-Kanäle: etwa 38 Zustand, etwa 10 reine Signale und etwa 30 Befehle oder Ströme.
- Es gibt 11 Kernereignisse. Alle laufen über den Sink (7 Stellen, `ORIGINS`), Hüllen entstehen nur in `src/main/page/event-sink.ts`.
- Kein Modul im Hauptprozess und kein Store im Renderer hört heute auf den Katalog. Sie nutzen eigene `Set<listener>`-Mengen, zum Beispiel `board.watch.onSnapshot` (`src/main/workflow/watch.ts:44`), `settings.onSet`, `worktrees.onViewsChanged`, `activity.onListed` und `native-overview.onChanged`.
- Polling gibt es über `poll()` aus `src/shared/util/follow.ts`: Git-Branch, Checkout und Worktrees, Vorschau, Canvas, Inbox und den Tick der Workflow-Läufe.
- Mehrere Datei-Watcher laufen am Katalog-Watcher vorbei: Explorer, Workflow-Konfiguration, Studio, Canvas und Inbox. Der Katalog-Watcher (`environment-watch.ts`) überspringt `.git`, `.minimap` und `.claude`.

Das Zusammenlegen der Datei-Watcher macht [137](137-ein-dateiwaechter-je-umgebung.md).

Ist der Umfang für einen Schreiber zu groß, teilt der Orchestrator das Ticket in „Klassen und Signale“ und „Listener und Polling“.

2026-12-20 (Orchestrator): Gebaut in Welle 5 (ea7c97387, 98e766def, fb1f5afd4, 0d5859060, dazu Merges). Fertig sind die Teile 1, 2 und 5. Teil 3 ist nur für Menü und Extension Host erledigt, Teil 4 nur als Liste der Zeitgeber. Der Rest steht in [138](138-rest-ein-weg-fuer-meldungen.md). Abweichung: `workflow-runs.changed` bleibt als Zustand (`{ part, revision }`), weil die Ereignisse aus 128 Testläufe und Hintergrundprüfungen nicht abdecken. Commit 0d5859060 besteht die Typprüfung allein nicht.
