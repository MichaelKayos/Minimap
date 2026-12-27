---
stage: verify
---
# 110: Sperrliste für alte Ergebnisformen; `remoteFailure` über Valibot

**Früher:** `codebase-quality/82`

**What to build:** Sperrliste für alte Ergebnisformen; remoteFailure über Valibot.

**Type:** task

**Status:** ready-for-agent

Plan: [Politur](../specs/politur.md), Paket 3.6, Größe S, Modell `sonnet`. Belege im [Review](../../../docs/review/foundation-review-2.md).

## Entwurf

Bezug: Effect-Bewertung, Vorschlag A; `docs/architecture.md`, „Fehler und Ergebnisse“. **Was:** Ein Lint-Test listet die exportierten `*Result`-Typen, die nicht dem Muster folgen (Wert oder `{ reason }`, Aktionen `{ ok, … }` oder `{ ok: false, failure }`), mit Namen. Die Liste darf nur schrumpfen: Ein neuer Abweichler lässt den Test scheitern, ein umgebauter muss aus der Liste. `remoteFailure` (`src/shared/failure.ts`) liest die Fehlermeldung mit einem Valibot-Schema (`v.picklist(failureKinds)`) statt mit `typeof`-Prüfungen.

## Abnahmekriterien

- [x] Der Test nennt die heutigen Abweichler mit Namen (Zahl im Ticket) und scheitert bei einem neuen (Probe).
- [x] `remoteFailure` ohne Typprüfung von Hand; die vorhandenen Tests von `failure.ts` laufen unverändert grün.

## Comments

- 2026-12-10, angelegt aus dem Plan Politur, Welle 3.
- 2026-12-10, Umsetzung: `tests/lint/ergebnisformen.test.ts` (TypeScript-Compiler-API, sucht unter `src/`, keine Pfade) listet die 18 exportierten `*Result`-Typen, die nicht dem Muster folgen (Vereinigung mit `Refused<…>` oder `{ ok: true }`/`{ ok: false; failure: Failure }`); 6 von 24 folgen ihm (`ReadTextResult`, `WriteTextResult`, `UpdateResult`, `StartSessionResult`, `RenameSessionResult`, `ArchiveSessionResult`). Die Liste muss gleich der Menge der Abweichler sein: ein neuer Abweichler scheitert, ein umgebauter muss gestrichen werden. Probe: ein ausgedachtes `export type ProbeResult = { kind: 'x' } | { kind: 'y' }` unter `src/shared/` ließ den Test scheitern (`ProbeResult` als Überschuss), danach entfernt. `remoteFailure` liest mit `v.object({ kind: v.picklist(FAILURE_KINDS), message: v.string() })`; `isFailureKind` und die `typeof`-Prüfungen entfallen. Belege: `npx vitest run --project lint tests/lint/ergebnisformen.test.ts` grün, `npx vitest run --project node tests/unit/shared/failure` grün (8 Tests unverändert), `npm run typecheck` grün. Nicht geprüft: `npm run lint` (ESLint wurde vom Speicher beendet), `npm run check`. Hinweis: sessions/50 kann einen `*Result`-Typ ändern; beim Zusammenführen die Liste abgleichen (`ResumeSessionResult` ist Abweichler).
- 2026-12-10, Nach Review Welle 3: Das Schema eines `Failure` steht einmal, als `failureSchema` in `src/shared/failure.ts`; `failure` in `src/shared/contract/values.ts` ist `schemaOf<Failure>()(failureSchema)` (Richtung contract → shared/failure wie vorher, kein Zyklus). `FAILURE_KINDS` ist damit nur noch in `failure.ts` genutzt und nicht mehr exportiert (sonst meldet fallow einen ungenutzten Export). In `tests/lint/ergebnisformen.test.ts` den Fall `toHaveLength(18)` gestrichen, doppelt zu `toEqual(OLD_FORMS)`. `npx vitest run --project node tests/unit/shared`: 71 Dateien, 1018 Tests grün; `ergebnisformen.test.ts` grün.
- 2026-12-10, Ende Welle 3: `npm run check` grün (522 Testdateien), `test:e2e` grün, `quality:change` gegen PR 20 ohne neuen Befund, Standards- und Spec-Review durch, CI auf PR 20 grün. Alle Kriterien erfüllt, in die Prüfspalte.
