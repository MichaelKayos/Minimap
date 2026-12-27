---
stage: verify
---
# 101: Marken für IDs und Pfade

**Früher:** `technik/185`

**What to build:** Marken für IDs und Pfade.

**Type:** task

**Blocked by:** alle übrigen Pakete der Welle infrastructure/02: [security/06](../../security/issues/06-app-schema-statt-file.md), [security/07](../../security/issues/07-schutz-an-einer-stelle.md), [reliability/11](../../reliability/issues/11-absturzberichte-lokal.md), [security/08](../../security/issues/08-electron-upgrades-und-fuses-macos.md), [terminal/51](../../terminal/issues/51-dauerlast-messen.md), [terminal/52](../../terminal/issues/52-exec-und-prozessbaum.md), [sessions/51](../../sessions/issues/57-status-aus-dem-datenstrom.md), [sessions/52](../../sessions/issues/52-abweichungen-sichtbar.md), [sessions/53](../../sessions/issues/53-rangfolge-der-status.md), [terminal/53](../../terminal/issues/53-leistungsvertrag-ausgabe.md), [terminal/32](../../terminal/issues/32-zwei-attach-wenn-neue-id-schon-offen.md), [user-interface/13](../../user-interface/issues/13-feste-inline-stile.md), [security/10](../../security/issues/10-v-html-pruefen.md)

**Status:** ready-for-agent

Plan: [Politur](../specs/politur.md), Paket 5.11, Größe L, Modell `opus`. Belege im [Review](../../../docs/review/foundation-review-2.md).

## Entwurf

Bezug: früher 2.11 (verschoben am 9. Dezember 2026); Review 7; Smell aus dem Standards-Review nach Welle 2 (`attachId` als `string` in `session-access.ts`, zwei Casts in `terminals.ts`). **Was:** `SessionId`, `AttachId`, `EntryPath` (relativ zur Umgebung) und `AbsolutePath` als Marken, erzeugt in den Schemas des Vertrags (`v.brand`) und an den Rändern der Ports. `AttachId` gibt es schon (`src/shared/claude/claude-cli.ts`, mit `attachIdFrom`); `session-access.ts` und die Terminals nutzen sie. Umstellung je Bereich, ein Commit je Bereich: Dateien, Sessions, Terminal, Board.

## Abnahmekriterien

- [x] Der Datei-Port nimmt nur `EntryPath`; ein absoluter Pfad dort ist ein Fehler des Übersetzers (Probe).
- [x] ~~`sessionId: string` kommt in `src` nicht mehr vor (heute 232 Stellen in 57 Dateien), außer an den Stellen, die eine Marke erzeugen.~~ Entfällt hier, weiter in 102 (Entscheidung vom 10.12.)
- [x] Kein neues `as` für Marken außerhalb der erzeugenden Funktionen; die zwei Casts für `attachId` in den Terminals sind weg.

## Comments

- 2026-12-10, angelegt aus dem Plan Politur, Welle 5.
- 2026-12-10, Umsetzung (Paket 5.11, Teil): Bereich **Dateien** fertig, **Terminal** nur für `AttachId`. **Sessions, der Rest von Terminal und Board für `SessionId` sind offen** (Budget). Zwei Commits auf `pol/technik-185`:
  - `f6af1e6a` Dateien: `src/shared/brands.ts` mit `EntryPath` und `AbsolutePath` und den erzeugenden Funktionen `entryPath(...teile)` und `absolutePath(vomSystem)`. Der Datei-Port (`src/main/ports/environment-files.ts`) nimmt Einträge nur als `EntryPath`, die Umgebung und `readTextAt`/`folderAt` als `AbsolutePath`; `Resolved.path`/`target` sind `AbsolutePath`, `checkReference` liefert `EntryPath`. Die Marken entstehen im Vertrag (`entry`, `filledEntry` mit `v.brand('EntryPath')` in `contract/values.ts`, benutzt von Explorer, Vorschau, Canvas und `workflow.update`), an den Rändern der Ports (Adapter `resolve`/`checkReference`, `relativePath` und `ticketTarget` in `shared/workflow`, `realpath` beim Öffnen der Umgebung, neu `OpenEnvironment` im Port `window-registry.ts`) und als feste Pfade (`SETUP_PATH`, `REPO_CONFIG_PATH`, `REPO_TEMPLATES_PATH`). `joinPath` und `childPath` im Hauptprozess weichen `entryPath`. `environmentPath` ist im ganzen Hauptprozess `AbsolutePath`; dadurch berührt der Commit auch Sessions, Git, Fenster, Einrichtung und Board, aber nur an diesem Typ und an ihren Aufrufen des Datei-Ports. Die Prüfungen `typeof entry !== 'string'` hinter dem Vertrag (Vorschau, Speichern, Canvas, Öffnen) entfallen, mit ihnen der Text `failures.save.invalidPath` und drei Testfälle mit einer Zahl als Pfad. Das Manifest des Vertrags (`tests/support/contract-manifest.ts`) überspringt `brand` wie `check`.
  - `65c354cf` Terminal (`AttachId`): `session-access.ts` führt die kurze ID als `AttachId`; die zwei Casts in `src/main/terminal/attach-attempt.ts` sind weg, `claude-data/jobs.ts` nimmt `attachIdFrom` statt `as`.
  - **Entscheidung ohne Plan, bitte bestätigen:** `AbsolutePath` normalisiert nicht. Die Marke sagt nur „voller Pfad, so wie das System ihn liefert“ (`realpath`, `path.resolve`, gespeicherte Umgebung); Groß-/Kleinschreibung und Trenner unter Windows bleiben, Vergleiche gehen weiter über `containsPath`/`cwdMatches`. `absolutePath()` prüft nichts. Ebenso prüft `entryPath()` nichts: Ob ein Eintrag in der Umgebung liegt, prüft der Port bei jedem Aufruf wie bisher; `relativePath` bleibt die prüfende Form. Einträge mit `\` unter Windows (Ordnerliste für neue Sessions über `join`) bleiben, wie sie waren.
  - **Kriterium 1 (Datei-Port nur `EntryPath`), erfüllt:** Probe in `src/main/explorer/canvas-file.ts`, danach zurückgenommen: `files.readText(environmentPath, environmentPath)` → `error TS2345: Argument of type 'AbsolutePath' is not assignable to parameter of type 'EntryPath'.`; `files.readText(environmentPath, '/etc/hosts')` → `error TS2345: Argument of type 'string' is not assignable to parameter of type 'EntryPath'.`
  - **Kriterium 2 (`sessionId: string`), offen:** vorher 249 Stellen in 65 Dateien (gezählt auf `411b2843`; das Ticket nannte 232 in 57), nachher unverändert 249 in 65. Ein Versuch zeigte den Umfang: `Session.id` und das Schema `sessionId` als Marke ergeben sofort 49 Fehler im Hauptprozess und 118 in der Oberfläche, bevor eine der 249 Stellen umgestellt ist; Sessions, Terminal und Board teilen die ID, ein Bereich allein geht nur mit Umwandlungen an seinen Grenzen. Vorschlag für den nächsten Schritt: `SessionId` (heute in `claude-cli.ts`) mit einem Schema `v.brand('SessionId')` und `sessionIdFrom` erzeugen, dann `Session.id`, `sessionId` im Vertrag und die drei Bereiche in einem Zug; für Tests ein Helfer unter `tests/fakes/`, der über das Schema erzeugt statt mit `as`.
  - **Kriterium 3 (kein neues `as`), erfüllt für den umgesetzten Teil:** `as` für Marken in `src` vorher 5 (`as SessionId` 1 in `parseAgents`, `as AttachId` 4: `attachIdFrom`, `jobs.ts`, zwei in `attach-attempt.ts`), nachher 4, alle in erzeugenden Funktionen (`entryPath`, `absolutePath`, `attachIdFrom`, `parseAgents`). Die zwei Casts in den Terminals sind weg. In Tests vorher 2, nachher 2 (unverändert); die Tests nutzen `entryPath`/`absolutePath`, `attachIdFrom`.
  - **Geprüft:** `npm run typecheck` grün nach jedem Commit; `oxlint` grün; `vitest --changed feature/fundament` (node, dom, ssr): 419 Dateien, 4767 Tests grün. `npm run check:fast -- --changed feature/fundament` scheitert am doppelten `--changed` (das Skript setzt es schon, Vitest nimmt nur einen Wert), darum Typecheck, oxlint und Vitest einzeln. `npm run quality:change -- --base feature/fundament`: „No introduced issues in 110 changed files“, Lauf mit `.fallowrc.main.jsonc` ohne Befund. `max-lines`: 32 Warnungen vorher, 32 nachher; keine berührte Datei wuchs (`workflow.test.ts` 1163 → 1158, `ipc/routes/terminal.test.ts` 457 → 457, `sessions/new-session.test.ts` 454 → 454).
  - **Nicht geprüft:** `npm run check` (Coverage, CRAP gemessen), ESLint-Regeltests (`--project lint`), E2E.
- 2026-12-10, Koordinator, Abschluss Welle 5: Kriterien 1 und 3 erfüllt, 2 offen (`SessionId`). Spalte bleibt. Der Spec-Review merkt an: `entryPath()`/`absolutePath()` prüfen nichts und stehen auch mitten im Hauptprozess; geht ins Gespräch.
- 2026-12-10, Entscheidung im Gespräch nach Welle 5: `SessionId` wird ein eigenes Paket, Sessions, Terminal und Board in einem Zug, mit einem Helfer für Tests unter `tests/fakes/`: [102](102-marke-sessionid-in-einem-zug.md) (Paket 6.2; heute 255 Stellen in 67 Dateien). Kriterium 2 ist hier gestrichen. `AbsolutePath` normalisiert nichts (bestätigt); dass `entryPath()`/`absolutePath()` nur an den Rändern aufgerufen werden, baut [103](103-marken-nur-an-den-raendern.md) (Paket 6.7). In die Prüfspalte.
