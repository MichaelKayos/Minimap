# 01: Tests für reine Logik ohne Test (Arbeitspaket 0.4)

**Früher:** `technik/09`, davor `architektur/05`

**What to build:** Unit-Tests für `continuations.ts`, `claude-settings.ts`, `recent-environments.ts`, `new-session-choices.ts` sowie `track` und die Fehlerzählung in `activity.ts`. Die Fälle kommen aus den Kommentaren im Code: Sie beschreiben, was schon einmal schiefging. Am Code selbst ändert sich nichts. Befund E3 im [Review](../../../docs/review/review.md). Bezug: [Plan](../../../docs/review/spec.md), Phase 0, Arbeitspaket 0.4.

**Blocked by:** None (can start immediately)

**Status:** resolved

- [x] `sessions/continuations.ts` hat Tests für die Fälle, die seine Kommentare nennen
- [x] `claude-settings.ts` hat Tests für die Fälle, die seine Kommentare nennen
- [x] `recent-environments.ts` hat Tests für die Fälle, die seine Kommentare nennen
- [x] `new-session-choices.ts` hat Tests für die Fälle, die seine Kommentare nennen
- [x] `track` und die Fehlerzählung in `sessions/activity.ts` haben Tests für die Fälle, die ihre Kommentare nennen

## Comments
- **Umgesetzt (3. Dezember 2026).** Neue Dateien `continuations.test.ts` (9 Fälle), `claude-settings.test.ts` (31), `recent-environments.test.ts` (7), `new-session-choices.test.ts` (9); `activity.test.ts` um 15 Fälle erweitert. Am Code hat sich nichts geändert.
- `track` ist nicht exportiert. Die Tests prüfen es über `watchActivity` mit einem falschen `runClaude` und falscher Uhr, ebenso die Fehlerzählung. Dateien liegen in temporären Ordnern, nicht im echten `~/.claude`.
- **Geprüft, dass die Tests etwas fangen:** Für jede Regel aus den Kommentaren wurde der Code vorübergehend verändert (zum Beispiel ohne die Prüfung auf eine wieder laufende alte ID, ohne Datumsendung im Modelnamen, ohne `failures = 0`, ohne Rückfall auf den gemerkten Modus bei `bypassPermissions`). 29 solcher Änderungen, jede machte mindestens einen Test rot.
- `npm run typecheck` und `npm run lint` grün. `npm test`: 409 bestanden, 11 übersprungen; `file-list.test.ts` scheitert hier wie zuvor an `EPERM: symlink`.
