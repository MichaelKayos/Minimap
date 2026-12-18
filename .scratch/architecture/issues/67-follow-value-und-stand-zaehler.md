---
stage: verify
---

# 67: `followValue`: ein Weg für „Anfangswert holen, dann folgen“

**Früher:** `technik/126`

**What to build:** „Anfangswert holen, dann den Ereignissen folgen“ ist in der Oberfläche auf vier Arten geschrieben, eine davon ohne Schutz. Ohne zugesicherte Reihenfolge zwischen Antwort und Ereignis kann dort ein alter Stand einen neueren überschreiben.

**Type:** task

**Blocked by:** 59

**Status:** resolved

Bezug: [Review](../../../docs/review/foundation-review.md), Abschnitt 4.4. Plan: [Fundament](../specs/fundament.md), Welle 3.

## Entwurf

- Die vier Arten: Schalter (`stores/sessions.ts:41-50`, `sidebar.ts:32-41`, `startup.ts:79-88`, `StartPage.vue:69`), `??=` (`setup/ProjectSetup.vue:30`), ohne Schutz (`stores/workflow.ts:446-458` viermal, `NewSessionCard.vue:49-52`), Anfrage vor dem Abonnieren (`stores/editing.ts:196-197`).
- `followValue(subscribe, request, apply)` neben `createApi` in `src/shared/contract/`: abonniert zuerst, fragt dann, verwirft die Antwort, wenn schon ein Ereignis kam, und gibt das Abmelden zurück.
- Stände, die als Ganzes kommen (Sessions, Board, Explorer-Ordner), tragen einen Zähler `revision`; `followValue` nimmt nur neuere an.
- Alle genannten Stellen nutzen den Helfer.

## Abnahmekriterien

- [x] Test: Antwort nach Ereignis wird verworfen; Ereignis mit älterer `revision` wird verworfen. (`tests/unit/shared/contract/follow-value.test.ts`)
- [x] Keine der genannten Stellen hat einen eigenen Schutz mehr.
- [x] `npm run check` grün. (Exit 0 mit `VITEST_MAX_WORKERS=1`; `npm run quality:change -- --base feature/fundament`: „No introduced issues in 11 changed files“.)

## Comments

- 2026-12-08, angelegt aus dem Review `docs/review/foundation-review.md`, Abschnitt 4.4.
- 2026-12-09, umgesetzt: `src/shared/contract/follow-value.ts` (`followValue(subscribe, request, apply, { revision?, onError? })`; `apply` bekommt als zweites Argument, ob der Stand als Ereignis kam). Genutzt in `stores/sessions.ts`, `sidebar.ts` (Breite, eingeklappt), `startup.ts`, `editing.ts`, `workflow.ts` (Ansicht, Konfiguration, Verknüpfungen, Vorlagen), `StartPage.vue` (Umgebungsliste; „Erneut versuchen“ meldet neu an), `ProjectSetup.vue`, `NewSessionCard.vue`. `stores/sessions.ts` `follow` ist nun synchron.
- Abweichung vom Entwurf: Der Zähler `revision` steht noch **nicht** in den Nutzlasten (Sessions sind ein `Session[]`, Board und Explorer-Ordner kommen aus Hauptprozess-Code, der dafür geändert werden müsste). `followValue` kann ihn über die Option `revision` schon auswerten (getestet); die Nutzlasten und ihre Erzeuger im Hauptprozess tragen ihn erst, wenn ein Folgeticket sie umstellt. Die Spalte `revision` der Kriterien ist damit nur für den Helfer erfüllt.
- Verhalten, das sich ändert: Ein Fehler beim Übernehmen der Antwort geht an `onError` (vorher je Stelle verschieden); `editing.ts` meldet den Fehler beim Lesen von „Automatisch speichern“ nicht (kein `onError`), wie bisher.
- Nicht geprüft: E2E und die gestartete App (Koordinator nach dem Merge); nur Linux.
- 2026-12-09, Review: Alle Kriterien halten. `npx vitest run tests/unit/shared/contract/follow-value.test.ts` grün (7 Tests, darunter Antwort nach Ereignis und ältere/gleiche `revision` verworfen); eslint der geänderten Dateien sauber; `npm run check:full` der Welle bei 4ebcace3 Exit 0 (467 Testdateien, E2E fake/real/sprache/englisch grün). An den im Entwurf genannten Stellen steht kein eigener Schutz mehr (`reported`, `heardChange`, `environmentsReported`, `??=`, ungeschützte Anfragen in `workflow.ts` und `NewSessionCard.vue`, Anfrage vor dem Abonnieren in `editing.ts`). Keine neuen eslint-disable/fallow-ignore, keine Tests geschwächt. Der Zähler `revision` in den Nutzlasten (Entwurf, nicht Kriterium) fehlt weiter und ist Gegenstand von [149](82-zaehler-revision-in-den-staenden.md). Hinweis: `ProjectSetup.vue` bietet den Dialog jetzt nur aus der Antwort an (`!fromEvent`); kommt vor ihr schon ein Statusereignis, entfällt das einmalige Angebot für dieses Öffnen (vorher wurde es mit der Antwort trotzdem geprüft). Randfall, kein Rücksendegrund.
