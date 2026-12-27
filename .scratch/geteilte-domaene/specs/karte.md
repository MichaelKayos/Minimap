# Karte: Geteilte Domänenlogik

Stand: `6b987b634` (origin/main, 2026-12-18). Die Teile zu PR #49 und die Verweise unter „Schulden und Reibung“ sind auf den gemergten Stand `94b02eb4a` nachgeführt; „Aufbau“ und Kennzahlen bleiben beim Stand `6b987b634`.

## Verantwortung

**Tut:**

- Entscheidet: Was mit einem Ticket geht, in welcher Spalte es steht, was ein Schreiben am Board ergibt, welches Ticket der Autopilot startet, welchen Schritt ein Worktree hat, was die Einrichtung anlegt. Als reine Funktionen: Fakten hinein, Entscheidung heraus (ADR 0015, `docs/architecture.md` „Was wohin gehört“).
- Beschreibt die Modelle der Fachbereiche (`Ticket`, `Feature`, `WorkflowConfig`, Canvas-Dokument, Inbox-Nachricht, Studio-Notiz, Workflow-Definition) und liest Gespeichertes und Fremdes mit Valibot-Schemas.
- Hält den Sprachkatalog `de`/`en` für Hauptprozess und Oberfläche (ADR 0005).
- Hält die Register, aus denen Hauptprozess und Oberfläche bauen: Befehle und Kürzel (`commands.ts`), Einstellungen (`settings.ts`), Bereiche des Ribbons (`ribbon-areas.ts`).
- Liefert die Grundformen, die alle Schichten teilen: Marken für Pfade und IDs (`brands.ts`), Ergebnisse statt Ausnahmen (`failure.ts`, `file-problem.ts`), Textform und Hash (`text-shape.ts`), Folgen und Nachsehen (`util/follow.ts`).

**Tut nicht:**

- Kein Dateisystem, kein Prozess, kein Electron, kein DOM, kein Node-Modul (ESLint `node`, Node-Globals). Lesen, Schreiben und Starten macht der Hauptprozess über Ports.
- Keine Kanäle und kein Transport: Das ist der Vertrag (`src/shared/contract/`, Baustein `vertrag-und-ipc`).
- Nichts, was nur die Oberfläche anzeigt (Text aus `m()`, Taste, Knopf): Das bleibt in den reinen Modulen der Oberfläche.
- Kein Zustand: Uhr und Zeitgeber kommen als Parameter, Ausnahme `util/follow.ts` und `util/collect.ts` (siehe Schulden).

## Aufbau

| Pfad | Dateien / Zeilen | Was |
| --- | --- | --- |
| `src/shared/workflow/` | 41 / 5.900 | Das Workflow-Board: Modell (`model.ts`), Lesen und Ändern der Markdown-Dateien (`markdown.ts`, `ticket-body.ts`, `apply-change.ts`, `write-plan.ts`, `new-markdown.ts`), Spalten und Blocker (`board.ts`), Konfiguration (`config.ts`, `repo-config.ts`), Epics und Backlog, Session-Vorlagen (`templates.ts`, `builtin-templates.ts`, `prompt.ts`), Tickets in Worktrees (`worktree-tickets.ts`) und Prüfen und Abnehmen (zehn `review-*.ts`, `evidence*.ts`, `quick-accept.ts`, `recheck.ts`, `check-plan.ts`). |
| `src/shared/workflows/` | 26 / 2.665 | Die BPMN-Abläufe („Workflows“ im Ribbon): Modell und Prüfung der Definition (`model.ts`, `validation.ts`), Lesen und Schreiben von BPMN (`bpmn/`), die Engine (`engine/`: Zustand, Ereignisse, Weiterleitung, Zeitplan), Journal, Bindungen, Git-Schritte. |
| `src/shared/git/` | 47 / 4.246 | Was die App aus Git ableitet: Worktrees und ihr Schritt (15 Dateien `worktree-*.ts`, `worktrees.ts`), Git-Leiste (`git-bar.ts`, `history.ts`, `working-changes.ts`, `branches.ts`, `stashes.ts`, `remotes.ts`), Aktionen und ihre Ergebnisse, Diffs zum Prüfen (`review-diff.ts`, `file-review.ts`, `ticket-changes.ts`), Namen von Refs. |
| `src/shared/autopilot/` | 8 / 1.725 | Die Entscheidungen des Autopiloten: Konfiguration und Auslöserspalte, Warteschlange, Start ohne Klick, Wächter, belegte Plätze, Verlauf der Läufe. |
| `src/shared/studio/` | 20 / 2.296 | Design Studio: Modell, Notizen und Übergaben samt Schemas, Wiederfinden von Markierungen (`reanchor.ts`), Prototyp-Dateien, Prüftab, MCP-Nachrichten. |
| `src/shared/agent-inbox/` | 18 / 1.270 | Agent Inbox: Modell und Schemas (Nachrichten, Profile, Zustellung, Ketten, Jobs), offene Fragen (`questions.ts`), gemerkte Ansicht (`view-memory.ts`), Migration. |
| `src/shared/canvas/` | 6 / 710 | JSON Canvas: Modell, Lesen mit Erhalt der Form (`parse.ts`, `serialize.ts`), Zusammenführen, Bearbeiten, Geometrie. |
| `src/shared/setup/` | 4 / 562 (+22 Vorlagen unter `content/`) | „Projekt einrichten“: Plan, Entscheidungen, Vorlagen je Sprache. |
| `src/shared/i18n/` | 236 / 16.589 | Katalog `de/` (117 Dateien) und `en/` (117), `index.ts` (Sprachen, `messagesFor`, `resolveLanguage`), `current.ts` (Sprache des Prozesses für Code ohne Vue). |
| `src/shared/util/` | 9 / 397 | Ohne Fachbezug: `follow`/`poll`, `collect`, `lenient` (`orUndefined`), `as-object` (`isRecord`), `compare`, `same-list`, `spawn-failure`, `timing`, `credentials`. |
| `src/shared/system-monitor/`, `rename/`, `environment/`, `explorer/` | 5 / 388 | Je ein bis zwei Module: Schnappschuss des Systemmonitors, Eingabe auf dem Bildschirm beim Umbenennen, Speicher mit Obergrenze, Öffnen von Einträgen und Speicherprobleme im Explorer. |
| lose Dateien in `src/shared/` | 42 / 4.445 | Marken, Ergebnisse, Textform (6 Dateien, 635 Zeilen); Befehls-Register und Kürzel (13 Dateien, 1.707 Zeilen); Browser und Studio-Gäste (4, 749); Einstellungen, Ribbon, Explorer, Umgebung, Markdown-Verlauf und -Entwürfe, Vorschau-Rahmen, Prüfnotizen zu Dokumenten, Suche, externe Bilder und Adressen. |

```mermaid
flowchart TD
  subgraph Verbraucher
    main["src/main (Funktionen, ipc)"]
    renderer["src/renderer (Stores, reine Module)"]
    contract["src/shared/contract"]
  end
  subgraph Domäne["src/shared (ohne contract)"]
    autopilot --> workflow
    autopilot --> git
    workflows --> workflow
    workflow <--> git
    workflow <--> inbox["agent-inbox"]
    studio
    canvas
    setup --> workflow
    register["commands, settings, ribbon-areas"]
    i18n
    basis["brands, failure, file-problem, text-shape, util"]
  end
  main --> Domäne
  renderer --> Domäne
  contract --> Domäne
  workflow -. "Schemas und Typen" .-> contract
  inbox -. "schemaOf" .-> contract
  autopilot -. "MAX_NAME" .-> contract
  workflow --> basis
  git --> basis
  studio --> basis
  canvas --> basis
  setup --> i18n
```

Gestrichelt: Die Domäne importiert aus dem Vertrag, obwohl der Vertrag auf ihr aufbaut (Befund S3). `<-->`: Ordner, die sich gegenseitig importieren (Befund S5).

## Schnittstellen

**Bietet an** (Auswahl der meistgenutzten Einstiege):

- Board: `readTicket`, `featureInfo` (`src/shared/workflow/markdown.ts`), `columnOf`, `openBlockers` (`src/shared/workflow/board.ts`), `factsNeeded`, `applyTicketChange` (`src/shared/workflow/apply-change.ts`), `parseRepoConfig` (`src/shared/workflow/repo-config.ts`), `normalizeConfig` (`src/shared/workflow/config.ts`).
- Autopilot: `autopilotQueue`, `ticketClaim` (`src/shared/autopilot/queue.ts`), Wächter-Entscheidungen (`src/shared/autopilot/watch.ts`), `runsView` (`src/shared/autopilot/runs.ts`).
- Git: Schritt je Worktree (`src/shared/git/worktree-step.ts`), Vorbereitung (`src/shared/git/worktree-setup.ts`), Namen (`src/shared/git/ref-name.ts`).
- Sprache: `messagesFor`, `resolveLanguage` (`src/shared/i18n/index.ts`), `messages()`, `useLanguage` (`src/shared/i18n/current.ts`).
- Register: `SETTINGS` (`src/shared/settings.ts`), Befehle mit `matchesKeys`, `execute` (`src/shared/commands.ts`), `buildKeyOverview` (`src/shared/key-overview.ts`).
- Grundformen: `EntryPath`, `AbsolutePath`, `SessionId`, `childEntry` (`src/shared/brands.ts`), `Failure`, `FailureKind` (`src/shared/failure.ts`), `Refused`, `FileReason`, `fileProblemText` (`src/shared/file-problem.ts`), `stripBom`, `setupHash` (`src/shared/text-shape.ts`), `containsPath` (`src/shared/path-containment.ts`), `follow`, `poll` (`src/shared/util/follow.ts`), `isRecord` (`src/shared/util/as-object.ts`), `orUndefined` (`src/shared/util/lenient.ts`).

**Hängt ab von:** `valibot`, `src/shared/contract/` (46 Importe in 30 Dateien außerhalb von `contract/`, davon 8 Dateien in diesem Baustein; Befund S3) und seit PR #49 der Liste der Kern-Erweiterungen `src/shared/plugins/index.ts` (die Register und der Katalog bauen daraus). fallow erlaubt der Zone `shared` nur den Import dieser Liste (Zone `.fallowrc.jsonc:159`, Regel `:227`); der Vertrag liegt in derselben Zone.

## Datenfluss und Abläufe

**Board lesen** (Hauptprozess liest, Domäne entscheidet):

```
src/main/workflow/read.ts            liest spec.md und issues/*.md über den Port
├─ featureInfo(id, specText)         src/shared/workflow/markdown.ts
└─ readTicket(path, text, hash)      src/shared/workflow/markdown.ts
   ├─ splitMarkdown → splitHead      src/shared/frontmatter.ts
   └─ ticket-body.ts                 Kriterien, Abschnitte
→ WorkflowSnapshot über den Vertrag
→ src/renderer/src/workflow/board-view.ts
   └─ columnOf, openBlockers         src/shared/workflow/board.ts
```

**Ticket ändern** (Fakten holen, rein anwenden, schreiben):

```
src/main/workflow/write-ticket.ts
├─ factsNeeded(change)               src/shared/workflow/apply-change.ts:65
├─ liest Referenz, Board, Sunset nach Bedarf
├─ applyTicketChange(ticket, text, change, facts, config, language)   :226
│  └─ setStatus, setField, setCriterion …   src/shared/workflow/markdown.ts
└─ schreibt den neuen Text über den Port
```

**Autopilot entscheidet:**

```
src/main/autopilot/watcher.ts        hört auf Board, Sessions, Worktrees
├─ ticketClaim / autopilotQueue      src/shared/autopilot/queue.ts
│  └─ columnOf, openBlockers         src/shared/workflow/board.ts
├─ sessionPrint                      src/shared/autopilot/session-print.ts
└─ startedRun, runsView              src/shared/autopilot/runs.ts
```

## Regeln und Leitplanken

| Regel | Werkzeug |
| --- | --- |
| `src/shared` importiert nichts aus main, preload und Oberfläche | fallow, Zone `shared` mit `allow: ["shared-plugin-list"]` (`.fallowrc.jsonc:227`); `tests/lint/richtungen.test.ts` |
| Keine Node-Module und keine Node-Globals in `src/shared` | ESLint `node` und `nodeGlobals` (`eslint.config.js:168`, `:506`); `tests/lint/grenzen.test.ts`, `tests/lint/luecken-der-regeln.test.ts` |
| Marken aus einem `string` nur an den Rändern; ein `as` für eine Marke nur in `brands.ts` | ESLint `allowedCalls.brandFromString`; `tests/lint/marken-an-raendern.test.ts` |
| Text der Oberfläche nur aus dem Katalog; `de` ist Quelle, `en` hat dieselbe Form | Test `tests/lint/feste-texte.test.ts`; Typprüfung (`Messages` aus `de`) |
| Ergebnisse statt Ausnahmen, keine alten Ergebnisformen | `tests/lint/ergebnisformen.test.ts` |
| Gespeichertes und Fremdes mit Schema lesen, `isRecord` als einziger Objekt-Wächter | Konvention (`docs/architecture.md` „Fehler und Ergebnisse“); kein Werkzeug prüft Handwächter |
| Kein Zustand auf Modulebene | ESLint `moduleState`, `moduleSetter`, **nur für `src/main/**`** (`eslint.config.js:355`); für `src/shared` keine Prüfung (Befund S1) |
| Höchstens 400 Codezeilen je Datei | ESLint `max-lines` |
| Abdeckung `src/shared/**` mindestens 85 % Anweisungen, 80 % Zweige | Vitest-Schwelle (`vitest.config.ts:232`), nur in `npm run check` |
| Keine Import-Kreise, keine toten Exporte, Komplexität und CRAP | fallow (`npm run quality:change`); Kreise nur auf Dateiebene, nicht zwischen Ordnern |
| Sprachneutrale Fälle für eine zweite Umsetzung unter `fixtures/<bereich>/` | `tests/lint/fixtures-ort.test.ts` |

## Erweiterungspunkte

- Neues Feld am Ticket: Typ `Ticket`, Leser in `workflow/markdown.ts`, Schema im Vertrag. Rezept [Feld am Ticket](../../../docs/howto/feld-am-ticket.md).
- Neue Einstellung: ein Eintrag in `SETTINGS` (`src/shared/settings.ts`). Rezept [Gespeicherte Einstellung](../../../docs/howto/gespeicherte-einstellung.md).
- Neuer Befehl mit Kürzel: Eintrag im Register `src/shared/commands.ts` oder `app-menu-commands.ts`. Rezept [Menübefehl mit Kürzel](../../../docs/howto/menuebefehl-mit-kuerzel.md); ortsgebundenes Kürzel: [Kürzel in der Übersicht](../../../docs/howto/kuerzel-in-der-uebersicht.md).
- Neues beobachtetes Ding: `follow` oder `poll` aus `src/shared/util/follow.ts`, keine eigene Schleife. Rezept [Beobachtetes Ding](../../../docs/howto/beobachtetes-ding.md).
- Neue Entscheidung: reine Funktion im Fachordner, Test unter `tests/unit/shared/<ordner>/`, bei einer Tabelle von Fällen JSON unter `fixtures/<bereich>/`.
- Neuer Text: in `src/shared/i18n/de/<bereich>.ts` und `en/<bereich>.ts`, gleiche Schlüssel.

## Kennzahlen

- Umfang: 462 TypeScript-Dateien, 41.193 Zeilen (`wc -l`); ohne Katalog 226 Dateien, 24.604 Zeilen. Dazu 22 Markdown-Vorlagen unter `setup/content/`.
- Größte Dateien: `autopilot/watch.ts` 516, `workflow/markdown.ts` 479, `workflow/builtin-templates.ts` 446, `workflow/board.ts` 430, `workflow/prompt.ts` 428, `commands.ts` 411, `workflow/config.ts` 386, `studio/reanchor.ts` 382, `workflow/templates.ts` 370, `workflow/model.ts` 367. Keine liegt über `max-lines`; `eslint-suppressions.json` nennt keine Datei aus `src/shared`.
- Tests unter `tests/unit/shared/` (gespiegelt): `workflow` 36 Testdateien zu 41 Modulen, `git` 35/47, `autopilot` 9/8, `studio` 9/20, `workflows` 9/26 (die Engine über `engine/events`, `routing`, `limits`), `canvas` 5/6, `util` 6/9, `setup` 2/4, `i18n` 1, **`agent-inbox` 0/18** (nur indirekt über `tests/unit/main/agent-inbox/`), `explorer` 0/2 (über `explorer-decisions.test.ts`), lose Dateien 34 Testdateien.
- Ohne eigenen Test gefunden: `markdown-address.ts`, `pane-menu-commands.ts`, `worktree-menu-commands.ts`, `studio/handoff-schema.ts`, `studio/note-schema.ts`, `studio/confirmed-target.ts`, `workflows/bpmn/xml.ts`, `agent-inbox/migration.ts`, `agent-inbox/role-review.ts` (die letzten fünf sind überwiegend Schemas).
- Abdeckung: Schwelle 85/80 für `src/shared/**`; Stand laut Kommentar in `vitest.config.ts:228` 87,5 % (8.12.).

## Schulden und Reibung

Tickets: S1 → 02, S2 → 03, S3 → 04, S4 → 05, S5 und S6 → 06, S7 → 07, S8 → 08. S9 bis S11 ohne Ticket.

**S1 Zustand auf Modulebene in `src/shared`.** `src/shared/workflow/pending-links.ts:14` hält die gescheiterten Verknüpfungen aller Umgebungen in einer `Map` auf Modulebene; die Route `src/main/ipc/routes/workflow.ts:427-431` liest und schreibt sie direkt. Folge: Zwei Zusammenbauten teilen den Stand, Tests müssen das Modul mocken (`tests/unit/main/ipc/routes/workflow.test.ts:57`), und die Regel `moduleState` (`eslint.config.js:355`, nur `src/main/**`) sieht es nicht, obwohl ADR 0015 (`docs/adr/0015-hauptprozess-als-duenne-schicht.md:9`) „außerhalb der Adapter“ verspricht. Ebenso `src/shared/util/timing.ts:16` mit dem Setter `collectTimings` (`:18`), den `src/main/adapters/electron/diagnostics.ts:116` setzt, und `src/shared/i18n/current.ts:10` (bewusst, kommentiert).

**S2 JSON aus Dateitext an fünf Stellen von Hand.** Der Helfer `parsedJson` liegt in `src/shared/workflow/repo-config.ts:73`, obwohl 29 Dateien ihn importieren, 27 davon im Hauptprozess (etwa `src/main/adapters/extensions/protocol.ts:7`, `src/main/adapters/node-files/inventory-settings.ts:5`, aus PR #49 `src/main/ipc/plugins/user-extensions.ts:42`), dazu `src/shared/sessions/extension-arguments.ts:1` und `src/shared/workflow/templates.ts:16`. Daneben eigene `try { JSON.parse }`: `src/shared/canvas/parse.ts:75`, `src/shared/studio/prototype-file.ts:84` (eigener BOM-Ausdruck statt `stripBom`), `src/shared/git/worktree-setup.ts:48` (ohne BOM-Entfernung: `.minimap/worktree.json` mit BOM gilt als leer), `src/shared/workflow/repo-config.ts:19`. Handwächter statt `isRecord`: `src/shared/canvas/parse.ts:79`, `src/shared/workflow/repo-config.ts:23`. Folge: Der BOM-Fehler aus `daten-und-persistenz/10` kehrt an jeder neuen Stelle wieder.

**S3 Die Domäne importiert aus dem Vertrag.** `src/shared/workflow/return-history.ts:4-5` nimmt die Schemas `details`, `reviewView`, `ticket` aus `contract/git` und `contract/workflow-values`; `src/shared/workflow/pending-links.ts:8` den Typ `PendingLink`, `src/shared/workflows/portable.ts:9` `ImportSummary`; `src/shared/workflow/independent-review.ts:2` und `src/shared/autopilot/config.ts:12` Grenzwerte aus `contract/values`; `src/shared/agent-inbox/delivery.ts:4`, `chat-writes.ts:2`, `profile-edit.ts:3` den Helfer `schemaOf` aus `contract/define`, seit PR #49 ebenso `src/shared/agent-profiles/files.ts:7`. PR #49 hat die Zahl der Importe aus dem Vertrag außerhalb von `contract/` von 18 auf 46 gebracht, vor allem in `plugins/` (je Erweiterung ihr Bereich, etwa `src/shared/plugins/inbox/index.ts:8-12`), `extension-api/` und `extension-tools/`. Folge: Der Vertrag baut auf der Domäne, die Domäne auf dem Vertrag; fallow fasst beide in eine Zone (`.fallowrc.jsonc:159`) und kann die Richtung nicht prüfen.

**S4 Zwei Arten von Notizen heißen `ReviewNote`.** `src/shared/review-notes.ts:53` (Notizen zu Dokumenten in der Vorschau, Ablage `.minimap/reviews/`) und `src/shared/workflow/review-notes.ts:41` (Prüfnotizen am Ticket, Glossar „Prüfnotiz“, `GLOSSARY.md:378`) exportieren denselben Typnamen mit anderer Form; im Hauptprozess gibt es ebenso `src/main/explorer/review-notes.ts` und `src/main/workflow/review-notes.ts`. Folge: Ein Import über die Autovervollständigung trifft leicht die falsche Datei, und das Glossar nennt nur eine der beiden.

**S5 Ordner ohne Richtung untereinander.** `workflow` → `git` (`src/shared/workflow/review-decision.ts:3-4`) und `git` → `workflow` (`src/shared/git/worktree-preselect.ts:10`); `workflow` → `agent-inbox` (`src/shared/workflow/return-history.ts:2-3`) und `agent-inbox` → `workflow` (`src/shared/agent-inbox/review-thread.ts:2`). Für `src/main` legt `.fallowrc.main.jsonc` eine Ordnung ohne Kreis fest, für `src/shared` gibt es keine. Folge: Die Fachordner wachsen zusammen, ein Ordner lässt sich nicht für sich verstehen oder verschieben.

**S6 Lose Dateien und gemischte Ordner.** 56 Dateien liegen direkt in `src/shared/` (43 davon in diesem Baustein; PR #49 brachte `search-icon.ts`). Der Explorer steht an drei Stellen (`explorer.ts`, `explorer-delete.ts`, `explorer/`), die Umgebung an zwei (`environment.ts`, `environment/recent-cache.ts`), das Befehls-Register in 13 losen Dateien. `workflow/` mischt das Board mit Prüfen und Abnehmen (zehn `review-*.ts`), `git/` hat 47 Dateien flach, davon 15 `worktree-*.ts`. `architecture/106` ließ 23 lose Dateien wegen des Einstiegsbudgets liegen (Kommentar in `.scratch/architecture/issues/106-ordnerstruktur-aufraeumen.md:130`); das Budget ist seither neu gesetzt (`scripts/quality/entry-budget.json:2-3`, 872.912 Bytes, Toleranz 10 %). Folge: Wo eine neue Entscheidung hingehört, sagt keine Regel; die Ordnerregel gilt nur für die Oberfläche.

**S7 `workflows` ist nicht beschrieben.** `docs/architecture.md` nennt `src/shared/workflows/` nicht, `GLOSSARY.md` hat nur „Workflow-Board“ (`GLOSSARY.md:172`), keinen Eintrag für Workflow (BPMN-Ablauf), Lauf oder Definition, obwohl `docs/workflows.md:3` diese Wörter einführt. Folge: `workflow/` und `workflows/` sind im Code zwei Fachbereiche mit fast gleichem Namen, und ein Agent ohne Vorwissen verwechselt sie.

**S8 Reine Inbox-Entscheidungen nur indirekt getestet.** `openQuestions`, `forwardTargets`, `personalApproval`, `inboxAttention` (`src/shared/agent-inbox/questions.ts:41`, `:60`, `:71`, `:100`) und `changeMemory` (`src/shared/agent-inbox/view-memory.ts:106`) haben keinen Test unter `tests/unit/shared/agent-inbox/`; sie laufen nur in Tests des Hauptprozesses mit Temp-Ordnern mit (`tests/unit/main/agent-inbox/delivery.test.ts:15`). Folge: Ein Fehler in der Entscheidung zeigt sich als Fehler der Zustellung, und die Abdeckung von `src/shared` hängt an Tests anderer Schichten.

**S9 Uhr des Prozesses in `util/follow.ts`.** `Date.now()` in `src/shared/util/follow.ts:108`, `:114`, `:216`, `:229`, `:252` und Zeitgeber in `src/shared/util/collect.ts:38`, obwohl die Leitregel Zeit als Parameter verlangt. Bewusst und kommentiert (`src/shared/util/follow.ts:13`); Tests brauchen Fake-Timer. Kein Ticket.

**S10 Sprache des Prozesses als Vorgabe.** `terminalNotice` nimmt als Vorgabe `messages()` aus `src/shared/i18n/current.ts` (`src/shared/terminal-notice.ts:21`). In der Oberfläche ist das immer Deutsch, weil dort niemand `useLanguage` ruft; heute übergeben alle drei Aufrufer die Texte selbst. Gehört zur Agenten-Anbindung, hier nur als Falle notiert.

**S11 Keine Notizen je Teilsystem.** Unter `src/shared` hat nur `contract/` eine `CLAUDE.md`. Für `workflow/` (Format der Tickets, Vorrang von `stage` und Status) stehen die Fallen in `docs/agents/issue-tracker.md` und im Code verteilt.

## Was PR #49 gebracht hat (gemergt in 94b02eb4a)

- **PR #49** (`feature/erweiterungen`) ist in `main`. In `src/shared` außerhalb von `contract/`:
  - Neue Ordner: `plugins/` (Liste `corePlugins` in `index.ts`, `define.ts`, `registry.ts`, `order.ts`, je Kern-Erweiterung ein Ordner für Canvas, Inbox, Systemmonitor, Worktrees), `extension-api/` (API, Client, Hosting, Manifest, Vertrauen), `extension-tools/`, `agent-profiles/` (Profile aus `agent-inbox` herausgelöst; `profile-edit.ts` und `view-memory.ts` importieren sie), `mcp/` (stdio-Server), dazu die lose Datei `search-icon.ts`. Sie stehen nicht in „Aufbau“ und Kennzahlen (Offene Frage).
  - Die Register `commands.ts`, `app-menu-commands.ts`, `ribbon-areas.ts`, `settings.ts`, `key-overview.ts` und der Katalog (`src/shared/i18n/de/index.ts:44-45`) bauen jetzt aus `corePlugins` und `plugins/registry.ts`; dafür darf die Zone `shared` die Liste importieren (`.fallowrc.jsonc:227`). Im Katalog ziehen die Canvas-Texte nach `canvas.ts`, neu ist `extensions.ts`.
  - `worktreeDetails` bleibt im Kern `git` (nicht in der Erweiterung „Worktrees“), weil die Ticket-Prüfung es auch ohne Erweiterung braucht (`src/shared/git/worktree-details.ts`, genutzt von `src/shared/workflow/review-decision.ts:4`).
  - Nicht berührt: `workflow/pending-links.ts`, `util/`, `workflow/repo-config.ts`, `git/worktree-setup.ts`, `workflows/`. Befund S1, S2, S5, S7 bis S11 gelten unverändert; S3 und S6 sind gewachsen.
- Folge für die Tickets: 04 und 06 können beginnen; 04 muss die neuen Importe aus dem Vertrag mit bedenken, 06 die neuen Ordner und die Abhängigkeit der Register von der Liste.
- Offene Pläne: Das Nachladen der zweiten Sprache aus `performance/04` (Katalog `de` und `en` werden in `src/shared/i18n/index.ts` statisch importiert).

## Bestehende Tickets zu diesem Baustein

Stand 18. Dezember 2026, nach der Konsolidierung ins Epic „Software Design“ (Zuordnung in [software-design.tsv](../../../docs/agents/scratch-migration/software-design.tsv)). Offen heißt: Status nicht `resolved`, `archived` oder `wontfix`; die Prüfspalte ist `stage: verify`. Der Status hinter jedem Ticket ist der Stand beim Erfassen der Karte.

### Bei Nachbarbausteinen

Berühren diesen Baustein, stehen aber in einem Nachbarbaustein.

- `daten-und-persistenz/10` — Eine JSON-Datei mit BOM gilt als ungültig — ready-for-agent (Nachstellen offen) — passt, weil `src/shared/canvas/parse.ts` und `workflow/repo-config.ts` betroffen sind; Ticket 03 deckt die übrigen Stellen ab.

### In der Prüfspalte (bleibt)

Umgesetzt, warten auf die Abnahme; sie bleiben in ihrem Bereich, bis sie geschlossen sind.

- `architecture/22` — Pfad-Enthaltensein als reine Funktion mit Plattform-Tabellen — ready-for-agent (verify) — passt, weil `src/shared/path-containment.ts` hier liegt.
- `architecture/23` — Fünf reine Module nach `src/shared` — ready-for-agent (verify) — passt, weil es Entscheidungen aus main hierher zog.
- `architecture/42` — Reine Ticket-Änderungen — ready-for-agent (verify) — passt, weil es `src/shared/workflow/apply-change.ts` anlegte.
- `architecture/43` — Textform und Hash an einer Stelle; `setup/plan` nach `src/shared` — ready-for-agent (verify) — passt, weil `text-shape.ts` und `setup/plan.ts` hier liegen.
- `architecture/91` — Wächter über den Zusammenbau; ein Helfer fürs Folgen — ready-for-agent (verify) — passt, weil `src/shared/util/follow.ts` daraus stammt.
- `architecture/94` — Kein Zustand auf Modulebene außerhalb der Adapter — ready-for-agent (verify) — passt, weil Ticket 02 die Lücke in `src/shared` schließt, die es offenließ.
- `architecture/96` — Gespeicherte Dateien mit Schemas lesen; ein Muster für Ergebnisse — ready-for-agent (verify) — passt, weil `util/lenient.ts` und `isRecord` daraus stammen.
- `architecture/101` — Marken für IDs und Pfade — ready-for-agent (verify) — passt, weil `src/shared/brands.ts` hier liegt.
- `architecture/103` — Marken für Pfade nur an den Rändern — ready-for-agent (verify) — passt, weil es `childEntry` und die Regel `brandFromString` festlegte.
- `architecture/106` — Ordnerstruktur aufräumen — ready-for-agent (verify) — passt, weil es die losen Dateien in `src/shared` liegen ließ (Ticket 06 greift das auf).
- `architecture/111` — Workflow-Katalog nach Bereichen teilen — ready-for-agent (verify) — passt, weil es den Katalog `src/shared/i18n/*/workflow/` teilte.
- `app-rahmen/49` — Befehle ausführen und Tasten aus dem Register — ready-for-agent (verify) — passt, weil das Register `src/shared/commands.ts` hier liegt.
- `app-rahmen/50` — Ein Schema für Einstellungen — ready-for-agent (verify) — passt, weil `SETTINGS` in `src/shared/settings.ts` liegt.
- `quality/16` — Doppelte Exporte: zusammenführen und eindeutig benennen — ready-for-agent (verify) — passt, weil es `explorer.ts`, `terminal.ts`, `canvas/model.ts`, `workflow/markdown.ts` betraf.
- `quality/20` — Komplexität im Workflow-Board senken — ready-for-agent (verify) — passt, weil es `src/shared/workflow/config.ts` und `markdown.ts` zerlegte.
- `testing/103` — Mutationstests mit Stryker, von Hand — ready-for-agent (verify) — passt, weil es auf `src/shared/workflow/**` zielt.

### Bleibt im Fachbereich

Produktfunktionen bleiben in ihrem Fachbereich. Technische Tickets bleiben, wenn sie zu einem Plan oder PR #49 gehören, gerade gebaut werden oder nicht eindeutig zu einem Baustein gehören; der Grund steht dahinter.

- `quality/21` — Komplexität in Explorer und Canvas senken — ready-for-agent (ein Kriterium offen) — passt, weil `src/shared/canvas/merge.ts` (`mergeRecord`) dazugehört. Bleibt: mehrere Karten nennen es.
- `performance/04` — Einstieg: Ansichten und zweite Sprache nachladen — ready-for-agent (Teil Sprache offen) — passt, weil das Nachladen `src/shared/i18n/index.ts` umbaut. Bleibt: mehrere Karten nennen es.
## Offene Fragen

- Soll `src/shared` eine eigene Ordnungsdatei für fallow bekommen wie `.fallowrc.main.jsonc`, mit Einstiegsdatei je Fachordner? (Ticket 06)
- Wohin gehören die Grundschemas aus `contract/values.ts` (`filledEntry`, `MAX_PROMPT`, `prompt`) und `schemaOf`: in den Vertrag oder in ein Modul der Domäne, das der Vertrag nutzt? (Ticket 04)
- Bleibt Prüfen und Abnehmen in `workflow/`, oder wird es ein eigener Fachordner? (Ticket 06)
- Braucht `workflow/` eine `CLAUDE.md` mit den Fallen des Ticketformats (S11)?
- Welcher Baustein führt die Ordner aus PR #49 (`plugins/`, `extension-api/`, `extension-tools/`, `mcp/`, `agent-profiles/`): dieser, `vertrag-und-ipc` oder ein eigener für das Erweiterungssystem?
