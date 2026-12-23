# 138: Rest von 135, Signale der Arbeitskontexte, Polling und Abonnenten

**What to build:** Was 135 offen gelassen hat, kommt auf den einen Weg. Die Änderungssignale der Arbeitskontexte aus `main` werden Ereignisse oder tragen ihren Zustand. Polling, das nach einer Tatsache des Katalogs sucht, hört auf das Ereignis. Für jede verbliebene Listener-Menge ist entschieden, ob sie eine Tatsache meldet (dann über den Katalog) oder einen Zustand liefert (dann bleibt sie, mit Grund).

**Type:** task

**Blocked by:** 134, 135

**Status:** claimed

Plan: [Ereignisse je Erweiterung, Workflows und Git](../specs/ereignisse-workflows-git.md) (E6). Nutzerkriterium vom 19. Dezember 2026: kein Wildwuchs.

## Entscheidungen

Diese Vorschläge hat der Orchestrator nach dem Bericht zu 135 gemacht:

- **Arbeitskontexte:** `work-contexts.*` außer `changed`, `work-context-continuations`, `work-context-events`, `work-context-mcp`, `work-context-sources.changed` und `work-context-deletion.deleted` sind heute reine Signale der Klasse `command`. Wo der Kanal eine Tatsache meldet, wird er ein Ereignis des Kerns. Sonst trägt er seinen Zustand und wird `state`. Danach gibt es kein reines Signal mehr unter `command`.
- **Polling:** Diese Polls hören auf `session.status-changed`, `session.run-finished` und `inbox.*`, soweit die Ereignisse ihre Bedingungen abdecken:
  - `agent-inbox/autopilot-questions.ts` (alle 1,5 Sekunden)
  - `studio/handoff-queue.ts`
  - `studio/handoff-results.ts`
  - `studio/token-blocks.ts`
  
  Wo ein Zusatzzustand fehlt, etwa Aufträge oder das Terminal, bekommt das Ereignis dieses Feld. Polling, das bleibt, steht mit Grund in der Liste von `tests/lint/zeitgeber.test.ts`.
- **Abonnenten:** `board.watch.onSnapshot`, `worktrees.onViewsChanged`, `sessions.onListed`, `native.onChanged` und `sessions.overview.onChanged` liefern ganze Zustände für Autopilot, Review, Workflow-Läufe und die Mail-Warteschlange. Sie bleiben als Zustandsquellen, gehen aber über eine gemeinsame Form (`state` im Hauptprozess) statt über eigene `Set<listener>`. Ein Lint-Test lässt neue Listener-Mengen nur in der Liste mit Grund zu.

## Abnahmekriterien

- [x] Unter `command` gibt es keinen Kanal mehr, der nur „lies neu“ sagt. Der Lint-Test `kanalklassen` prüft das mit einer Probe.
  - Prüfung: critical · Lint-Test · test
- [ ] Die vier genannten Polls sind ersetzt, oder sie stehen mit einem Grund in der Liste der Zeitgeber, den das Review annimmt. Das Verhalten bleibt gleich.
  - Prüfung: critical · bestehende Tests grün ohne gelockerte Zusicherung · test
- [x] Neue Listener-Mengen im Hauptprozess lässt ein Lint-Test nur aus der Liste mit Grund zu.
  - Prüfung: standard · Lint-Test mit Probe · test
- [x] `docs/ereignisse.md` ist aktuell, der offene Punkt zu den Arbeitskontexten ist erledigt.
  - Prüfung: standard · Review · manual

## Comments

2026-12-21 (Schreiber): Gebaut.
- Arbeitskontexte: Die 13 Kanäle (`work-contexts.lifecycle-changed`, `.relinked`, `.structure-changed`, `.milestones-changed`, `.access-changed`, `.assignments-changed`, `.sessions-changed`, `.suggestions-changed`, `work-context-continuations.changed`, `work-context-events.changed`, `work-context-mcp.changed`, `work-context-sources.changed`, `work-context-deletion.deleted`) sind `state` und tragen `at`, wann der Kern die Transaktion bestätigt hat (`confirmedAt` im Vertrag), neben `id` oder `session`. Kein Ereignis des Katalogs: Sie gehen nur an die Fenster der Umgebung; Kennungen der Arbeitsstände sollen Erweiterungen und Workflows nicht sehen. Wie `workflow-runs.changed` (135) ist der Stand ein Stempel, nicht der ganze Inhalt; die Stores lesen weiter selbst nach.
- `kanalklassen`: Neue Regel `signal-unter-command`: Ein Befehl, dessen Name eine Tatsache nennt (`-ed`, `exit`) oder der nichts trägt, steht mit Grund in `COMMANDS` (10 Einträge, etwa `browser.source-changed` als Befehl an das eine Fenster des Tabs); Proben für beide Fälle, überholte Einträge fallen auf.
- Polling: Die vier Polls bleiben, mit geschärftem Grund in `tests/lint/zeitgeber.test.ts` („architecture/138 geprüft“): Ihre Bedingungen (frei laut Anbieter, Lauf in einer Datei; Ort, Terminal, Aufträge, andere Anbieter) deckt kein Ereignis, und Ort oder Terminal gehören nach Q31 nicht in die Nutzlast. Darum ist Kriterium 2 offen, bis das Review den Grund annimmt.
- Zustandsquellen: `createStateSource` (`src/main/page/state-source.ts`) ist die gemeinsame Form; `board.watch.onSnapshot`, `worktrees.onViewsChanged`, `sessions.onListed` und die Übersicht der nativen Sessions (`native.onChanged`, `sessions.overview.onChanged`) laufen darüber. `tests/lint/zustandsquellen.test.ts` lässt jede andere Menge von Zuhörern im Hauptprozess (ohne Adapter) nur mit Grund zu (20 Dateien), mit Probe.
- Geprüft lokal: Lint-Tests `kanalklassen`, `zustandsquellen`, `zeitgeber`, `kein-zustand-auf-modulebene`; Unit-Tests der Routen und Stores der Arbeitskontexte (main und renderer-node, 48 Dateien), Board, Sessions, Worktrees, Autopilot, Reviews (132 Dateien); `tsc -p tsconfig.node.json`; `quality:static`, `quality:change` ohne neuen Befund in den geänderten Stellen.
- Offen für die CI: vue-tsc (die Tests der Stores senden jetzt `at: 1`), die übrigen Projekte und E2E.

- 2026-12-21: CI grün auf 0f62d2380 (https://github.com/MichaelKayos/Minimap/actions/runs/50781060060). Offen bleibt Kriterium 2: Die vier Polls stehen mit Grund in `zeitgeber.test.ts`; ob das Review die Gründe annimmt, entscheidet die Prüfung. Darum bleibt das Ticket in seiner Spalte.
