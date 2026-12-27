---
stage: verify
---
# 01: Gemeinsame Quelle `session-events.ts`, `kind` und neutrale Sätze

**What to build:** Alle `session.*` entstehen in `src/main/sessions/session-events.ts`; `activity.ts` gibt seine Änderungen dorthin, statt selbst zu veröffentlichen. Die Nutzlasten bekommen `kind`, `provider` und (für CLI-Sessions aus `cwd`) `environment`, die Sätze des Katalogs werden neutral, und Doku, ADR und Typenpaket ziehen nach.

**Type:** task

**Status:** ready-for-agent

Plan: [spec.md](../spec.md), Q1, Q2, Q3, Q8, Q9. [ADR 0027](../../../docs/adr/0027-ereignisse-als-typisierter-strom-mit-journal.md) mit Nachtrag vom 18. Dezember 2026.

## Abnahmekriterien

- [x] `src/main/sessions/session-events.ts` ist die einzige Stelle, die `session.status-changed` und `session.ended` über `EventSink.publish` veröffentlicht. `activity.ts` ruft den Sink nicht mehr auf, sondern gibt jede Änderung aus `sessionChanges` an die Quelle; die Regeln von heute (nicht bei der ersten Abfrage, nicht nach einer Pause, nichts nach `dispose`) bleiben.
  - Prüfung: standard · Unit-Test der Quelle mit einem Fake des Sinks; bestehende Tests von `activity.ts` und `sessions-events.test.ts` bleiben grün · manual
  - Beleg: `createSessionEvents` in `src/main/sessions/session-events.ts`; `report` in `activity.ts` ruft `cliChanged` statt `publish`. `tests/unit/main/sessions/session-events.test.ts` (Fake-Sink `recordingEvents`), `activity-events.test.ts` und `sessions-events.test.ts` grün; Lint `ereignisse-des-kerns` findet `.publish('session.*'` nur dort.
- [x] `ORIGINS` in `tests/lint/ereignisse-des-kerns.test.ts` nennt für beide `session.*` `src/main/sessions/session-events.ts`; dieselbe Zeile steht in der Tabelle „Woher jedes Ereignis kommt“ in `docs/ereignisse.md` und in `docs/architecture.md`, wo sie die Tabelle nennt.
  - Prüfung: standard · Lint-Test grün; Tabelle und `ORIGINS` stimmen überein · manual
  - Beleg: `ORIGINS` nennt `src/main/sessions/session-events.ts`; Tabelle „Woher“ in `docs/ereignisse.md` und Abschnitt „Ereigniskatalog des Kerns“ in `docs/architecture.md` nachgezogen; Lint-Test grün.
- [x] Im Katalog (`src/shared/contract/events/session.ts`) tragen beide Ereignisse das Pflichtfeld `kind: 'cli' | 'native'` und das optionale `provider` (eine Marke für die Kennung des Anbieters; die vorhandene `NativeProviderId` aus `native-values.ts` wiederverwenden, wenn ihr Schema in den Katalog passt). CLI-Sessions melden `kind: 'cli'` und `provider: 'claude'`.
  - Prüfung: standard · Unit-Test der Quelle: jede CLI-Meldung hat `kind: 'cli'` und `provider: 'claude'`; Lint-Regel der Nutzlast grün · manual
  - Beleg: `origin` in `src/shared/contract/events/session.ts` (`kind: v.picklist(['cli','native'])`, `provider: v.optional(providerId)` aus `native-values.ts`); `CLI_PROVIDER` in `session-events.ts`; Unit-Test der Quelle prüft `kind: 'cli'`, `provider: 'claude'` je Meldung; Regel der Nutzlast grün.
- [x] `session.status-changed` trägt optional `environment` (Schema `environment` aus `src/shared/contract/events/define.ts`, wie `ticket.*` und `files.changed`) und optional `parent` (`SessionId`). Für CLI-Sessions folgt `environment` aus `cwd` nach derselben Regel wie die Liste der Sessions (`isSessionInside`/`worktreeRootsOf`): Die offene Umgebung, in deren Ordner oder Worktree `cwd` liegt; ohne `cwd` oder außerhalb jeder offenen Umgebung fehlt das Feld. `parent` bleibt bei CLI-Sessions leer.
  - Prüfung: review · Unit-Tests: `cwd` im Ordner, in einem Worktree, außerhalb, fehlend; dieselbe Hilfe wie die Liste der Sessions, keine zweite Regel · manual
  - Beleg: `environmentOfCwd` in `src/main/sessions/session-list.ts` nutzt dieselbe Hilfe `cwdInside` wie `isSessionInside` (Ordner, Worktrees, entfernte Worktrees); Quelle fragt die offenen Fenster (`registry.environmentPages()` in `sessions.ts`). Tests: Ordner, Worktree, außerhalb, fehlend (`session-events.test.ts`, `session-list.test.ts`); `parent` bleibt leer.
- [x] Die Sätze beider Ereignisse sind neutral und englisch und nennen Claude Code nicht (etwa „A session has a different status.“ und „A session no longer runs.“).
  - Prüfung: standard · Regel der Sprache in `ereignisse-des-kerns` grün; `event-catalog-doc.test.ts` grün · manual
  - Beleg: „A session has a different status.“ und „A session no longer runs.“; `ereignisse-des-kerns` und `event-catalog-doc.test.ts` grün.
- [x] Alte Zeilen des Journals mit `session.*` ohne `kind` fallen beim Nachlesen nicht weg: `parseJournalLine` liest sie als `kind: 'cli'` (vorher gab es nur CLI-Sessions). Neue Zeilen ohne `kind` schreibt der Sink nicht.
  - Prüfung: critical · Unit-Test mit einer Zeile im Format vom 17. Dezember 2026 (als Fixture unter `fixtures/`), `events.since` liefert sie mit `kind: 'cli'`; Review: Ereignisse fallen nie still weg (ADR 0027) · manual
  - Beleg: `withSessionKind` in `src/main/adapters/event-journal/read.ts`; Fixture `fixtures/session-ereignisse/journal-ohne-kind/2026-12-17.jsonl`, Test in `journal.test.ts`: `since` liefert die Zeilen mit `kind: 'cli'`, eine Zeile mit fremdem `kind` fällt weg. Der Sink prüft jede Nutzlast gegen den Katalog (`kind` Pflicht), schreibt also keine neue Zeile ohne `kind`.
- [x] Die Ereignisse kommen über den echten Router mit der neuen Nutzlast bei einem Abonnenten an.
  - Prüfung: standard · `tests/unit/main/ipc/events-round-trip.test.ts` um einen Fall mit `kind`, `provider` und `environment` ergänzt · manual
  - Beleg: neuer Fall in `tests/unit/main/ipc/events-round-trip.test.ts` mit `createSessionEvents` am echten Sink: Nutzlast mit `kind`, `provider`, `environment` kommt an.
- [x] `docs/ereignisse.md`: Katalog neu erzeugt (neue Sätze, Felder), Tabelle „Woher“ mit der neuen Stelle und dem Satz, dass die Quelle Meldungen der Abfrage (`activity.ts`) und der nativen Sessions zusammenführt.
  - Prüfung: standard · `event-catalog-doc.test.ts` grün · manual
  - Beleg: Katalog neu erzeugt (`MINIMAP_EVENTS_DOC=write … tests/unit/main/ipc/event-catalog-doc.test.ts`), Tabelle „Woher“ mit der Quelle und dem Satz zum Zusammenführen; Abschnitt „Lesen“ nennt alte Zeilen ohne `kind`.
- [x] `docs/breaking-changes.md` hat einen Eintrag „Session-Ereignisse für jede Art von Session“ (session-ereignisse/01, Datum): neue Felder `kind`, `provider`, `environment`, `parent`, neue Sätze, Lesen alter Zeilen als `cli`, Weg für bestehende Erweiterungen und Leser des Journals (wer nur CLI-Sessions will, filtert nach `kind`).
  - Prüfung: review · Eintrag im Stil der anderen, mit Weg für bestehende Leser · manual
  - Beleg: Eintrag „Session-Ereignisse für jede Art von Session“ (session-ereignisse/01, Stand 18. Dezember 2026) im Abschnitt Erweiterungs-API, mit Weg für Erweiterungen und Leser des Journals.
- [x] Das Typenpaket `packages/extension-api/` ist neu geschrieben und kennt die neuen Felder.
  - Prüfung: standard · `tests/lint/typenpaket.test.ts` grün · manual
  - Beleg: `packages/extension-api/types/shared/contract/events/index.d.ts` neu geschrieben; `typenpaket.test.ts` grün.
- [x] `docs/adr/0027-…` hat den Nachtrag vom 18. Dezember 2026 (steht seit diesem Ticket; beim Bau prüfen, dass er zum Gebauten passt, sonst ergänzen, nicht umschreiben).
  - Prüfung: review · Nachtrag und Code widersprechen sich nicht · manual
  - Beleg: Nachtrag vom 18. Dezember 2026 gelesen; passt zum Gebauten (eine Stelle, `kind` Pflicht, alte Zeilen als `cli`). Die Regel zur nativen Seite (`claudeIds()`) baut 02.

E2E: keine neue Journey oder Eigenschaft. Ereignisse haben keinen Auslöser durch den Nutzer und kein sichtbares Ergebnis; der Weg über den echten Router ist im Round-Trip-Test belegt, die Regeln in den Lint-Tests (`docs/e2e-teststrategie.md`, „Was keine Journey ist“).

## Comments

- 2026-12-18: Gebaut in 0db6e1247 und 91c39bfde (Branch `docs/native-ereignisse`), gebaut im Lauf session-ereignisse, Prüfung am Ende. Checks: Unit-Tests `tests/unit/main/sessions`, `tests/unit/main/ipc`, `tests/unit/main/page`, `tests/unit/main/adapters/event-journal`, `tests/unit/main/adapters/extension-tools`, `tests/unit/main/app`, `tests/unit/shared/{contract,sessions,extension-api}` grün (2867 Tests); `tsc -p tsconfig.node.json` ohne Fehler, Testdateien des Web-Projekts über eine temporäre tsconfig ohne Fehler; oxlint, ESLint und oxfmt auf den geänderten Dateien sauber; Lint-Tests `ereignisse-des-kerns`, `typenpaket`, `feste-texte`, `grenzen`, `ergebnisformen`, `marken-an-raendern` grün; `npm run quality:change -- --base 52213db23` ohne Befund. Nicht gelaufen: `npm run check` (Speicher), E2E (keine Journey, siehe oben).
- 2026-12-18: Review-Fixes: `environmentOfCwd` nimmt bei verschachtelten Umgebungen die tiefste statt der ersten in Fensterreihenfolge (Test, `docs/ereignisse.md`); Importkreis `activity.ts → session-events.ts → session-list.ts → activity.ts` aufgelöst (schlichter Rückruftyp für `cliChanged`); Kommentare in `session-events.ts` (Kopf nennt `session.run-finished`, Kommentar zu fehlenden Feldern); Rezept `docs/howto/anfrage-oder-ereignis.md`: `session.*` nur über `SessionEventSource`. Checks: Unit-Tests `tests/unit/main/{sessions,app,ipc,adapters/event-journal,adapters/extension-tools}`, `tests/unit/shared/{contract,sessions,extension-api}` grün (2810 Tests, 5 übersprungen); `tsc -p tsconfig.node.json` ohne Fehler; oxlint, ESLint und oxfmt auf den geänderten Dateien sauber; Lint-Tests `ereignisse-des-kerns`, `typenpaket`, `feste-texte`, `grenzen`, `ergebnisformen`, `marken-an-raendern`, `kein-zustand-auf-modulebene` grün; `npm run quality:change -- --base 52213db23` ohne neuen Befund. Nicht gelaufen: `npm run check`, E2E.

- 2026-12-18: CI grün auf dem Entwurf von PR #116 (Lauf 50371027588: Unit-Tests 3/3, ESLint, Coverage und fallow, E2E Linux 3/3, Build). In die Prüfspalte; von Hand prüfen: Ticket 05 (`claude agents` gegen `claude -p`).
