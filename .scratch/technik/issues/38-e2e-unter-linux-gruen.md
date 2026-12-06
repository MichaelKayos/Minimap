# 38: E2E unter Linux grün

**What to build:** Alle Stufen von `npm run test:e2e` laufen unter Linux grün, und die Fälle für Tasten und Zwischenablage, die heute nur unter Windows laufen, laufen auch unter Linux, wo Linux denselben Weg nimmt.

**Type:** task

**Status:** ready-for-agent

## Herkunft

Laut `../../workflow-board/issues/09-integrierte-abloeufe-pruefen.md` scheitern unter Linux in der Stufe `fake` drei Fälle, die auf `main` genauso scheitern:

- „zeigt die Farben aus claude attach …“ erwartet außerhalb von Windows die Schrift Menlo. Unter Linux nimmt die App die mitgelieferte Cascadia Mono (`src/renderer/src/terminal-look.ts`), der Fall prüft also das Falsche (`tests/e2e/minimap.e2e.mjs`, Zweig `else` nach `isWindows`).
- „zeigt das Terminal erst, wenn sein Bild steht …“. Unter Windows scheitert derselbe Fall an den Start-Schritten: [terminal/22](../../terminal/issues/22-e2e-terminal-bild-findet-start-schritte-nicht.md). Hat er unter Linux dieselbe Ursache, wird er dort behoben.
- „protokolliert Fehler der Oberfläche … (Feinschliff 19)“

Danach bricht der Gesamtlauf ab. Linux nutzt außerdem dieselbe Tastenbehandlung wie Windows (`terminal-keys.ts`, Bild mit Strg+V statt Alt+V), die Fälle dazu laufen aber nur mit `isWindows`.

## Abnahmekriterien

- [ ] Der Farbfall erwartet unter Linux Cascadia Mono und ist grün
- [ ] Die beiden anderen Fälle sind unter Linux grün; war ein Fehler in der App, steht er unter „Comments“ und hat einen Test
- [ ] Fälle für Tasten und Zwischenablage, die heute an `isWindows` hängen, laufen unter Linux mit, wo die App dort denselben Weg nimmt; Ausnahmen mit Grund unter „Comments“
- [ ] `npm run test:e2e` unter Linux: alle Stufen dreimal hintereinander grün, ohne bestehende Fälle für macOS und Windows zu ändern

## Comments
