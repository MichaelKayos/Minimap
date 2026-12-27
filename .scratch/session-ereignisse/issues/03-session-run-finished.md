---
stage: verify
---
# 03: `session.run-finished` für native Sessions

**What to build:** Ein neues Ereignis `session.run-finished` meldet, wie ein Lauf einer nativen Session ausging (`completed`, `interrupted`, `failed`, `unknown`), mit Kennung, Art, Anbieter und Umgebung, ohne Grund und ohne Zahlen.

**Type:** task

**Blocked by:** 02

**Status:** ready-for-agent

Plan: [spec.md](../spec.md), Q6, Q8, Q9.

## Abnahmekriterien

- [x] Der Katalog hat `session.run-finished` mit `{ sessionId, kind, provider?, environment?, result }`, `result` aus `completed`, `interrupted`, `failed`, `unknown`, und einem neutralen englischen Satz (etwa „A run of a session finished.“). Es geht an `window`, `extension-host`, `local` und ins Journal.
  - Prüfung: standard · Lint-Tests `ereignisse-des-kerns` (Name, Satz, Nutzlast ohne Text und Zahl) grün · manual
  - Beleg: `coreEvent('session.run-finished', 'A run of a session finished.', …)` in `src/shared/contract/events/session.ts` mit `RUN_RESULTS`; `clients` alle Arten (Vorgabe von `coreEvent`), Journal über den Sink. Lint-Tests `ereignisse-des-kerns` und `feste-texte` grün.
- [x] Es entsteht nur in `src/main/sessions/session-events.ts`; `ORIGINS` und die Tabelle „Woher“ in `docs/ereignisse.md` nennen die Stelle.
  - Prüfung: standard · Lint-Test grün · manual
  - Beleg: `finished` in `session-events.ts`; `ORIGINS` in `tests/lint/ereignisse-des-kerns.test.ts` und neue Zeile der Tabelle „Woher“; Lint-Test grün.
- [x] Jeder abgeschlossene Lauf einer nativen Session meldet genau einmal `session.run-finished` mit dem `result` aus `lastRun.result.kind`. Bei `failed` fehlt der Grund (`reason`); er bleibt im Stand der Session in der App lesbar (nicht über die Erweiterungs-API, siehe 06).
  - Prüfung: review · Unit-Test je Ergebnis; Review: kein Grund, keine Dauer, keine Token in der Nutzlast · manual
  - Beleg: `watchNative` meldet bei neuem `lastRun.runId` mit `result: lastRun.result.kind`. `native-session-events.test.ts`, Block „session.run-finished“: `completed`, `interrupted`, `failed` (Nutzlast ohne `reason`, Grund im Stand), `unknown`, zwei Läufe = zwei Meldungen.
- [x] Die Reihenfolge ist fest: zuerst `session.run-finished`, dann das `session.status-changed` des neuen Status (etwa `free`). Ein Lauf, der mit dem Ende der Session endet, meldet `session.run-finished` vor `session.ended`.
  - Prüfung: standard · Unit-Test der Reihenfolge, auch mit `connection-lost` während eines Laufs (`result: 'unknown'`, wenn der Anbieter nichts meldet) · manual
  - Beleg: Tests „completed: zuerst run-finished, dann der neue Status“, „ein Fehlschlag, der die Session beendet …“ und „connection-lost während eines Laufs: unknown, dann session.ended“.
- [x] Beim Laden des Registers und beim erneuten Anhängen meldet ein schon gespeicherter `lastRun` nichts.
  - Prüfung: standard · Unit-Test · manual
  - Beleg: Ausgangswert `run` ist `lastRun.runId` beim Erzeugen der Konversation; Test „das Register mit drei gespeicherten Sessions laden …“ (eine mit abgeschlossenem, eine mit beim Laden unklar beendetem Lauf): keine Meldung bei Laden und `resume`.
- [x] CLI-Sessions melden kein `session.run-finished`.
  - Prüfung: standard · Unit-Test der Quelle: Meldungen von `activity.ts` erzeugen keins · manual
  - Beleg: `cliChanged` kennt nur `status` und `ended`; `session-events.test.ts` „meldet nie session.run-finished …“.
- [x] Das Ereignis kommt über den echten Router an.
  - Prüfung: standard · `tests/unit/main/ipc/events-round-trip.test.ts` ergänzt · manual
  - Beleg: `events-round-trip.test.ts` „session.run-finished kommt über den echten Router vor dem Status …“ grün.
- [x] Doku: Katalog in `docs/ereignisse.md` neu erzeugt; `docs/breaking-changes.md` nennt das neue Ereignis (Weg: keiner nötig, es kommt nur etwas hinzu); Typenpaket neu geschrieben.
  - Prüfung: standard · `event-catalog-doc.test.ts` und `typenpaket.test.ts` grün · manual
  - Beleg: Katalog mit `MINIMAP_EVENTS_DOC=write` neu erzeugt, Typenpaket mit `MINIMAP_API_TYPES=write` (`events/index.d.ts`, `subscribe.d.ts`); Eintrag „Ergebnis eines Laufs als Ereignis“ in `docs/breaking-changes.md`; beide Tests grün.

E2E: keine, wie in 01 und 02.

## Comments

- 2026-12-18: Gebaut auf Branch `docs/native-ereignisse` im Lauf session-ereignisse, in derselben Beobachtung `watchNative` wie 02: Ein neuer `lastRun` (andere `runId`) heißt „Lauf zu Ende“, gemeldet vor dem Status. Das erfasst auch einen Lauf, der während des Wiederverbindens endet (Stand über `refresh`). `kind` im Schema bleibt `cli | native`, gemeldet wird nur `native`. Checks: Unit-Tests `tests/unit/main/{sessions,app,ipc,page,adapters/event-journal,adapters/extension-tools}`, `tests/unit/shared/{contract,sessions,extension-api}` grün (2886 Tests); `tsc -p tsconfig.node.json` ohne Fehler (außer den zwei `*.property.test.ts` ohne `fast-check`); oxlint, ESLint und oxfmt auf den geänderten Dateien sauber; Lint-Tests `ereignisse-des-kerns`, `typenpaket`, `feste-texte`, `grenzen`, `ergebnisformen`, `marken-an-raendern`, `kein-zustand-auf-modulebene` grün; `npm run quality:change -- --base 52213db23` ohne Befund. Nicht gelaufen: `npm run check` (Speicher), E2E (keine Journey).
- 2026-12-18: Review-Fixes: Die Zusage „der Grund bleibt über die API lesbar“ stimmte für Erweiterungen nicht: Native Sessions fehlen in `sessions.list` und `sessions.status`. Kriterium, `docs/breaking-changes.md`, `docs/ereignisse.md`, `docs/erweiterungs-api.md` und Spec Q6 korrigiert (Grund bleibt nur in der App); die Lücke steht als [06](06-native-sessions-in-der-erweiterungs-api.md) im Backlog. Nach dem Abbau kein `session.run-finished` mehr aus einer späten Antwort. Checks: Unit-Tests `tests/unit/main/{sessions,app,ipc,adapters/event-journal,adapters/extension-tools}`, `tests/unit/shared/{contract,sessions,extension-api}` grün (2810 Tests, 5 übersprungen); `tsc -p tsconfig.node.json` ohne Fehler; oxlint, ESLint und oxfmt auf den geänderten Dateien sauber; Lint-Tests `ereignisse-des-kerns`, `typenpaket`, `feste-texte`, `grenzen`, `ergebnisformen`, `marken-an-raendern`, `kein-zustand-auf-modulebene` grün; `npm run quality:change -- --base 52213db23` ohne neuen Befund. Nicht gelaufen: `npm run check`, E2E.

- 2026-12-18: CI grün auf dem Entwurf von PR #116 (Lauf 50371027588: Unit-Tests 3/3, ESLint, Coverage und fallow, E2E Linux 3/3, Build). In die Prüfspalte; von Hand prüfen: Ticket 05 (`claude agents` gegen `claude -p`).
