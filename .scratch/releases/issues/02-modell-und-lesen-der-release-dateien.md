---
stage: verify
---
# 02: Modell und Lesen der Release-Dateien

**What to build:** Reine Funktionen in `src/shared/` lesen eine Release-Datei mit Valibot je Feld, prüfen die Version nach SemVer, lösen den Umfang über Epics, Features und Tickets auf und rechnen den Fortschritt aus; dazu Tests und das Dateiformat in der Doku des Trackers.

Plan: [Releases](../spec.md), D1, D3, D4, D5, D10, D11, D12, D13, D23, D27; Festlegungen 1 bis 7, 10, 12; [ADR 0042](../../../docs/adr/0042-releases-als-markdown-dateien-im-backlog.md). Vorbilder: `src/shared/agent-profiles/model.ts`, `src/shared/environment-file/read.ts`.

**Anforderungen:** A4, A12

**Type:** task

**Status:** ready-for-agent

## Abnahmekriterien

- [x] Lesen der Frontmatter je Feld (`schema_version`, `version`, `name`, `planned_release_date`, `release_date`, `status`, `scope`, `shipped`, `criteria`, `follow_ups`) mit Valibot, ohne Casts; `isRecord` aus `src/shared/util/as-object.ts` ist der einzige Objekt-Wächter. Ein ungültiges Feld gilt als nicht gesetzt, die übrigen bleiben; unbekannte Schlüssel bleiben unbeachtet (D11).
  - Prüfung: standard · Unit-Tests zeigen je Feld einen ungültigen Wert, der als nicht gesetzt gilt, während die anderen Felder gelesen werden · manual
  - Beleg: test · tests/unit/shared/releases/read.test.ts › readRelease: Felder › ein ungültiges %s gilt als nicht gesetzt, die übrigen Felder bleiben · 64486a380
  - Beleg: test · tests/unit/shared/releases/read.test.ts › readRelease: Felder › lässt unbekannte Schlüssel unbeachtet · 64486a380
- [x] Der Zustand der Datei ist gültig, teilweise ungültig (mit den betroffenen Feldern und Einträgen) oder ungültig mit einem Grund aus der geschlossenen Menge der Spec (`unreadable`, `no-frontmatter`, `invalid-yaml`, `newer-schema`, `invalid-version`, `version-mismatch`), als Ergebnis, nie als Ausnahme.
  - Prüfung: standard · je Grund ein Unit-Test; „veröffentlicht“ ohne `release_date` ergibt teilweise ungültig (D4) · manual
  - Beleg: test · tests/unit/shared/releases/read.test.ts › readRelease: ungültige Dateien › %s · 64486a380
  - Beleg: test · tests/unit/shared/releases/read.test.ts › readRelease: Daten › „veröffentlicht“ ohne release_date ist teilweise ungültig · 64486a380
- [x] Versionen nach SemVer 2.0.0 mit Vorabversionen, ohne `v` und ohne Build-Metadaten; ein Vergleich ordnet nach SemVer (`0.1.0-beta.7` vor `0.1.0`, `0.2.0-beta.2` vor `0.2.0-beta.10`). Die Version muss dem Dateinamen ohne `.md` gleichen (D4).
  - Prüfung: standard · Unit-Tests mit gültigen, ungültigen und zu ordnenden Versionen · manual
  - Beleg: test · tests/unit/shared/util/semver.test.ts › compareVersions: Reihenfolge nach SemVer 2.0.0 › %s steht vor %s · 64486a380
  - Beleg: test · tests/unit/shared/releases/read.test.ts › isReleaseVersion › %j gilt nicht · 64486a380
  - Beleg: test · tests/unit/shared/releases/read.test.ts › readRelease: ungültige Dateien › %s · 64486a380
- [x] Status als Kennung `planned`, `in-progress`, `released`, `cancelled`; fehlt er oder ist er ungültig, gilt `planned`. Offen sind `planned` und `in-progress`.
  - Prüfung: standard · Unit-Test für jede Kennung und einen ungültigen Wert · manual
  - Beleg: test · tests/unit/shared/releases/read.test.ts › readRelease: Status › liest %s; offen: %s · 64486a380
  - Beleg: test · tests/unit/shared/releases/read.test.ts › readRelease: Status › ohne Status gilt „geplant“, ohne Problem · 64486a380
- [x] Der Umfang löst `epic`, `feature` und `ticket` gegen Features und Tickets des Boards auf (Epic über `epic:` der `spec.md`); doppelte Tickets zählen einmal; ein Eintrag ohne Ziel heißt „nicht gefunden“; ein ungültiger Eintrag gilt als nicht gesetzt (D3, D5).
  - Prüfung: standard · Unit-Tests mit Epic, Feature, Ticket, Überschneidung, fehlendem Ziel und ungültigem Eintrag · manual
  - Beleg: test · tests/unit/shared/releases/scope.test.ts › resolveEntries: Umfang gegen das Board › löst Epic, Feature und Ticket auf; ein Eintrag ohne Ziel heißt nicht gefunden; zählt ein Ticket, das über mehrere Einträge kommt, einmal · 64486a380
  - Beleg: test · tests/unit/shared/releases/read.test.ts › readRelease: Einträge › nennt ungültige Einträge des Umfangs mit ihrer Stelle und behält die übrigen · 64486a380
- [x] Der Fortschritt zählt erledigte Tickets nach `isDone` (`src/shared/workflow/board.ts`) gegen alle Tickets des Umfangs, mit dem Nenner nach D12 der Spec. Ein veröffentlichtes Release zählt aus `shipped`, nicht aus dem Umfang.
  - Prüfung: standard · Unit-Tests für offenes und veröffentlichtes Release, mit `wontfix` und archivierten Tickets · manual
  - Beleg: test · tests/unit/shared/releases/scope.test.ts › releaseProgress: Fortschritt › zählt erledigte gegen alle; wontfix und archivierte, nicht erledigte sind verworfen (D12) · 64486a380
  - Beleg: test · tests/unit/shared/releases/scope.test.ts › releaseProgress: Fortschritt › ein veröffentlichtes Release zählt aus shipped, nicht aus dem Umfang · 64486a380
- [x] `criteria` liest Einträge mit `title` und entweder `ticket` oder `done` (Festlegung 10), `follow_ups` Ticket-Kennungen wie `shipped` (Festlegung 12); ein ungültiger Eintrag gilt als nicht gesetzt und erscheint als Problem der Datei, die übrigen bleiben.
  - Prüfung: standard · Unit-Tests mit gültigen Einträgen, einem Eintrag mit beiden Schlüsseln, einem ohne Titel und einer falschen Kennung · manual
  - Beleg: test · tests/unit/shared/releases/read.test.ts › readRelease: Einträge › nennt ungültige Freigabekriterien und behält die übrigen · 64486a380
  - Beleg: test · tests/unit/shared/releases/read.test.ts › readRelease: Einträge › nennt ungültige Kennungen in %s und behält die übrigen · 64486a380
- [x] Je Ticket ergibt sich, in wie vielen offenen Releases es steht (D10).
  - Prüfung: standard · Unit-Test mit einem Ticket in zwei offenen und einem veröffentlichten Release ergibt 2 · manual
  - Beleg: test · tests/unit/shared/releases/scope.test.ts › openReleaseCounts: in wie vielen offenen Releases ein Ticket steht (D10) › zählt nur offene Releases und jedes Release einmal · 64486a380
- [x] Das Format der Release-Datei steht in `docs/agents/issue-tracker.md` in einem eigenen Abschnitt, mit Verweis auf die Spec und ADR 0042.
  - Prüfung: standard · Abschnitt nennt Pfad, Felder, Umfang, `shipped`, `criteria`, `follow_ups` und den Abschnitt `## Release Notes` wie die Spec · manual
  - Beleg: befehl · `grep -n "releases/plan" docs/agents/issue-tracker.md`: eigener Abschnitt ab Zeile 142 mit Pfad, allen Feldern, Release Notes, Spec und ADR 0042 · 64486a380
- [x] `npm run check:fast`, `npm run quality:change` und die CI des Pull Requests sind grün.
  - Prüfung: standard · grüner CI-Lauf des Commits unter `## Comments` · manual
  - Beleg: befehl · `npm run check:fast -- 893375eb1`: 250 Tests bestanden · 129982e1b
  - Beleg: befehl · `npm run quality:change`: Exit 0, „Kein sicherer neuer Befund“ · 129982e1b
  - Beleg: befehl · `gh run view 51798102963`: „Entwurf grün“ · 64486a380

## Comments

- 2026-12-20, angelegt aus dem Grilling (Spec D1 bis D11).

- 2026-12-20 · Übergabe an den Autopilot.

- 2026-12-24 · Wartet auf 01: D17 bis D21 erweitern das Dateiformat (Tickets ohne Feature, Freigabekriterien, Stand der Pipeline).

- 2026-12-24 · Runde 1 abgenommen: wartet nicht mehr auf 01. Dazu `criteria` und `follow_ups` (D23, D27).

- 2026-12-24 · gebaut in Welle 1 (Commits a62592719 bis 60459dc11), Prüfung am Ende. `check:push` und `quality:change` grün; `check:fast` zweimal mit je einem Zeitlimit in einem fremden Test (`SettingsPage.test.ts`, `FilePreview.test.ts`), beide einzeln grün.

- 2026-12-25 · Alle Kriterien auf 64486a380 belegt (CI-Lauf [51798102963](https://github.com/MichaelKayos/Minimap/actions/runs/51798102963) des Entwurfs-PR 284, „Entwurf grün“); in die Prüfspalte.
