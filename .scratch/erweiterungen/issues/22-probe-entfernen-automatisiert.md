---
stage: backlog
---
# 22: Probe „Entfernen“ automatisiert

**What to build:** Ein Skript nimmt je Kern-Erweiterung ihre drei Listeneinträge und ihre eigenen Dateien in einer Wegwerf-Kopie heraus und lässt die Typprüfungen laufen; ein CI-Job führt es für jede Kern-Erweiterung aus. Heute ist die Probe eine Anleitung für Hand und Gedächtnis (`docs/howto/neue-kern-erweiterung.md`, Zeile 43). Abgespalten aus dem Review der Erweiterungs-Architektur vom 18. Dezember 2026 (Befund 6).

**Type:** task

**Status:** ready-for-agent

Plan: [spec.md](../spec.md) (Q2, Q11), [Architektur](../specs/architektur.md) §3 (letzte Zeile der Tabelle: „Probe: Eintrag entfernen ohne fremde Datei“), `docs/howto/neue-kern-erweiterung.md` §„Probe ‚Entfernen‘“, die drei Listen `src/shared/plugins/index.ts`, `src/main/ipc/plugins/index.ts`, `src/renderer/src/plugins/index.ts`.

## Entscheidungen

Vom Nutzer am 2026-12-18 abgenommen. Befunde am Code tragen Pfad und Zeile.

1. Die Namen der Typprüfungen stimmen: `tsconfig.node.json`, `tsconfig.web.json` (mit `vue-tsc`) und `tests/e2e/tsconfig.e2e.json` (`scripts/lib/parallel-steps.mjs`, `typecheckSteps`). Die vierte Prüfung von `npm run typecheck`, `tsconfig.scripts.json`, läuft nicht mit: Unter `scripts/` importiert keine Datei `src/shared/plugins/` (Grep am 18. Dezember 2026).
2. Die Probe läuft nacheinander, je Prüfung ein eigener Prozess, nicht über `npm run typecheck`: Nebeneinander scheitern die Prüfungen bei wenig Speicher ohne Exit-Code (Howto, Zeile 43).
3. Was „eigene Dateien“ sind, steht heute nur als Prosa im Howto, mit Ausnahmen je Erweiterung (Systemmonitor: `shared/system-monitor/snapshot.ts` gehört dem Kern; Inbox: `shared/agent-profiles/`; Worktrees: `stores/worktrees.ts` u. a.). Die Probe braucht eine Liste, die eine Maschine lesen kann.
4. Wo steht die Liste der eigenen Dateien? **Entschieden (Nutzer, 2026-12-18):** (b) eine Datei für alle unter `scripts/quality/plugin-removal.json` (Muster, Ausnahmen je Erweiterung). Die Liste ist ein Prüfmittel, kein Laufzeitwissen, und gehört nicht unter `src/`; ein Lint-Test hält sie ehrlich (Kriterium 2). Verworfen: (a) eine Datei je Erweiterung unter `src/shared/plugins/<id>/files.json`, (c) die Ableitung aus den fallow-Zonen.
5. Wo läuft die Probe? **Entschieden (Nutzer, 2026-12-18):** (b) als eigener CI-Job in `.github/workflows/checks.yml`, als Matrix je Erweiterung und für Änderungen unter `src/`, dazu lokal `npm run probe:remove -- <id>`. Drei Prüfungen mal vier Erweiterungen kosten lokal 10 bis 20 Minuten. Verworfen: (a) in `npm run check` (zu langsam), (c) nur lokal vor der Prüfspalte.
6. Die Probe arbeitet in einer Wegwerf-Kopie (`git worktree add` in ein temporäres Verzeichnis, danach entfernt), nie im Arbeitsbaum. Unter Windows wird eine `node_modules`-Junction vor dem Entfernen gelöst, sonst löscht git das Ziel.
7. Blockiert der Job „Probe Entfernen“ „CI grün“? **Entschieden (Nutzer, 2026-12-19):** Nein, solange nicht alle IDs grün sind: `probe-liste` und `probe-entfernen` laufen für alle IDs sichtbar mit, stehen aber nicht in den `needs` von „CI grün“. Die 12 Kern-Tests, die `worktrees` als Beispielbereich nutzen, baut dieses Ticket um.

## Abnahmekriterien

- [x] `scripts/quality/plugin-removal.mjs <id>` legt eine Wegwerf-Kopie an. Dort entfernt es Import und Eintrag der Erweiterung aus den drei Listen, in beiden Formen: als Element eines Arrays, auch innerhalb eines Aufrufs wie `checkedPlugins([...])`, und als Eigenschaft eines Objekt-Literals nach `id` (Form aus [19](19-kern-erweiterungen-auf-api-v1-und-start-beim-ersten-gebrauch.md)). Jede Kern-Erweiterung, die die entfernte über `uses` nutzt, entfernt es transitiv mit. Es löscht ihre eigenen Dateien, auch ihre Tests, und die Einträge aus `except` mit `followUp`. Dann laufen nacheinander `tsc -p tsconfig.node.json`, `vue-tsc -p tsconfig.web.json` und `tsc -p tests/e2e/tsconfig.e2e.json`. Am Ende ist die Kopie weg. Prüfweg: Unit-Test `tests/unit/scripts/plugin-removal.test.ts` mit Probe-Erweiterungen in einem Fixture-Ordner unter `fixtures/erweiterungen/`, darunter eine mit `uses` auf eine andere und Listen in beiden Formen.
- [x] Die Liste der eigenen Dateien deckt jede Datei unter `src/shared/plugins/<id>/`, `src/main/ipc/plugins/<id>/` und `src/renderer/src/plugins/<id>/` ab, und jedes Muster darin trifft mindestens eine Datei. Prüfweg: Lint-Test `tests/lint/plugin-removal-list.test.ts`.
- [ ] Für jede Kern-Erweiterung aus `corePlugins` (heute `system-monitor`, `inbox`, `canvas`, `worktrees`) endet die Probe mit Exit-Code 0, also ohne Typfehler in einer fremden Datei. Fremde Tests des Kerns, die nur über Fakes der Inbox brechen, stehen bis [39](39-kern-tests-ohne-inbox-fakes.md) mit Begründung in `except` (Offen 1); jede andere fremde Datei außerhalb von `src/` wird in diesem Ticket umgebaut. Prüfweg: Befehl `npm run probe:remove -- <id>` je ID, Ausgabe im Kommentar.
- [x] Bricht eine fremde Datei die Probe, nennt die Ausgabe die Datei und die Prüfung und endet mit Exit-Code 1. Prüfweg: Unit-Test wie in Kriterium 1, mit einer fremden Datei, die die Probe importiert.
- [x] Der CI-Job „Probe Entfernen“ läuft als Matrix je ID aus `corePlugins` und ist Teil von „CI grün“. **Entschieden (Nutzer, 2026-12-19):** nicht Teil von „CI grün“, bis die Probe für alle IDs grün ist (Entscheidung 7). Er läuft bei Änderungen unter `src/`, `tests/`, an Liste, Skript, `tsconfig*.json`, Abhängigkeiten und `checks.yml`, außerhalb von Pull Requests immer (Offen 2). Die Matrix liest die IDs mit `node scripts/quality/plugin-removal.mjs --list` aus `corePlugins`; eine neue Kern-Erweiterung kommt ohne Änderung am Job dazu. Prüfweg: Grep nach `plugin-removal.mjs --list` in `.github/workflows/checks.yml` und nach dem Job unter den `needs` von „CI grün“; Unit-Test, dass `--list` genau die IDs aus `corePlugins` ausgibt; ein grüner CI-Lauf.
- [x] `docs/howto/neue-kern-erweiterung.md` §Probe beschreibt den Befehl statt der Schritte von Hand; die Ausnahmen je Erweiterung stehen nur noch in der Liste. Prüfweg: Grep nach `git reset --hard` im Howto ohne Treffer.

## Plan

Stand 2026-12-18, Planungs-Subagent; Review der Pläne eingearbeitet am 2026-12-18. Kein „Blocked by“. Was hier festgelegt wird, nutzen später 27 (Grep in den Ausnahmen der Liste), 39 (Ausnahmen mit `followUp`) und 30–32, 36 (`npm run probe:remove -- <id>`): Das Format der Liste und der Befehl müssen darum stabil bleiben. Beide Listenformen und das transitive Entfernen über `uses` baut dieses Ticket, damit 19 (Sätze nach `id`) und 31 (`studio-assistants` mit `uses: ['design-studio']`) das Skript nicht mehr ändern; 31 trägt nur noch in `scripts/quality/plugin-removal.json` ein.

### Dateien

Neu:
- `scripts/lib/plugin-removal.mjs` + `.d.mts`: reine Logik. Valibot-Schema der Liste, eigene Dateien je ID auflösen, IDs aus der Liste lesen, Listen bearbeiten, Fehler aus der Ausgabe von tsc zuordnen.
- `scripts/lib/plugin-removal-run.mjs` + `.d.mts`: der Lauf. Wegwerf-Kopie, Junction, Prüfungen nacheinander, Aufräumen. Zwei Dateien, damit keine über 400 Zeilen kommt; Teilung nach Aufgabe wie `e2e-plan`/`e2e-repeat`.
- `scripts/quality/plugin-removal.mjs`: CLI (`<id>` | `--list`), nur Argumente, Ausgabe und Exit-Code.
- `scripts/quality/plugin-removal.json`: die Liste (Format unten).
- `fixtures/erweiterungen/entfernen-probe/`: ein Mini-Projekt mit `LIESMICH.txt`, den drei Listen, den Ordnern zweier Probe-Erweiterungen `probe` und `verflochten`, einer dritten Probe `nutzer` mit `uses: ['probe']`, die die Daten von `probe` typisiert liest, einer fremden Datei `src/renderer/src/fremd.ts` (importiert die Daten von `verflochten`), einem fremden Test `tests/unit/inbox-fake.test.ts` (in `except` mit `followUp`), den drei Listen in beiden Formen (`corePlugins` als `checkedPlugins([...])`, eine Liste als Objekt-Literal nach `id`), einer eigenen `plugin-removal.json` und kleinen `tsconfig.node.json`, `tsconfig.web.json` und `tests/e2e/tsconfig.e2e.json` mit `"types": []`.
- `tests/unit/scripts/plugin-removal.test.ts`, `tests/lint/plugin-removal-list.test.ts`.

Geändert:
- `package.json`: `"probe:remove": "node scripts/quality/plugin-removal.mjs"`.
- `scripts/lib/parallel-steps.mjs` (+ `.d.mts`): die drei Prüfungen als eigene Funktion `projectChecks(node, root, { incremental })`. `typecheckSteps` = `projectChecks` + Schritt `scripts`. So bleiben Namen, Pfade und der Heap von vue-tsc an einer Stelle.
- `scripts/lib/ci-umfang.mjs`, `scripts/quality/ci-umfang.mjs`: neue Ausgabe `probe=…` (Offen 2, entschieden).
- `.github/workflows/checks.yml`: Jobs `probe-liste` und `probe-entfernen`, nicht in `gruen.needs`, bis alle IDs grün sind (Entscheidung 7).
- Ignorieren des Fixture-Projekts, Muster wie bei `tests/lint/typbasiert-proben`: `eslint.config.js` (globale `ignores`), `.oxlintrc.json` und `.fallowrc.jsonc` (`ignorePatterns`). `.oxfmtrc.json` ignoriert `**/fixtures/**` schon.
- Doku: siehe unten.

Format der Liste (`scripts/quality/plugin-removal.json`). Ein Schlüssel je ID, in der Folge von `corePlugins`:

```json
{
  "system-monitor": {
    "files": ["src/shared/plugins/system-monitor/**", "src/main/system-monitor/**", "src/shared/system-monitor/**", "tests/unit/main/system-monitor/**", "…"],
    "except": [{ "pattern": "src/shared/system-monitor/snapshot.ts", "why": "Port ProcessMetrics des Kerns liest den Typ" }]
  },
  "inbox": {
    "files": ["src/main/agent-inbox/**", "…"],
    "except": [
      { "pattern": "src/shared/agent-inbox/review-thread.ts", "why": "der Workflow liest das Modell (bis 27)" },
      { "pattern": "tests/unit/main/app/workflow-actors.test.ts", "why": "Test des Kerns mit Ersatz-Port der Inbox", "followUp": "39" }
    ]
  }
}
```

- `files`: Globs ab der Wurzel, Quelltext und eigene Tests.
- `except`: zwei Arten, beide mit Begründung (`why`). Die Begründungen ersetzen die Prosa im Howto.
  - Ohne `followUp`: Dateien, die ein Muster aus `files` trifft, die aber beim Kern bleiben. Die Probe löscht sie nicht.
  - Mit `followUp` (Nummer eines Tickets): fremde Dateien außerhalb von `src/`, die ohne die Erweiterung brechen dürfen, bis das genannte Ticket sie umbaut. Sie trifft kein Muster aus `files`; die Probe löscht sie in der Kopie und nennt sie in der Ausgabe als „geduldet bis <Ticket>“. Unter `src/` ist `followUp` verboten (Lint-Test).
  - Heute nur bei der Inbox: die Tests des Kerns mit Ersatz-Ports der Inbox (etwa 28, genaue Liste aus der Inventur in Schritt 1), je mit `"followUp": "39"` ([39](39-kern-tests-ohne-inbox-fakes.md) „Kern-Tests ohne Inbox-Fakes“).
- Für die Inbox heute nach Entscheidung 3 und Ticket 27: breite Muster (`src/main/agent-inbox/**`, `src/shared/agent-inbox/**`, `src/renderer/src/agent-inbox/**`, `components/agent-inbox/**` …). Ausnahmen sind die Dateien, die der Workflow importiert (`agent-inbox/review-thread`, `questions`, `chat-writes`, `model`), damit 27 sie wieder streichen kann.
- Agentenprofile (`src/shared/agent-profiles/`, `src/main/agent-profiles/`) und die Teile der Worktrees, die beim Kern bleiben (`stores/worktrees.ts`, `worktree-files.ts`, Anlegen, Vorbereiten, Liste, Diff), treffen die Muster dann nicht. Sie brauchen keine Ausnahme.

### Schritte

1. **Inventur von Hand, ohne Code.** Für jede ID die eigenen Dateien bestimmen: Ausgangspunkt sind die drei Ordner, die Importe ihrer `index.ts` (Vertrag, Katalog, Routen, Dienste, Komponenten, Composables, Stores) und die Tests mit demselben Bereich. Einmal je ID die Probe in einem temporären `git worktree` laufen lassen. Die übrigen Fehler einordnen in (a) eigene Datei vergessen → in `files`, (b) Datei des Kerns, die ein Muster trifft → `except`, (c) echte fremde Datei. Für (c) gilt Offen 1 (entschieden): Test-Infrastruktur und Tests des Kerns, die eine Erweiterung nur als Beispiel nutzen, werden hier umgebaut, sodass sie ohne sie übersetzen; die Tests mit Ersatz-Ports der Inbox kommen mit `followUp: "39"` in `except`. Ergebnis ist `plugin-removal.json` (Krit. 2, Vorarbeit für 3). Bekannt aus 04 und 08: `request-context.test.ts` (Systemmonitor), `compose-routen.test.ts` und `preview.test.ts` (Canvas), `tests/e2e/build/main.ts` (umbauen) und etwa 28 Tests mit Ersatz-Ports der Inbox (nach `except`; die Zahl aus der Inventur in den Kommentar und nach 39).
2. **`scripts/lib/plugin-removal.mjs`** mit Ergebnissen statt Ausnahmen; Gründe aus geschlossener Menge: `invalid-list`, `unknown-id`, `list-entry-missing`, `uses-unreadable`.
   - `readRemovalList(text)`: Valibot, `isRecord` gibt es in `.mjs` nicht, darum nur Valibot.
   - `ownFiles(root, entry)`: `globSync(pattern, { cwd: root, withFileTypes })`, nur Dateien, Pfade mit `/`, `files` minus `except`.
   - `listedIds(sharedListText)`: liest den Text von `src/shared/plugins/index.ts`, nicht `runnerImport`, damit `probe-liste` ohne `npm ci` auskommt. Bindungen aus `import { x } from './<id>'`, deren Name im Array `corePlugins` steht, in der Folge des Arrays.
   - `listedIds` liest das Array auch innerhalb eines Aufrufs (`checkedPlugins([...])`).
   - `withoutPlugin(text, id)`: entfernt Import und Eintrag mit der TypeScript-API (`ts.createSourceFile`, Bereiche ausschneiden), nicht mit Regex. Beide Formen: Element eines Array-Literals, auch als Argument eines Aufrufs (`checkedPlugins([...])`), und Eigenschaft eines Objekt-Literals, deren Schlüssel die `id` ist (`'system-monitor': systemMonitorMain`, Form aus 19). Fehlt Import oder Eintrag, gibt sie `list-entry-missing` zurück.
   - `usesOf(text)`: liest `uses` aus den Daten `src/shared/plugins/<id>/index.ts` (Eigenschaft `uses` im Objekt an `definePlugin`, nur String-Literale), mit der TypeScript-API wie `withoutPlugin`. Ein `uses`, das kein Literal-Array ist, ergibt `uses-unreadable`. Keine Kopie in `plugin-removal.json`, also keine zweite Quelle.
   - `withUsers(id, usesById)`: die ID und jede Kern-Erweiterung, die sie über `uses` nutzt, transitiv, in der Folge von `corePlugins`. Das entspricht der Laufzeit: Ohne die genutzte steht die nutzende als „braucht X“ und startet nicht.
   - `foreignErrors(output)`: Zeilen `pfad(z,s): error TS…` aus `--pretty false`, Dateien eindeutig. Exit-Code ≠ 0 ohne erkennbare Zeile zählt als „Prüfung abgebrochen“.
3. **`parallel-steps.mjs`**: `projectChecks` herausziehen. Die Probe ruft es mit `incremental: false` und `--pretty false`; vue-tsc behält `--max-old-space-size=4096` (Krit. 1, Entscheidungen 1–2).
4. **`scripts/lib/plugin-removal-run.mjs`**: `probeRemoval({ root, tools, id, log })` (Krit. 1, 3, 4, Entscheidung 6).
   - Zuerst `git worktree prune`. Dann `git worktree add --detach <tmp>/minimap-probe-<id>-<zufall> HEAD`.
   - Ist der Arbeitsbaum nicht sauber, kommt der Hinweis, dass die Probe den Commit prüft.
   - Junction `node_modules` → `<root>/node_modules` (`symlinkSync(…, 'junction')`).
   - Für jede ID aus `withUsers` die drei Listen bearbeiten und `ownFiles` löschen, dazu die Einträge aus `except` mit `followUp`, nur in der Kopie. Danach die drei Prüfungen nacheinander mit `cwd` = Kopie, die Programme aus `<tools>/node_modules`.
   - Im `finally` und bei SIGINT: die Junction mit `rmdirSync`/`unlinkSync` lösen, nie rekursiv (Memory: Junction vor `worktree remove`). Dann `git worktree remove --force` und `git worktree prune`.
   - Ergebnis `{ ok: true }` oder `{ reason: 'foreign-errors', byCheck }` | `check-aborted` | `worktree-failed` | Gründe aus Schritt 2.
5. **CLI `scripts/quality/plugin-removal.mjs`**.
   - `--list` gibt die IDs als JSON-Array auf stdout aus.
   - `<id>` nennt zuerst die mitentfernten (`design-studio (mit: studio-assistants)`) und die geduldeten Dateien (`geduldet bis 39: 28 Dateien`), dann je Prüfung „grün“ oder ihre fremden Dateien mit den ersten Fehlerzeilen, Beispiel: `tsconfig.web.json (vue-tsc): src/renderer/src/fremd.ts`.
   - Exit 0 bei grün, 1 bei jedem Grund (Krit. 4, 5).
   - Die Ausgabe ist Deutsch wie bei den anderen Skripten und keine UI, darum kein Katalog.
6. **`package.json`**: `probe:remove`. Danach `npm run probe:remove -- <id>` für alle vier IDs, nacheinander (Krit. 3; Ausgabe in den Kommentar).
7. **Fixture und Ignore-Einträge**; Unit-Test (Krit. 1, 4, 5).
8. **Lint-Test** (Krit. 2).
9. **CI** (Krit. 5).
   - `ci-umfang`: Ausgabe `probe`, wahr für `src/`, `tests/`, `scripts/quality/plugin-removal.*`, `scripts/lib/plugin-removal*`, `scripts/lib/parallel-steps.mjs`, `tsconfig*.json`, Abhängigkeiten (`package.json`, `package-lock.json`) und `.github/workflows/checks.yml`; außerhalb von Pull Requests immer (Offen 2).
   - Job `probe-liste`: `needs: [schnellpruefung, umfang]`, `if: needs.umfang.outputs.probe == 'true'`. Er braucht nur Checkout und setup-node, kein `npm ci`. `echo "ids=$(node scripts/quality/plugin-removal.mjs --list)" >> "$GITHUB_OUTPUT"`.
   - Job `probe-entfernen`, Name `Probe Entfernen (${{ matrix.id }})`: `needs: [schnellpruefung, umfang, probe-liste]`, `fail-fast: false`, `matrix.id: ${{ fromJSON(needs.probe-liste.outputs.ids) }}`, `uses: ./.github/actions/setup`, `npm run probe:remove -- ${{ matrix.id }}`, `timeout-minutes: 20`. Den Kopfkommentar von `checks.yml` um den Job ergänzen.
   - `gruen.needs` bleibt ohne beide Jobs, bis alle IDs grün sind (Entscheidung 7).
10. **Doku** (Krit. 6).

### Tests

- `tests/unit/scripts/plugin-removal.test.ts` (Projekt `node`, wie `file-lock.test.ts`; Frist je Fall 60 s). Läuft er unter Windows wackelig, kommt er in die `ioSuites`; dafür müsste `vitest.config.ts` den Pfad aufnehmen, die Liste nennt heute nur `tests/unit/main/`.
  - Reine Funktionen: Schema mit gültiger und ungültiger Liste, auch `except` mit `followUp`; `withoutPlugin` auf den echten drei Listen und auf den Fixture-Listen in beiden Formen (Array, auch in `checkedPlugins([...])`, und Objekt-Literal nach `id`; Text danach ohne Import und Eintrag, Rest gleich); `usesOf` auf den echten Daten gleich `corePlugins[].uses` je ID, `uses-unreadable` bei einem `uses`, das kein Literal-Array ist; `withUsers` transitiv; `listedIds` auf dem echten `src/shared/plugins/index.ts` gleich `corePlugins.map((p) => p.id)` (Krit. 5); `foreignErrors` mit gespeicherter Ausgabe.
  - Lauf: Fixture nach `tmp` kopieren, `git init` und Commit, dazu ein Ordner `node_modules/` mit einer Marker-Datei. `probeRemoval({ root: tmp, tools: <Repo>, id: 'probe' })` ist grün. Danach gibt es keinen zusätzlichen Eintrag in `git worktree list`, der Ordner der Kopie ist weg, die Marker-Datei steht noch, und der Arbeitsbaum von `tmp` ist unverändert (Krit. 1).
  - `id: 'verflochten'` gibt `foreign-errors` mit `src/renderer/src/fremd.ts` unter `tsconfig.web.json` (Krit. 4).
  - `id: 'probe'` entfernt `nutzer` mit und ist grün; ohne das Mitentfernen wäre `nutzer` fremd. Der Test mit `followUp` ist in der Kopie gelöscht und steht als geduldet in der Ausgabe.
  - Die CLI einmal als Prozess mit `--list` gegen das echte Repo: Exit 0 und JSON gleich `corePlugins` (Krit. 5).
- `tests/lint/plugin-removal-list.test.ts` (Projekt `lint`) prüft gegen die echte Liste (Krit. 2):
  - Die Schlüssel der Liste sind genau die IDs von `corePlugins` (Import `@src/shared/plugins`), in beide Richtungen.
  - Jede Datei unter den drei Ordnern `<id>/` liegt in `ownFiles`.
  - Jedes Muster in `files` trifft mindestens eine Datei. Jedes `except` ohne `followUp` trifft mindestens eine Datei, die `files` trifft. Jedes `except` mit `followUp` trifft eine Datei außerhalb von `src/`, die kein Muster aus `files` trifft, und nennt ein Ticket, das unter `.scratch/erweiterungen/issues/` existiert.
  - Keine Datei gehört zwei IDs.
  - Keine der drei Listen und kein Host (`define.ts`, `registry.ts` …) liegt in `ownFiles`.
- Zu ändern:
  - `tests/unit/scripts/ci-workflows.test.ts`: die Probe steht nicht in `gruen.needs` (Entscheidung 7); die neuen Jobs warten auf `schnellpruefung`; Bedingung `probe`; `plugin-removal.mjs --list` steht im Job.
  - `tests/unit/scripts/ci-umfang.test.ts`: Fälle für `probe`.
  - `tests/unit/scripts/parallel-steps.test.ts`: `projectChecks` und `typecheckSteps` unverändert.

### Prüfbefehle für den Umsetzer

- `npx tsc --noEmit -p tsconfig.node.json`
- `node --max-old-space-size=4096 node_modules/vue-tsc/bin/vue-tsc.js --noEmit -p tsconfig.web.json`
- `npx tsc --noEmit -p tests/e2e/tsconfig.e2e.json`
- `npx tsc --noEmit -p tsconfig.scripts.json`: Die neuen `.mjs` laufen mit `checkJs`.
- `npx vitest run --project node tests/unit/scripts/plugin-removal.test.ts tests/unit/scripts/ci-workflows.test.ts tests/unit/scripts/ci-umfang.test.ts tests/unit/scripts/parallel-steps.test.ts`
- `npx vitest run --project lint tests/lint/plugin-removal-list.test.ts tests/lint/fixtures-ort.test.ts tests/lint/zone-der-erweiterungen.test.ts`
- `npx oxlint`, `npm run quality:change`: neue Einstiege unter `scripts/quality/*.mjs` sind schon Entry; das Fixture ist ignoriert.
- `npm run probe:remove -- system-monitor` und dasselbe für `inbox`, `canvas` und `worktrees`, nacheinander; je 3–5 min, kein anderer schwerer Lauf daneben.

### Doku

- `docs/howto/neue-kern-erweiterung.md`:
  - Zeile 41 verweist auf die Probe.
  - Zeile 43 wird ersetzt: „**Probe ‚Entfernen‘** vor der Prüfspalte: `npm run probe:remove -- <id>` prüft den letzten Commit (vorher committen) in einer Wegwerf-Kopie; die eigenen Dateien und ihre Ausnahmen stehen in `scripts/quality/plugin-removal.json`, eine neue Kern-Erweiterung trägt sich dort ein (`tests/lint/plugin-removal-list.test.ts`). Die CI fährt sie je Eintrag von `corePlugins` (Job ‚Probe Entfernen‘).“
  - Erhalten bleiben die Sätze zu breit typisierten Listen-Tests und zur leeren fallow-Zone.
  - Die Ausnahmen je Erweiterung und `git reset --hard` fallen weg.
  - Ein Satz zu `except`: ohne `followUp` bleibt die Datei beim Kern; mit `followUp` ist eine fremde Datei außerhalb von `src/` bis zum genannten Ticket geduldet. Ein Satz zu `uses`: Die Probe entfernt nutzende Kern-Erweiterungen transitiv mit.
  - Schritt „in `plugin-removal.json` eintragen“ unter „Dateien in dieser Reihenfolge“.
- `docs/architecture.md`, Tabelle „Richtung → Werkzeug“, neue Zeile: „Eine Kern-Erweiterung lässt sich ohne fremde Datei entfernen | Probe `scripts/quality/plugin-removal.mjs`, CI-Job ‚Probe Entfernen‘ | `tests/unit/scripts/plugin-removal.test.ts`, `tests/lint/plugin-removal-list.test.ts`“.
- `.scratch/erweiterungen/specs/architektur.md` §3, letzte Zeile: „Probe: Eintrag entfernen ohne fremde Datei“ → „… (`npm run probe:remove`, CI je Erweiterung, erweiterungen/22)“.
- `AGENTS.md` §Commands: eine Zeile zu `npm run probe:remove -- <id>`. `docs/electron-testing.md` beim Absatz zu `npm run typecheck`: ein Satz dazu.
- `docs/breaking-changes.md`: **kein Eintrag**. Kein Kanal, keine Befehls-ID, kein Schlüssel und keine API ändert sich. `docs/erweiterungs-api.md`: kein Eintrag, betrifft nur Kern-Erweiterungen. `GLOSSARY.md`: kein neuer Begriff. „Probe ‚Entfernen‘“ ist Werkzeug, kein Domänenbegriff.

### Gemeinsame Dateien

- Keine der genannten: `routes/all.ts`, `compose.ts`, `contributions.ts` und `plugin-slots.ts` bleiben unberührt. Die drei Listen werden nur gelesen. Deckt die Inventur eine fremde Datei unter `src/` auf, wird sie hier umgebaut.
- Umkämpft außerhalb von `src/`:
  - `package.json` (scripts)
  - `.github/workflows/checks.yml`, `tests/unit/scripts/ci-workflows.test.ts`
  - `scripts/lib/ci-umfang.mjs`, `scripts/lib/parallel-steps.mjs`
  - `eslint.config.js`, `.oxlintrc.json`, `.fallowrc.jsonc` (Ignore-Zeilen)
  - `docs/howto/neue-kern-erweiterung.md`, `docs/architecture.md`, `AGENTS.md`
- Vor allem mit 23, 26, 27, 30–32 und 36, die das Howto und die Liste anfassen: 22 zuerst mergen. Das Skript ändern danach nur noch Tickets, die ein neues Format brauchen; 19 und 31 nicht.

### Risiken

- Die Probe ist heute vermutlich nicht für jede ID grün, weil fremde Tests brechen (Schritt 1). Offen 1 ist entschieden; wird der Umbau bei einer anderen Erweiterung als der Inbox größer als etwa 10 Dateien, steht das im Kommentar, bevor `followUp` dafür benutzt wird.
- Kopie aus `HEAD`: Was nicht committet ist, prüft die Probe nicht. Darum gibt es den Hinweis, und das Howto sagt es.
- Die Junction unter Windows: Wird sie falsch gelöst, löscht das `node_modules` des Repos. Im Test zeigt die Junction darum auf ein Wegwerf-`node_modules` mit Marker, nie auf das echte.
- vue-tsc im Mini-Projekt ohne `vue` in dessen `node_modules`: Die Programme kommen aus `tools` (Repo). Löst vue-tsc dort keine Typen auf, bekommt das Fixture `"types": []` und nur `.ts` ohne `.vue`.
- Erste `.ts`-Dateien unter `fixtures/`: ESLint, oxlint und fallow ignorieren sie. Prüfen, dass kein Lint-Test unter `tests/lint/` `fixtures/**/*.ts` aufsammelt.
- CI-Kosten: vier Matrix-Jobs mit `npm ci` und drei Typprüfungen, je etwa 5 min, auch in Entwürfen wie die anderen Linux-Jobs.

### Offen (Nutzer): Entschieden am 2026-12-18

1. **Was zählt als fremde Datei außerhalb von `src/`?** Krit. 3 verlangt Exit 0. Die Läufe von Hand in 04 und 08 waren nur „0 fremde Dateien unter `src/`“; fremde Tests brachen (siehe Schritt 1).
   - (a) Tests, die nur die Erweiterung prüfen, kommen in ihre Liste `files` und werden in der Kopie gelöscht. Test-Infrastruktur und Tests des Kerns, die die Erweiterung nur als Beispiel nutzen (`tests/e2e/build/main.ts`, `tests/fakes/`, `request-context.test.ts`, `compose-routen.test.ts`), werden in diesem Ticket so umgebaut, dass sie ohne die Erweiterung übersetzen.
   - (b) Nur Fehler unter `src/` machen die Probe rot, Fehler in Tests werden nur gemeldet.
   - (c) Ein eigener Schlüssel `tolerated` je ID für fremde Dateien, die brechen dürfen.
   - **Entschieden (Nutzer, 2026-12-18):** (a); für die Tests des Kerns mit Ersatz-Ports der Inbox (etwa 28) statt eines eigenen Schlüssels ein Eintrag in `except` mit Begründung und `"followUp": "39"`. Das neue Folgeticket [39](39-kern-tests-ohne-inbox-fakes.md) „Kern-Tests ohne Inbox-Fakes“ (Blocked by 27, Stufe 12) baut sie um und streicht die Einträge. Verworfen: (b), (c) als eigener Schlüssel.
2. **Wann läuft der CI-Job?** Entscheidung 5 sagt „für Änderungen unter `src/`“. Die Probe bricht aber auch durch Änderungen an Tests, an der Liste, an `tsconfig*.json`, an Abhängigkeiten oder am Skript.
   - (a) Neue Ausgabe `probe` von `umfang`, wahr für `src/`, `tests/`, `scripts/quality/plugin-removal.*`, `scripts/lib/plugin-removal*`, `scripts/lib/parallel-steps.mjs`, `tsconfig*.json`, Abhängigkeiten und `checks.yml`; außerhalb von Pull Requests immer.
   - (b) Nur `src/`, wörtlich wie Entscheidung 5.
   - (c) Die vorhandene Ausgabe `code`, also jede Änderung außer Doku.
   - **Entschieden (Nutzer, 2026-12-18):** (a), eine kleine Erweiterung von Entscheidung 5. Verworfen: (b), (c).

Abweichungen vom Ticket:
- Die Logik steht in `scripts/lib/` (zwei Dateien), das CLI in `scripts/quality/`, wie im Hausstil der Skripte.
- `--list` liest `corePlugins` aus dem Quelltext statt über einen Import. Der Unit-Test hält die Gleichheit mit `corePlugins` fest.
- Beide Listenformen und das transitive Entfernen über `uses` stehen nicht im Ticket; sie kommen aus dem Review der Pläne (2026-12-18), damit 19 und 31 das Skript nicht ändern.
- `except` mit `followUp` duldet fremde Tests bis 39; Krit. 3 gilt mit dieser Ausnahme.

## Comments

2026-12-18: Review der Pläne eingearbeitet (Entscheidungen des Nutzers, siehe spec.md Nachtrag).

2026-12-18 (Umsetzung, Subagent): Umgesetzt sind Skript, Liste, CI-Job, Tests und Doku; Kriterien nicht abgehakt, `stage` unverändert.
- **Offen zur Entscheidung, zuerst:** Der Job „Probe Entfernen“ steht in `gruen.needs`, und die Probe ist für `inbox` und `worktrees` rot. So gemergt, wird „CI grün“ bei jedem Pull Request mit Änderungen unter `src/` oder `tests/` rot (Kriterien 3 und 5 gehen heute nicht zusammen). Nichts daran ist abgeschwächt: kein `continue-on-error`, keine Datei unter `src/` mit `followUp`.
- **Umgesetzt:** `scripts/lib/plugin-removal.mjs` (Liste mit Valibot, Listen bearbeiten mit der TypeScript-API in beiden Formen, `uses` transitiv, Fehler zuordnen), `plugin-removal-run.mjs` (Wegwerf-Kopie per `git worktree add`, Junction, Prüfungen nacheinander, Aufräumen auch nach Strg+C), CLI `scripts/quality/plugin-removal.mjs` (`<id>` | `--list`), `npm run probe:remove`, `projectChecks` in `parallel-steps.mjs`, Liste `scripts/quality/plugin-removal.json`, Fixture `fixtures/erweiterungen/entfernen-probe/`, `tests/unit/scripts/plugin-removal.test.ts`, `tests/lint/plugin-removal-list.test.ts`, Jobs `probe-liste` und `probe-entfernen` in `checks.yml` (beide in `gruen.needs`), Ausgabe `probe=` von `ci-umfang`, Howto, `architecture.md`, `AGENTS.md`, `electron-testing.md`, Spec §3.
- **Probe je ID** (Stand `ef118f333`, nacheinander):
  - `system-monitor`: grün, Exit 0.
  - `canvas`: grün, Exit 0.
  - `inbox`: rot, Exit 1. Geduldet bis 39: 30 Testdateien (Inventur; der Plan schätzte etwa 28). Es bleiben 24 Dateien unter `src/` und `.scratch/native-agent-sessions/prototype/chef/Chief.vue`: Der Kern liest Katalog und Vertrag der Inbox über ihre Daten (`m().inbox`, `inboxProfile`, `inboxJobs`, `api.inbox`, `api.inboxAccess`), etwa `stores/inbox.ts`, `stores/review-chat.ts`, `components/workflow/ReviewChat*.vue`, `components/sessions/NativeMail*.vue`, `composables/use-native-team.ts`, `main/agent-inbox/{handoff,jobs,mcp-write,delivery-turn}.ts`. Fehlt der Eintrag in `corePlugins`, fehlen diese Teile dem Typ, egal welche Dateien bleiben. Davon sind 15 Dateien mit Namen der Inbox, die der Kern noch importiert (`stores/inbox*.ts`, fünf Komponenten unter `components/agent-inbox/`, `agent-inbox/profiles.ts`, vier unter `main/agent-inbox/`), und 9 echte Nutzer im Kern: `ReviewChatComposer.vue`, `ReviewChatMessage.vue`, `ReviewWaiting.vue`, `stores/review-chat.ts` (Workflow, 27) sowie `NativeMailNew.vue`, `NativeMailPreview.vue`, `DefaultAgentChoice.vue`, `NewAgentOptions.vue`, `use-native-team.ts` (Agenten-Vorgaben, 26 Befund `t.inboxProfile`). Kriterium 3 ist für `inbox` offen, bis 26 und 27 das lösen.
  - `worktrees`: rot, Exit 1. Keine Datei unter `src/`; es brechen 12 Tests des Kerns, die den Bereich `worktrees` als Beispiel nutzen, meist in einer `expect(`-Zeile (`SidePanel.heading`, `SidePanel`, `use-ribbon-areas`, `use-ribbon-counts`, `go-commands`, `ribbon-counts`, `ribbon`, `sidebar-heading-actions`, `sidebar-heading`, `switched-slots`, `stores/sidebar`, `shared/contract/client`). Mehr als die etwa 10 Dateien aus dem Plan (Risiken): nicht umgebaut und nicht geduldet, Entscheidung offen. 9 davon stehen schon für die Inbox mit `followUp: "39"` in der Liste; naheliegend wäre, 39 auf die Worktrees auszudehnen (eine Probe-Erweiterung mit Ribbon-Bereich, `tests/support/ribbon-probe.ts`, statt `inbox` und `worktrees`).
- **Abweichungen vom Plan:**
  - Drei statt zwei Dateien unter `scripts/lib/`: `plugin-removal-ids.mjs` liest `corePlugins` ohne Abhängigkeit, damit `--list` im Job `probe-liste` ohne `npm ci` läuft (die Logik braucht `typescript` und `valibot`).
  - Inbox ohne breite Muster `src/main/agent-inbox/**` und `src/shared/agent-inbox/**`: Der Kern importiert `main/agent-inbox/index.ts` (Workflow, `inbox-stdio`), und darüber den ganzen Ordner. Die Liste nennt, was ohne die Inbox unerreichbar wird (Importgraph), Ausnahmen nur für Dateien des Kerns unter breiten Mustern. 27 erweitert die Muster, statt Ausnahmen zu streichen.
  - `ci-umfang` meldet `probe` zusätzlich bei `packages/extension-api/`, `scripts/clickdummy/`, den Vite-Konfigurationen und Quellen der Clickdummys unter `.scratch/`: Die drei Typprüfungen lesen sie. `ciScope`/`scopeOutput` bleiben, `probeScope`/`probeOutput` sind neu (keine geänderte `expect(`-Zeile in `ci-umfang.test.ts`).
  - Fälle, die die Erweiterung prüfen, sind aus Tests des Kerns in eigene Dateien gezogen: der Fall Systemmonitor aus `request-context.test.ts` nach `tests/unit/main/system-monitor/request-context.test.ts`, die Canvas-Fälle aus `preview.test.ts` nach `tests/unit/shared/contract/canvas.test.ts`, die Eindeutigkeit des Menüs ⋯ eines Worktrees aus `commands.test.ts` nach `commands.worktrees.test.ts`. Dabei fallen in den alten Dateien `expect(`-Zeilen weg (verschoben, nicht geändert). Geändert sind `expect(`-Zeilen nur in `ci-workflows.test.ts` (`gruen.needs`).
  - Umgebaut statt geduldet: `tests/e2e/build/main.ts` und `compose-fakes.ts` (Ports als eigenes Objekt), `compose-routen.test.ts` (Kanal als Text), `menu.test.ts` (Befehl als `string`), `EnvironmentView.testutil.ts` (`loadInbox` über `import.meta.glob`). `tests/unit/shared/system-monitor/snapshot.test.ts` gehört dem Systemmonitor (unverändert in seine Liste).
  - Einträge einer Liste zählen nach ihrem Wert (Bindung des Imports), nicht nach dem Schlüssel.
- **Prüfungen:** `tsc -p tsconfig.node.json`, `tsc -p tests/e2e/tsconfig.e2e.json`, `tsc -p tsconfig.scripts.json`, `vue-tsc -p tsconfig.web.json` je Exit 0; `vitest --project node` (37 Dateien, 299 Tests: plugin-removal, ci-workflows, ci-umfang, parallel-steps, compose, compose-routen, menu, request-context, system-monitor, commands, contract) grün; `vitest --project lint` (plugin-removal-list, fixtures-ort, zone-der-erweiterungen, 40 Tests) grün; oxlint ohne Befund; `npm run format:check` sauber. `EnvironmentView.narrow` ist grün mit dem neuen `loadInbox`; `.keys` und `.ribbon` laufen auf dieser Maschine in die Frist des `beforeAll` (10 s, `--hookTimeout` greift im Projekt `dom` nicht), `.keys` ebenso mit dem `loadInbox` der Basis; `.ribbon` mit der Basis nicht geprüft. `npm run quality:change -- --base caf98b447`: zwei unbenutzte Exporte behoben; übrig nur Warnungen: `vue-eslint-parser` ungenutzt (geerbt, nicht von hier) und das gewollte Ignorieren des Fixtures (`weakened-tests`).
- **Nicht geprüft:** `npm run check`, E2E, ein Lauf in der CI (nichts gepusht).
- **Umgebung:** Das vorgegebene `node_modules` (`erweiterungen-review-tickets`) war schon vor dem ersten Befehl leer (Stand 19:29). Die Junction dieses Worktrees ist zweimal gelöst (`rmdir` nur auf den Link), neu angelegt und zeigt auf `requirements-import\node_modules` (gleiche Versionen wie `package.json`, danach unverändert). `git worktree add` und die drei Prüfungen brauchten unter Last 10 bis 15 Minuten je ID.

2026-12-19 (Nacharbeit nach den Entscheidungen vom 2026-12-19, Subagent): Kriterien nicht abgehakt, `stage` unverändert.
- **Basis:** `erweiterungen/architektur-nachschaerfen` (mit 23 und 34) gemergt, ohne Konflikt; `--list` liest `corePlugins` in `checkedPlugins([...])`.
- **CI:** `probe-liste` und `probe-entfernen` stehen nicht mehr in `gruen.needs`. Kommentar in `checks.yml`, Howto, `architecture.md` und `AGENTS.md` sagen das. `ci-workflows.test.ts`: Die Zeile mit `gruen.needs` ist wieder die der Basis (also keine geänderte `expect(`-Zeile mehr gegenüber `main`). Neu ist der Fall „blockiert „CI grün“ nicht“.
- **Worktrees aus den Kern-Tests:** Fälle, die den Bereich `worktrees` nennen, stehen in neuen Tests der Erweiterung, mit denselben Erwartungen: `tests/unit/renderer/src/plugins/worktrees.frame.node.test.ts` (aus `go-commands`, `ribbon`, `ribbon-counts`, `sidebar-heading`, `sidebar-heading-actions`), `worktrees.frame.test.ts` (aus `use-ribbon-counts`, `stores/sidebar`), `worktrees.switched.node.test.ts` (aus `switched-slots`), `components/frame/SidePanel.worktrees.test.ts` (aus `SidePanel`, `SidePanel.heading`), `tests/unit/shared/plugins/worktrees.test.ts` (aus `shared/contract/client.test.ts`). Die Helfer der Kopfzeile stehen in `SidePanel.testutil.ts`. Aus Tabellen von `it.each` und Listen in `for` ist der Eintrag `worktrees` gestrichen (keine `expect(`-Zeilen). Neu im Kern: „wechselt den Inhalt … etwa zu Studio“ in `SidePanel.test.ts`. Die 39-Liste hat keine Einträge der Worktrees.
- **Ausnahmen der Testregel** (geänderte `expect(`-Zeilen):
  - `tests/unit/renderer/src/composables/use-ribbon-areas.test.ts:94`: `toBe('worktrees')` wird zu `toBe('explorer')`, dazu Zeile 93 (`areas.show('explorer', …)`). Dateien ist ebenfalls ein Bereich ohne Übersicht.
  - `tests/unit/renderer/src/stores/sidebar.test.ts:199-203`: Das erwartete Feld verliert `'worktrees'`, die Zeile `'/projekte/c': 'worktrees'` davor fehlt. Der alte Wert `worktrees` steht in `plugins/worktrees.frame.test.ts`.
  - Gelöscht, weil verschoben: `go-commands.node.test.ts` `planGo('worktrees', …)`; `ribbon.node.test.ts` `followedArea('worktrees', …)` und `chooseArea('worktrees', …)`; `ribbon-counts.node.test.ts` `counts.worktrees`; `use-ribbon-counts.test.ts` beide `words.value.worktrees`; `SidePanel.test.ts` „wechselt den Inhalt“ und „Worktrees: ein Eintrag meldet …“; `switched-slots.node.test.ts` beschreibt „Worktrees mit dem Schalter der Liste“; `client.test.ts` `api.worktrees`. Wörtlich gleich stehen sie in den neuen Dateien bei `planGo('worktrees', state())`, `followedArea`, `chooseArea`, `counts.worktrees`, `words.value.worktrees`, den beiden Fällen aus `SidePanel.test.ts` (mit dem dortigen Aufbau: `panel`, `FileExplorerStub`, `attach: false`), dem Fall aus der Tabelle von `SidePanel.heading.test.ts` (alle `expect`s der Tabellenzeile, mit dem Aufbau aus `SidePanel.testutil.ts`, derselbe wie zuvor), `switched-slots` und `api.worktrees`. Aufgelöst aus einer Schleife oder Tabelle, also mit `'worktrees'` statt der Variable: `appMenuKeys(…, 'go-worktrees')`, `planGo('worktrees', { …, covered: true })`, `headingLink('worktrees', …)` (aus `sidebar-heading.node.test.ts:13-19`), `headingActions('worktrees', …)`, der Fokus-Fall aus `SidePanel.test.ts`. Der alte Reiterwert aus `sidebar.test.ts` ist ein eigener Fall mit dem dortigen Aufbau (`stored()`, Fake-Timer, `follow` in einem Scope) und erwartet `areaOf('/projekte/c')` gleich `'worktrees'`.
  - `tests/unit/renderer/src/frame/sidebar-heading.node.test.ts:13-19`: Die Tabelle von `it.each` verliert `'worktrees'`; der Name des Falls („„%s“ hat keine Übersicht dort“) bleibt.
  - `tests/unit/renderer/src/components/frame/SidePanel.test.ts`: neuer Name „wechselt den Inhalt, wenn sich der gewählte Bereich ändert, etwa zu Studio“ für den Fall des Kerns (der alte mit `worktrees` steht in `SidePanel.worktrees.test.ts`).
- **Probe je ID** (nacheinander, auf `b5fc6fa2a`, Worktrees erneut auf `0f06cf201`):
  - `system-monitor`: Exit 0.
  - `inbox`: Exit 1, wie zuvor: 30 Dateien bis 39 geduldet; 24 unter `src/` und `Chief.vue` (Teil 26/27, siehe oben).
  - `canvas`: Exit 0.
  - `worktrees`: Exit 0.
- **Prüfungen:** `tsc` node, e2e, scripts und `vue-tsc` web je Exit 0 (auf `b5fc6fa2a`). `vitest` node/dom/renderer-node auf die betroffenen Dateien: 69 Dateien, 653 Tests grün, dazu `go-commands` und `worktrees.frame.node` 17 grün. Lint-Test `plugin-removal-list` 7 grün. oxlint ohne Befund, `format:check` sauber. `quality:change` gegen die Basis: ohne Fehler, nur die Warnungen von zuvor (`vue-eslint-parser` geerbt, Fixture ignoriert).
- **EnvironmentView `.keys`, `.ribbon` und `.narrow`:** Mit vollständigem `node_modules` und unter Last läuft das kalte Laden in `beforeAll(loadInbox)` in die Frist von 10 s, mit dem `loadInbox` der Basis genauso (2 von 3 Dateien rot). Mit dem eigenen `loadInbox` scheitert im ersten Lauf (`b5fc6fa2a`) die Last mal hier, mal dort, im zweiten Lauf sind alle drei grün. Das liegt also an der Last, nicht an dieser Änderung.
- **Umgebung:** Die Junction ist gelöst (`rmdir` nur auf den Link) und zeigt jetzt auf `erweiterungen-review-tickets\node_modules` (507 Einträge). `requirements-import\node_modules` ist unverändert.

2026-12-19 (Nacharbeit nach dem Review, Subagent):
- **Review P2:** `SidePanel.worktrees.test.ts` prüft für die Kopfzeile alle `expect`s der Tabellenzeile (`id`, Name, `role`, `aria-labelledby`, Aktionen, `title`-Schleife); die Fälle aus `SidePanel.test.ts` laufen mit dem dortigen Aufbau. `worktrees.frame.test.ts` prüft den gemerkten Reiterwert wie `sidebar.test.ts`. Kern-Pfade ohne `worktrees` sind an einer zweiten Probe-Erweiterung geprüft (`listProbe` in `tests/support/ribbon-probe.ts`, Bereich ohne Übersicht, vor Studio): `plugin-areas.node.test.ts` hat die Fälle „ohne Übersicht“ (`hasOverview`, `chooseArea`, `planGo`, `headingLink`) und „Zähler als bloße Zahl“ (`count` in `pluginCount`). `Chief.vue` steht unter `inbox` in `except` mit `followUp: "26"` (liest `t.inboxProfile`).
- **Review P3:** `releaseJunction` übergeht nur ENOENT. Jeder andere Fehler, oder eine Junction, die bleibt, ergibt `cleanup-failed`; die Kopie bleibt dann stehen, ohne `git worktree remove --force` und ohne `rmSync`. Getestet in `plugin-removal.test.ts` (ein Fall mit Junction und Marker, ein Fall mit einem ungültigen Pfad). `listedIds` sucht das Array rechts vom `=` (eine Typangabe `X[]` davor zählt nicht), und Klammern in Kommentaren zählen nicht (Test dazu). `probeRemoval` nimmt `tmp`; der Test legt seine Kopien in ein eigenes Verzeichnis und zählt nur dort.
- **Für 39:** `loadInbox` in `tests/unit/renderer/src/components/frame/EnvironmentView.testutil.ts` lädt die Seite Inbox über `import.meta.glob`, nur damit der Kern ohne die Inbox übersetzt. Das soll mit 39 wieder verschwinden (dort als Kriterium ergänzt).
- **Prüfungen:** `tsc` für scripts, node und e2e sowie `vue-tsc` für web: jeweils Exit 0. `vitest` für `plugin-removal` (23), den Lint-Test der Liste (7), die betroffenen dom/renderer-node/node-Dateien (107 Dateien, 1182 Tests grün): alle grün. oxlint ohne Befund, `format:check` sauber. Probe `worktrees` auf `978661323`: Exit 0, danach keine Kopie und kein zusätzlicher Worktree.

2026-12-21 (Abhaken auf `fa5c27469`, CI-Lauf 50871030690 (Versuch 2, Teil 3/3 nach Zeitüberschreitung in `native-office.test.ts` wiederholt und grün; „CI grün“ grün)): Kriterien 1, 2, 4, 5 und 6 abgehakt.
- 1 und 4: `tests/unit/scripts/plugin-removal.test.ts` (Fixture `fixtures/erweiterungen/entfernen-probe/`, beide Formen der Listen, `uses` transitiv, „verflochten: … nennt Datei und Prüfung“).
- 2: `tests/lint/plugin-removal-list.test.ts`.
- 5: Jobs `probe-liste` (`plugin-removal.mjs --list`) und `probe-entfernen` als Matrix in `.github/workflows/checks.yml`, nach Entscheidung 7 nicht in den `needs` von „CI grün“; Test „--list gibt die IDs aus corePlugins …“; „CI grün“ des Laufs grün.
- 6: Grep nach `git reset --hard` im Howto ohne Treffer; §Probe nennt `npm run probe:remove`.
- Offen: 3. Im Lauf sind „Probe Entfernen“ für `system-monitor`, `inbox`, `pull-requests`, `worktrees` und `design-studio` rot (grün: `canvas`, `extension-development`, `studio-assistants`). Ticket bleibt in seiner Spalte.
