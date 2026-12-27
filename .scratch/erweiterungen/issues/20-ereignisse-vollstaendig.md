---
stage: verify
---
# 20: Ereignisse vollständig und auf Englisch

**What to build:** Die Lücken aus dem Bau von 14 schließen: `ticket.*` auch bei Änderungen anderer auf der Platte, `files.changed` für den ganzen Ordner einer offenen Umgebung, `session.*` ohne Zutun der Oberfläche und ein Ereignis für „Erweiterung an/aus“ (Q29). Die Sätze des Ereigniskatalogs sind englisch wie die Beschreibungen der MCP-Werkzeuge.

**Type:** task

**Blocked by:** 14, 15, 16, 17

**Status:** ready-for-agent

Nutzerentscheidung 2026-12-18 nach der Fragerunde zu PR #49 (A: Lücken schließen, B: eine Sprache), jetzt und auf diesem PR. Plan: [spec.md](../spec.md) Q29–Q37, [ADR 0027](../../../docs/adr/0027-ereignisse-als-typisierter-strom-mit-journal.md), Kommentar zum Bau in [14](14-ereigniskatalog-im-vertrag.md).

## Entscheidungen

- **Tickets aus dem Stand des Boards.** `ticket.*` entsteht nicht mehr in den Schreibern der App, sondern an einer Stelle aus den Ständen, die der Wächter des Boards liest (`board.watch.onSnapshot`, `src/main/workflow/ticket-events.ts`). Er beobachtet den Basisordner jeder offenen Umgebung, folgt also auch Agenten, Editoren und dem „Ersten Konzept“ aus `write-feature.ts`. Verglichen wird je Umgebung mit dem vorigen Stand; der erste Stand, ein neuer Basisordner und ein unlesbarer Stand melden nichts. Die Spalte rechnet für beide Stände die aktuelle Konfiguration (`columnOf`), damit eine geänderte Konfiguration nicht jedes Ticket „verschiebt“.
  - `ticket.created`: Ein Pfad steht neu im Stand.
  - `ticket.moved`: Derselbe Pfad steht in einer anderen Spalte (`from`, `to`).
  - `ticket.changed` (neu): Derselbe Pfad, dieselbe Spalte, anderer Inhalt (Hash). Status, Kriterien, Kommentare: Wer Einzelheiten braucht, liest das Ticket über die API. Begründung: Agenten haken Kriterien ab und schreiben Kommentare, ohne die Spalte zu wechseln; ohne das Ereignis müsste eine Erweiterung das Board abfragen.
  - Kein `ticket.removed`: Der Katalog bleibt klein; ein Umbenennen erscheint als neues Ticket.
- **Dateien der ganzen Umgebung.** `files.changed` kommt von einem Wächter je offener Umgebung (`src/main/environment/environment-watch.ts`), nicht mehr vom Explorer. Er beobachtet den Ordner der Umgebung bis zur Tiefe `ENVIRONMENT_DEPTH` (7; der Port `FileWatcher` erlaubt dafür Tiefen bis 7) und lässt `.git`, `node_modules`, `.claude` (Claude Code: Worktrees, Einstellungen) und `.minimap` (Ordner der App) samt Inhalt aus (neue Regel `skip` des Ports `FileWatcher`). Gebündelt wird wie beim Explorer: höchstens ein Ereignis je Ordner und Sammelzeit, höchstens `FOLDERS_PER_BATCH` Ordner; darüber oder nach `rescan` ein Ereignis mit `folder: ''` (heißt: alles neu lesen). `files.follow` der API liest dann auch neu.
- **Sessions ohne Zutun der Oberfläche.** Die Quelle bleibt die eine Abfrage im Hauptprozess (`src/main/sessions/activity.ts`); kein zweites Abfragen. Neu beginnt sie, sobald ein Fenster einer Umgebung aufgeht (`sessions.watchStatus`), nicht erst, wenn ein Fenster nach der Liste fragt. Sie ruht nur ohne offenes Fenster; dann ist keine Umgebung offen.
- **Erweiterung an/aus.** Zwei Ereignisse wie `environment.opened`/`closed`: `extension.enabled` und `extension.disabled` mit `extension` (ID), `kind` (`core`, `user`), `reason` (`switched-off` oder ein Grund aus `FAILURE_REASONS`) und `environment` (die Umgebung, aus deren Ordner `.minimap/extensions/` die Instanz stammt; fehlt für die Nutzerdaten und für den Schalter, der alle Instanzen trifft). Nicht die interne Kennung `<scope>` der Instanz: Sie gilt nur für einen Lauf und sagt außerhalb nichts. Quelle ist eine Stelle, `src/main/ipc/plugins/extension-switch-events.ts`: der Schalter `disabledPlugins` (Unterschied vorher/nachher) und die Aufsicht des Erweiterungs-Hosts, wenn sie nach Fehlschlägen abschaltet.
- **Eine Sprache.** `summary` jedes Ereignisses ist ein englischer Satz; er steht im Manifest, in `list_events` und im Katalog von `docs/ereignisse.md` (deutsche Doku darum herum). Die Ausnahmen für die deutschen Sätze in `tests/lint/feste-texte.test.ts` fallen weg.

## Abnahmekriterien

- [x] Ein Ticket, das ein anderer auf der Platte anlegt, in eine andere Spalte setzt oder ändert, meldet `ticket.created`, `ticket.moved` bzw. `ticket.changed`; das „Erste Konzept“ und die Schreiber der App auch, jedes genau einmal.
  - Prüfung: test · tests/unit/main/workflow/ticket-events.test.ts, tests/unit/main/app/event-sources.test.ts
  - Beleg: test · ticket-events.test.ts (10), event-sources.test.ts (3) grün; Schreiber der App melden nichts mehr selbst, einzige Stelle laut ereignisse-des-kerns · 9ef67682d, e03d469e4
- [x] `files.changed` kommt für Änderungen überall im Ordner einer offenen Umgebung, ohne `.git`, `node_modules`, `.claude` und `.minimap`, gebündelt und begrenzt; der Wächter endet mit dem letzten Fenster der Umgebung.
  - Prüfung: test · tests/unit/main/environment/environment-watch.test.ts, tests/file-watcher/conformance.ts (Regel `skip`)
  - Beleg: test · environment-watch.test.ts (6), rule-keeps.test.ts (Tabelle mit skip), chokidar-Konformität („skip-Regel“) grün · 4daeda887, d2ca89631
- [x] Die Abfrage des Status beginnt mit dem ersten Fenster einer Umgebung, ohne dass ein Fenster nach Sessions fragt, und meldet `session.*` von dort; es gibt weiter genau eine Abfrage.
  - Prüfung: test · tests/unit/main/sessions/sessions-events.test.ts
  - Beleg: test · sessions-events.test.ts (4: beginnt mit watchStatus, eine Abfrage, ruht ohne Fenster) grün · 10ffbcad9
- [x] `extension.enabled` und `extension.disabled` kommen beim Umschalten in der Liste und beim Abschalten durch die Aufsicht nach Fehlschlägen, mit ID, Art, Grund und Ordner.
  - Prüfung: test · tests/unit/main/ipc/plugins/extension-switch-events.test.ts
  - Beleg: test · extension-switch-events.test.ts (4) grün; verdrahtet in app/extension-host-parts.ts (notify der Aufsicht) · ef05195fa
- [x] Jeder Satz des Katalogs ist englisch (Lint-Test); `docs/ereignisse.md` zeigt dieselben Sätze; die Ausnahmen in `feste-texte` dafür sind weg.
  - Prüfung: test · tests/lint/ereignisse-des-kerns.test.ts, tests/unit/main/ipc/event-catalog-doc.test.ts, tests/lint/feste-texte.test.ts
  - Beleg: test · Projekt lint 460/460 grün (Regel der Sprache, feste-texte ohne die Ausnahmen), event-catalog-doc grün · 83fef87ea
- [x] Jedes Ereignis entsteht an genau einer Stelle (Tabelle `ORIGINS` und „Woher jedes Ereignis kommt“ stimmen); `docs/breaking-changes.md` nennt die Änderung, das Typenpaket ist neu geschrieben.
  - Prüfung: test · tests/lint/ereignisse-des-kerns.test.ts, tests/lint/typenpaket.test.ts
  - Beleg: test · ORIGINS mit 11 Ereignissen grün, typenpaket.test.ts grün nach Neuschreiben; Eintrag in docs/breaking-changes.md · 83fef87ea

## Comments

2026-12-18 (Schreiber): gebaut, 6 von 6 Kriterien abgehakt, in die Prüfspalte. Katalog vorher 8, nachher 11 Ereignisse (neu `ticket.changed`, `extension.enabled`, `extension.disabled`); alle Sätze englisch. Prüfungen lokal (Linux, seriell, NODE_ENV=test, 1 Worker): tsc node, e2e, scripts und vue-tsc sauber; oxlint sauber; ESLint auf den berührten Dateien sauber; format:check sauber; quality:static ohne Befund; quality:change --base origin/main ohne neuen Befund (98 geerbte); Vitest node (509 Dateien der berührten Bereiche) 6348 grün, node-io 158, lint 460; build:e2e grün; E2E (Fake) `--affected` = ganze erste Stufe (Fixture des Ports berührt) 176/176. Nicht gelaufen: `npm run check` mit Coverage, CI. Offen für die Abnahme: kein `ticket.removed` (bewusst); `ticket.*` hängen am Wächter des Boards, der mit dem Fenster der Umgebung läuft (`use-environment-followers`); fehlgeschlagene Kern-Erweiterungen beim Start (`switchMainPlugins`) melden kein `extension.disabled`, nur Schalter und Aufsicht des Hosts; `files.changed` reicht bis Tiefe 7.
