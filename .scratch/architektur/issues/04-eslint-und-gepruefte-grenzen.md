# 04: ESLint und geprüfte Grenzen (Arbeitspaket 0.3)

**What to build:** typescript-eslint, eslint-plugin-vue und ein Werkzeug für Importregeln (dependency-cruiser oder eslint-plugin-boundaries). Die Regeln aus Abschnitt 2.1 des [Plans](../../../docs/review/spec.md) gelten sofort. Heutige Verstöße stehen in einer Ausnahmeliste, die nur kürzer werden darf. Befunde E2 und A4 im [Review](../../../docs/review/review.md). Bezug: Plan, Phase 0, Arbeitspaket 0.3.

Die Regeln:

- `shared` importiert nichts aus `main`, `preload` oder `renderer`.
- `features` importieren `ports` und `shared`, nie `adapters`, nie `electron`, nie `node-pty`.
- `adapters` importieren `ports` und `shared`, nie `features`.
- Nur `app/` kennt alles und setzt es zusammen. Nur dort steht `process.platform`.
- In der Oberfläche greift nur der API-Zugang auf `window.minimap` zu.
- Eine Funktion importiert von einer anderen nur deren `index.ts`.

**Blocked by:** [02](02-ci-bei-push-und-pull-request.md) (für den Lauf in CI)

**Status:** ready-for-agent

- [ ] `npm run lint` läuft lokal ohne Fehler und in CI
- [ ] Die Regeln aus 2.1 sind eingerichtet; heutige Verstöße stehen in einer Ausnahmeliste
- [ ] Ein neuer Import von `electron` in einer Funktion schlägt fehl

## Comments

- Die Ordner `features`, `ports`, `adapters` und `app` gibt es noch nicht. Die Regeln müssen so geschrieben sein, dass sie greifen, sobald Dateien dorthin ziehen.
