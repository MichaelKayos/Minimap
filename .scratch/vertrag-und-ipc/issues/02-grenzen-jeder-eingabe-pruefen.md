# 02: Grenzen jeder Eingabe im Vertrag prüfen

**What to build:** Ein Test läuft über alle Anfragen und Nachrichten des Vertrags und meldet jeden Text und jede Liste in einer Eingabe ohne Obergrenze; die gefundenen Lücken werden geschlossen.

**Type:** task

**Status:** needs-triage

## Befund

- `src/shared/contract/CLAUDE.md:12` verlangt: „Jede Eingabe hat Grenzen (`v.maxLength`, `v.maxItems` …)“. Kein Werkzeug prüft das; `tests/unit/shared/contract/channels.test.ts` prüft nur Kanalnamen.
- `src/shared/contract/worktrees.ts:37` (bis PR #49 in `git.ts`): `git.open-folder` nimmt `path: v.pipe(v.string(), v.minLength(1))`, ohne Obergrenze.
- `src/shared/contract/workflow-review.ts:102`: `workflow.begin-assignment` nimmt `hash: v.string()`, ohne jede Grenze.
- Der Router prüft Eingaben auch im ausgelieferten Build (`checked` in `src/main/ipc/router.ts:88-102`); eine fehlende Grenze lässt beliebig große Werte bis in den Handler. Heute fällt eine Lücke nur im Review auf.

## Abnahmekriterien

- [ ] Ein Unit-Test unter `tests/unit/shared/contract/` geht über `contractEntries` und meldet jede Eingabe, in der ein Text ohne `maxLength`, `length`, `regex`, `uuid`, Marke mit Grenze oder Auswahl steht, und jede Liste ohne `maxItems`.
  - Prüfung: standard · Der Test scheitert, wenn man in einer Eingabe die Grenze entfernt · manual
- [ ] Die gefundenen Stellen, mindestens `worktrees.ts:37` und `workflow-review.ts:102`, haben eine Grenze aus einer benannten Konstante.
  - Prüfung: standard · Der Test ist grün, die Grenzen stehen in den Schemas · manual
- [ ] Ausnahmen (etwa Daten für ein Terminal mit eigener Grenze im Handler) stehen in einer kurzen Liste im Test mit Grund.
  - Prüfung: standard · Jede Ausnahme hat einen Satz Begründung · manual
- [ ] `src/shared/contract/CLAUDE.md` nennt den Test als Werkzeug der Regel.
  - Prüfung: standard · Die Regel verweist auf den Test · manual

## Comments

- 2026-12-18: Verweise auf den gemergten Stand von PR #49 (94b02eb4a) nachgeführt; `git.open-folder` steht jetzt in `src/shared/contract/worktrees.ts`.
