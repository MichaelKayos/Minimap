---
stage: verify
---
# 187: Marken für Pfade nur an den Rändern

**What to build:** `entryPath()` und `absolutePath()` werden nur beim Lesen gespeicherter oder fremder Daten (Valibot-Schemas) und in Adaptern bzw. an Ports aufgerufen; eine Zeile in `allowedCalls` begrenzt die Aufrufe auf diese Orte.

**Type:** task

**Blocked by:** –

**Status:** ready-for-agent

Plan: [Politur](../../technik/specs/politur.md), Paket 6.7, Größe M, Modell `opus`.

## Entwurf

Bezug: Entscheidung 13 im Gespräch nach Welle 5 (Marken nur an den Rändern, ohne Normalisieren); Spec-Review nach Welle 5 in [technik/185](185-marken-fuer-ids-und-pfade.md) (Comments).

**Heute** (auf `4a1d3d96`): 52 Aufrufe von `entryPath(` oder `absolutePath(` in 22 Dateien unter `src`, ohne `src/shared/brands.ts`. Beide Funktionen prüfen nichts (`brands.ts:25-32`). Bekannte Stellen mitten im Hauptprozess:
- `src/main/sessions/sessions.ts:189` (`info.cwd` aus dem Transkript) und `:262` (gespeicherte zuletzt geöffnete Umgebungen);
- `src/main/windows/layout-store.ts:109` (gespeicherte Anordnung);
- `src/main/setup/setup.ts:229` und `:367` (dazu `:118`, `:266`, `:371`, `:380`).

Die meisten übrigen Aufrufe setzen einen Eintrag aus einem schon vorhandenen zusammen, etwa `entryPath(feature.path, 'spec.md')` in `src/main/workflow/write-spec.ts:38` (je 5 in `write-spec.ts` und `write-feature.ts`, 4 in `workflow/read.ts`, 3 in `write-ticket.ts`). `feature.path` ist dort ein `string`.

**Was:**
- Die gespeicherten und fremden Daten an den genannten Stellen werden schon beim Lesen markiert: in den Schemas, mit denen sie gelesen werden (`v.brand` wie `entry` in `src/shared/contract/values.ts:79`), oder am Port, der sie liefert. Danach reicht der Hauptprozess den markierten Wert weiter.
- Eine Zeile in `allowedCalls` (`eslint.config.js`) erlaubt `entryPath(`/`absolutePath(` nur in `src/shared/brands.ts`, in Schemas für gespeicherte oder fremde Daten, in `src/main/adapters/**` und an den Rändern der Ports; ein Lint-Test unter `tests/lint/` belegt das.
- `AbsolutePath` normalisiert nichts; Vergleiche laufen über `containsPath`/`cwdMatches` (`src/shared/path-containment.ts:99`, `:115`). Das steht in `docs/architecture.md` beim Punkt „Pfade und IDs als Marken“.
- **Entschieden (Koordinator, 10.12.):** Markierte Felder im Modell des Boards (`Feature.path`, `Ticket.path` als `EntryPath`, gesetzt beim Lesen) und eine Form `childEntry(base: EntryPath, ...names: string[]): EntryPath`, die nur einen schon markierten Eintrag verlängert; ein Name mit `/`, `\\` oder `..` ist ein Fehler. `childEntry` ist überall erlaubt, `entryPath`/`absolutePath` aus einem `string` nur an den Rändern. Keine Ausnahme in der Regel.

## Abnahmekriterien

- [x] `npm run lint` meldet `entryPath(`/`absolutePath(` außerhalb der erlaubten Orte (Lint-Test unter `tests/lint/` mit einem Fall mitten im Hauptprozess und einem im Adapter).
- [x] An den fünf genannten Stellen (`sessions.ts` 2, `layout-store.ts` 1, `setup.ts` 2) entsteht die Marke beim Lesen oder am Port, nicht mehr dort; Zahl der Aufrufe vorher und nachher im Ticket.
- [x] `docs/architecture.md` sagt, dass `AbsolutePath` nicht normalisiert und Vergleiche über `containsPath`/`cwdMatches` laufen.

## Comments

- 2026-12-10, angelegt aus dem Gespräch nach Welle 5 (Plan Politur, Welle 6).
- 2026-12-10, Umsetzung (Paket 6.7), Branch `pol/technik-187`, ein Commit:
  - **Neu in `src/shared/brands.ts`:** `ROOT_ENTRY` (die Umgebung selbst, `''`) und `childEntry(base: EntryPath, ...names)`. Form: zwei Überladungen statt `null`. Sind alle Namen feste Texte (`'spec.md'`, `TICKET_ASSETS`), prüft sie der Übersetzer (kein `/`, `\`, `.`, `..`, nicht leer) und das Ergebnis ist `EntryPath`; ein Name aus einer Variable ergibt `EntryPath | undefined`. Begründung: Gut die Hälfte der Aufrufer hängt feste Namen an (`spec.md`, `issues`, `.minimap`), dort wäre jede Behandlung von `undefined` Zeremonie für einen Fall, den es nicht gibt; die übrigen (Namen aus `list`, Slugs, Vorlagen-IDs) behandeln `undefined` wie bisher ihre anderen Ablehnungen. `undefined` statt `null` wie bei `relativePath`, `ticketTarget` und `checkReference`, den Schwestern mit derselben Aufgabe. Abgewiesen werden auch `.` und der leere Name: Beides ist keine Stufe tiefer (`entryPath` ließ leere Teile still fallen).
  - **Regel:** Zeile `brandFromString` in `allowedCalls` (`eslint.config.js`): `entryPath(`/`absolutePath(` (auch als `brands.entryPath(`) nur in `src/shared/brands.ts`, `src/main/adapters/**`, `src/main/environment/open-environment.ts` (`realpath` beim Öffnen der Umgebung) und `src/main/host/app-files.ts` (Ordner der App, wie die Hülle sie liefert). Keine Ausnahme, kein `eslint-disable`. Schemas brauchen keinen Eintrag: Sie markieren mit `v.brand`.
  - **Die fünf Stellen:** `sessions.ts:189` (`info.cwd`): `LocatedSession.cwd` ist `AbsolutePath`, markiert im Adapter `claude-data/index.ts`; die laufenden ohne Transkript bekommen `cwd` über ein Schema in `shared/sessions/listed-activity.ts`. `sessions.ts:262` (gespeicherte Umgebungen): `storedEntrySchema` in `recent-environments.ts` markiert mit `v.brand('AbsolutePath')`. `layout-store.ts:109`: `missingPaths` nimmt `EntryPath[]`; der Vertrag `app.missingFiles` liest mit `entry`, die gemerkte Anordnung markiert `filesOf` mit `filledEntry` (der Typ `StoredLayout` teilt sich mit der Oberfläche und bleibt `string`). `setup.ts:229/:367` (dazu `:118`, `:266`, `:371`, `:380`): Die Pfade der Einrichtung sind von Anfang an `EntryPath` (`PLAIN_FILES`, `AGENTS.md`/`CLAUDE.md` über `childEntry`, `firstFeatureFiles` über `childEntry`, der Ticket-Ordner aus `relativePath`); die Benutzervorlagen kommen über `userTemplatePath(name)` aus `AppFiles.file(...teile)`.
  - **Board:** `Feature.path`, `Ticket.path` sind `EntryPath`, gesetzt in `read.ts` (`childEntry(checked.root, id)`), im Vertrag mit `entry`. `write-spec`, `write-sunset` hängen an `feature.path` an; `write-feature`, `write-ticket` nehmen den Basisordner über `relativePath(config.root)` bzw. `checkRoot`. `newTicketFiles` gibt `undefined`, wenn der Slug kein Name ist (dann `invalid`/`name`). `PromptTicket.path` bleibt Text: Die Vorschau in „Neues Ticket“ kennt nur den künftigen Pfad.
  - **Weitere Ränder:** Der Datei-Port gibt bei `resolve` → `entry` den angenommenen Eintrag als Marke mit (`Resolved.entry`, Fixture `fixtures/files/resolve.json` ergänzt); `resolveFolder` nimmt ihn statt `entryPath(folder)`. Lokale Vorlagen: `TemplateStore` `local` ist `{ root, entry }` (`localTemplates()` in `workflow/follow.ts`) statt eines vollen Pfads, den `templates.ts` zerlegte. `AppFiles.file(...teile)` gibt `AbsolutePath`. `relativePath` baut seine Marke über `childEntry`.
  - **Zahlen:** Aufrufe von `entryPath(`/`absolutePath(` unter `src` ohne `brands.ts`: vorher 53 in 22 Dateien (gezählt auf `ecf51eb2`; das Ticket nannte 52 auf `4a1d3d96`), nachher 5 in 4 Dateien (Adapter `node-files/resolve.ts` 2, `claude-data/index.ts` 1, `open-environment.ts` 1, `host/app-files.ts` 1). `max-lines` in den berührten Dateien: vorher 4 Warnungen, nachher 4 (`contract/workflow.ts` 447 → 447, `workflow/markdown.ts` 542 → 542, `session-tree.test.ts` 653 → 651, `board.test.ts` 658 → 651; `markdown.test.ts` bleibt unter 450).
  - **Kriterium 1, erfüllt:** `tests/lint/marken-an-raendern.test.ts` meldet `entryPath(feature.path, "spec.md")` und `absolutePath(info.cwd)` in `src/main/sessions`, `workflow`, `setup`, `windows`, `environment`, `ipc/routes`, auch in shared und Oberfläche; durch lässt es die Adapter (`node-files`, `claude-data`, `electron`), `open-environment.ts`, `app-files.ts`, `brands.ts`, `childEntry`/`ROOT_ENTRY` überall und Tests. Lauf: 8 Fälle grün.
  - **Kriterium 2, erfüllt:** An keiner der fünf Stellen steht ein Aufruf mehr; die Marke entsteht beim Lesen (Schemas in `recent-environments.ts`, `listed-activity.ts`, Vertrag `entry`/`filledEntry`) oder am Port (Adapter `claude-data`, `AppFiles`). Zahlen oben.
  - **Kriterium 3, erfüllt:** `docs/architecture.md`, Punkt „Pfade und IDs als Marken“: `AbsolutePath` normalisiert nichts, Vergleiche über `containsPath`/`cwdMatches`; dazu die Ränder, `childEntry` und eine Zeile in „Richtung → Werkzeug“.
  - **Unit-Tests `childEntry`:** `tests/unit/shared/brands.test.ts`, abgewiesen: `a/b`, `a\b`, `/etc`, `C:\Windows`, `..`, `.`, `''`, an jeder Stelle der Namen, dazu `docs\agents` (wie `join` unter Windows) und `docs/agents`; angenommen `..a`, `a..`, `...`, `.obsidian`.
  - **Verhalten, das sich ändert (bitte prüfen):** Ein Name mit `\` (nur außerhalb von Windows möglich) fehlt jetzt im Explorer-Suchindex, in der Ordnerliste neuer Sessions und im Board, statt als Eintrag mit `\` darin zu stehen. Ein Dateiknoten einer Canvas mit `..` zeigt „fehlt“ (wie bisher außerhalb der Umgebung), statt aus dem Vault hinaus aufgelöst zu werden. Ein neues Ticket nimmt den geprüften Basisordner (`checkRoot`) statt `config.root`, wie er gespeichert ist.
  - **Windows:** Kein neuer Test erwartet einen mit `join` gebauten Pfad als Eintrag; `inVault` trennt an `/` und `\`; `resolve` gibt den Eintrag zurück, wie er kam (ohne `join`), darum gilt das Fixture unter beiden Trennern. Unter Windows selbst nicht gelaufen.
  - **Geprüft:** `npm run typecheck` grün; `oxlint` grün; ESLint auf allen geänderten Dateien ohne Fehler (nur die 4 `max-lines`-Warnungen von vorher); `vitest --changed` (node, dom, ssr): 392 Dateien, 4541 Tests grün; `vitest --project lint` ganz: 26 Dateien, 294 Tests grün; `npm run quality:change -- --base feature/fundament`: „No introduced issues in 73 changed files“, Grenzen ohne Befund (`agentSteps` in `setup/plan.ts` hätte durch einen zweiten Ternär die Komplexität überschritten, jetzt ein Ternär wie vorher). Einmal lief „liest alle Tracker-Dateien dieses Repos“ unter Last in die 5 s; allein grün (480 ms).
  - **Nicht geprüft:** `npm run check` (Coverage, CRAP gemessen), E2E, ESLint über das ganze Repository (Speicher), Windows und macOS.
- 2026-12-10, Entscheidung Koordinator (Welle 6): `src/main/environment/open-environment.ts` (das `realpath` des gewählten Ordners, Rand laut technik/185) und `src/main/host/app-files.ts` (Ordner der App, wie die Hülle sie liefert) gelten als Rand: Dort treten Pfade von außen ein, wie an einem Adapter. Die Liste der erlaubten Orte in `eslint.config.js` bleibt so.
- 2026-12-10, Abschluss Welle 6 (Koordinator): `npm run check` grün auf `a0e3dbe7` (6305 Tests bestanden, 3 erwartet gescheitert: die Windows-Lücken aus terminal/55, 19 übersprungen); `npm run test:e2e` grün auf `f4d0306e` (Stufe fake 143 bestanden, 7 übersprungen; Stufe real 3 bestanden, 1 übersprungen); `quality:change` gegen PR 20 ohne neuen Befund; Standards- und Spec-Review durch, Befunde behoben (`pol/review-6`); CI auf PR 20 grün (Stand `7d9a0ed8`, [Prüfungen](https://github.com/MichaelKayos/Minimap/actions/runs/48577649182), [Electron E2E](https://github.com/MichaelKayos/Minimap/actions/runs/48577648797), Windows und macOS). Kriterien 1 bis 3 wie oben belegt; unter Windows durch die CI. Alle Kriterien abgehakt, in die Prüfspalte.
