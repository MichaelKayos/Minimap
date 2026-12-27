---
stage: verify
---
# 02: Native Sessions melden Status und Ende

**What to build:** Native Sessions (Claude über `claude -p --session-id`, Codex) melden jede Änderung von `nativeStatus` sofort als `session.status-changed` und ihr Ende als `session.ended`, mit `kind: 'native'`, Anbieter, Umgebung und Elternsession, über die gemeinsame Quelle `session-events.ts`; dieselbe Session kommt nie zusätzlich von der CLI-Seite.

**Type:** task

**Blocked by:** 01

**Status:** ready-for-agent

Plan: [spec.md](../spec.md), Q4, Q5, Q7, Q8, Q11.

## Abnahmekriterien

- [x] Jede Änderung von `nativeStatus` einer nativen Session meldet sofort `session.status-changed` mit dem neuen Status, ohne Entprellen. Zwei gleiche Werte nacheinander melden nichts. Das gilt für alle Wege, die den Stand ändern: `advance` und `refresh` in `native-conversation.ts` (Wiederverbinden setzt `control: 'reconnecting'` über `refresh`).
  - Prüfung: standard · Unit-Test mit einer Folge von Anbieterereignissen (`started`, `requested`, `resolved`, `completed`): genau eine Meldung je Wechsel, keine bei gleichem Status · manual
  - Beleg: `watchNative` in `src/main/sessions/session-events.ts` vergleicht `nativeStatus` mit dem letzten Wert; `nativeEvents` (`native-events.ts`) ruft `changed()` in `publish` (Ende von `advance`) und in `refresh`. `native-session-events.test.ts` „started, requested, resolved, completed“: `free, running, needs-you, running, free`.
- [x] `interrupting` und `reconnecting` melden `running`, wie `nativeStatus`; ein Wechsel `running` → `reconnecting` → `running` meldet nichts.
  - Prüfung: standard · Unit-Test über Unterbrechen und Wiederverbinden · manual
  - Beleg: `native-session-events.test.ts` „Unterbrechen …“ (`free, running, free`) und „Wiederverbinden …“ (`free, running`, mit `provider.recover`); `session-events.test.ts` „reconnecting und interrupting zählen als running“.
- [x] Schließen und Ende einer nativen Session (`closed`, `connection-lost`, also auch mit unklarem Ausgang) melden genau einmal `session.ended` mit `kind: 'native'`. Wird sie fortgesetzt, meldet sie sich mit `session.status-changed` zurück.
  - Prüfung: standard · Unit-Test: Ende, Fortsetzen, neuer Status; kein zweites `session.ended` für dasselbe Ende · manual
  - Beleg: `native-session-events.test.ts` „Schließen meldet genau einmal session.ended, Fortsetzen …“ (`free, ended, free, running`, zweites `close` meldet nichts) und „Verbindung verloren ohne Wiederanbindung …“ (zwei `connection-lost`, ein `ended`).
- [x] Die Nutzlast trägt `kind: 'native'`, `provider` aus `snapshot.providerId` (`claude`, `codex`), `environment` aus `entry.environment` und bei Subsessions `parent` aus `parentLink.sessionId`. Ohne `parentLink` fehlt `parent`.
  - Prüfung: review · Unit-Test je Feld, mit einer Subsession (`task`) und einer ohne Elternsession; Review: nur Kennungen, keine Texte aus dem Lauf · manual
  - Beleg: Nutzlast in `watchNative`: `sessionId`, `kind`, `provider` (`state.providerId`), `status`, `environment` (`entry.environment`), `parent` nur mit `parentLink`. Tests: erste Meldung ohne `parent` und Subsession über `openLinked` mit `parent` (`native-session-events.test.ts`); Codex mit `parent` in `events-round-trip.test.ts`. Nur Kennungen und Picklisten (Lint `ereignisse-des-kerns` grün).
- [x] Die gemeinsame Quelle übergeht auf der CLI-Seite jede Kennung, die zum Register der nativen Sessions gehört (`claudeIds()` in `native-sessions.ts`); für sie zählt nur die native Seite. Sessions der Erweiterungen (gestartet über `extension-api.start-session`) meldet sie weiter von der CLI-Seite.
  - Prüfung: critical · Unit-Test mit einer nativen Kennung, die in beiden Quellen steht: nur Meldungen mit `kind: 'native'`; zweiter Fall: Session einer Erweiterung kommt mit `kind: 'cli'`; Review gegen das Ergebnis von [05](05-live-check-claude-agents-und-claude-p.md) · manual
  - Beleg: `cliIgnores` in `createSessionEvents`, verdrahtet mit `nativeClaudeIds` in `sessions.ts`. `session-events.test.ts` „eine native Kennung, die auch die Abfrage listet …“ (nur `kind: 'native'`) und „die Session einer Erweiterung …“ (`kind: 'cli'`); `sessions-events.test.ts` „eine native Kennung, die claude agents auch listet …“ über die echte Abfrage. Ohne den Filter schlagen beide fehl (geprüft). Review gegen 05 offen: 05 ist noch nicht gemacht; die Regel gilt in beiden Fällen.
- [x] Beim Start der App, beim Laden des Registers und beim erneuten Anhängen an eine gespeicherte Session meldet die Quelle nichts, nur echte Wechsel danach (wie die CLI-Seite: nicht bei der ersten Abfrage).
  - Prüfung: standard · Unit-Test: Register mit drei Sessions laden, keine Meldung; danach ein Wechsel, eine Meldung · manual
  - Beleg: Ausgangspunkt ist der Stand beim Erzeugen der Konversation (nach `restored`); `native-session-events.test.ts` „das Register mit drei gespeicherten Sessions laden …“: Laden, `list` und `resume` einer freien Session melden nichts, der Start danach meldet `running`. Eine neu geöffnete Session meldet ihren ersten Status (`announce` in `register`), siehe Kommentar.
- [x] Die Meldungen kommen über den echten Router an.
  - Prüfung: standard · `tests/unit/main/ipc/events-round-trip.test.ts` um einen nativen Fall ergänzt · manual
  - Beleg: `events-round-trip.test.ts` „native Sessions melden über dieselbe Quelle …“ grün.
- [x] `docs/ereignisse.md` (Tabelle „Woher“, Spalte „Wann“) nennt die native Seite; `docs/breaking-changes.md` ergänzt den Eintrag aus 01 um „native Sessions melden jetzt auch“.
  - Prüfung: standard · `event-catalog-doc.test.ts` grün; Eintrag gelesen · manual
  - Beleg: Zeilen `session.status-changed` und `session.ended` der Tabelle „Woher“ nennen die native Seite; Nachtrag im Eintrag von 01 in `docs/breaking-changes.md`; `event-catalog-doc.test.ts` grün.

E2E: keine neue Journey oder Eigenschaft, aus demselben Grund wie in 01: kein Auslöser durch den Nutzer und kein sichtbares Ergebnis. Die Folge der Anbieterereignisse lässt sich im Unit-Test mit dem Fake des Anbieters genauer steuern als in Electron.

## Comments

- 2026-12-18: Gebaut auf Branch `docs/native-ereignisse` im Lauf session-ereignisse. Auslöser: jeder neue Stand über `advance` und `refresh` (in `native-events.ts`), dazu `announce` beim Öffnen einer neuen Session (auch Subsessions): Entscheidung, damit ein Abonnent eine neue native Session und ihre Elternsession ohne Nachfrage sieht, wie die CLI-Seite eine neu gelistete Session meldet. Laden des Registers meldet nichts, auch nicht für eine beim Laden als unklar beendete Session (`restored`); wird sie danach fortgesetzt, kommt `free`. Checks: Unit-Tests `tests/unit/main/{sessions,app,ipc,adapters/event-journal,adapters/extension-tools}`, `tests/unit/shared/{contract,sessions}` grün (2656 Tests); `tsc -p tsconfig.node.json` ohne Fehler (außer den zwei `*.property.test.ts` ohne `fast-check`); oxlint, ESLint und oxfmt auf den geänderten Dateien sauber; Lint-Tests `ereignisse-des-kerns`, `typenpaket`, `feste-texte`, `grenzen`, `ergebnisformen`, `marken-an-raendern`, `kein-zustand-auf-modulebene` grün; `npm run quality:change -- --base 52213db23` ohne Befund. Nicht gelaufen: `npm run check` (Speicher), E2E (keine Journey).
- 2026-12-18: Review-Fixes: Scheitert das Speichern einer neuen Session, kommt kein Ereignis mehr (vorher ein `session.ended` ohne Ankündigung; die Beobachtung bleibt still bis `announce`); nach `dispose` meldet eine Session nichts mehr, auch keine späte Antwort `connection-lost` auf `interrupt`; beides mit Test. Doku: Laden des Registers meldet nichts, Fortsetzen den neuen Status; eine beim Absturz laufende Session endet beim Laden still; `watchNative` steht in `session-events.ts`. Ein Typ `Pick<SessionEventSource, 'watchNative'>` überall; `createNativeSessions` nimmt Index, Inventar und Quelle als Optionen am Ende (`createNativeConversation` bleibt positional, Datei voll). Checks: Unit-Tests `tests/unit/main/{sessions,app,ipc,adapters/event-journal,adapters/extension-tools}`, `tests/unit/shared/{contract,sessions,extension-api}` grün (2810 Tests, 5 übersprungen); `tsc -p tsconfig.node.json` ohne Fehler; oxlint, ESLint und oxfmt auf den geänderten Dateien sauber; Lint-Tests `ereignisse-des-kerns`, `typenpaket`, `feste-texte`, `grenzen`, `ergebnisformen`, `marken-an-raendern`, `kein-zustand-auf-modulebene` grün; `npm run quality:change -- --base 52213db23` ohne neuen Befund. Nicht gelaufen: `npm run check`, E2E.

- 2026-12-18: CI grün auf dem Entwurf von PR #116 (Lauf 50371027588: Unit-Tests 3/3, ESLint, Coverage und fallow, E2E Linux 3/3, Build). In die Prüfspalte; von Hand prüfen: Ticket 05 (`claude agents` gegen `claude -p`).
