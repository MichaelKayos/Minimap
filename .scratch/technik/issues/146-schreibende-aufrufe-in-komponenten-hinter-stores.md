---
stage: build
---
# 146: Schreibende Aufrufe in Komponenten hinter Stores

**What to build:** Die Lint-Regel aus `138` führt acht Einträge des Vertrags als vorläufige Ausnahmen (`componentApiTemporary` in `eslint.config.js`): Komponenten rufen sie noch direkt und ändern damit Daten am Backend. Sie gehen hinter Stores, die Ausnahmen werden gestrichen.

**Type:** task

**Status:** ready-for-agent

Bezug: [138](138-aenderungen-nur-ueber-stores.md), Abschnitt "Nacharbeit". Plan: [Fundament](../specs/fundament.md), Welle 4.

## Entwurf

- Die Stellen: `preview.save` (`FilePreview.vue:86`), `canvas.save` (`canvas/CanvasView.vue:114`), `setup.run` (`setup/SetupDialog.vue:138`), `setup.markOffered` und `setup.dismissHint` (`setup/ProjectSetup.vue:40,45`), `environments.forget` und `environments.restore` (`StartPage.vue:146,163`), `newSession.resetChoices` (`NewSessionDialog.vue:134`).
- Wie bei `138`: Die Store-Methode reicht Argumente und Antwort unverändert durch; Deutung und Fehlertexte bleiben in der Komponente. Vorhandene Stores nutzen, wo der Bereich einen hat (`stores/new-session.ts`, `stores/workflow.ts` als Vorbild); für Einrichtung und Umgebungen neue Stores nur, wenn kein passender da ist.
- `componentApiTemporary` in `eslint.config.js` und `temporary` in `tests/lint/komponenten-ohne-schreiben.test.ts` verlieren je einen Eintrag; am Ende ist `componentApiTemporary` weg.
- Komponententests, die `api.…` dieser Einträge mocken, mocken danach den Store oder weiter `api` (der Store ruft es).

## Abnahmekriterien

- [ ] Keiner der acht Aufrufe steht noch in `src/renderer/src/components/**`; sie gehen über Stores.
- [ ] `componentApiTemporary` und `temporary` im Lint-Test sind gestrichen, `npx eslint` meldet nichts.
- [ ] Verhalten unverändert: die berührten Komponententests laufen ohne inhaltliche Änderung.
- [ ] `npm run check` grün.
- [ ] Probe: Ein ändernder Aufruf in einer Komponente, auch über ein Composable, scheitert am Lint (`tests/lint/komponenten-ohne-schreiben.test.ts`).

## Comments

- 2026-12-09, angelegt aus der Nacharbeit zu `138` (Review, Kriterium 2).
- 2026-12-10, Plan Politur, Welle 4, Paket 4.9 (Größe S, Modell `sonnet`, blockiert von [workflow-board/55](../../workflow-board/issues/55-workflow-store-teilen.md)): Die acht Einträge in `componentApiTemporary` (`preview.save`, `canvas.save`, `setup.run`, `setup.markOffered`, `setup.dismissHint`, `environments.forget`, `environments.restore`, `newSession.resetChoices`) gehen hinter Stores, danach wird die Liste gelöscht. Komponenten rufen nur Einträge mit `reads: true` (entschieden am 10. Dezember 2026, keine zweite Liste). Zusätzliche Kriterien aus dem Plan: `componentApiTemporary` ist leer und gelöscht; Probe: Ein ändernder Aufruf in einer Komponente, auch über ein Composable, scheitert am Lint (`tests/lint/komponenten-ohne-schreiben.test.ts`).
