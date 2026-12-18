# 01: ESLint und geprüfte Grenzen (Arbeitspaket 0.3)

**Früher:** `technik/08`, davor `architektur/04`

**What to build:** typescript-eslint, eslint-plugin-vue und ein Werkzeug für Importregeln (dependency-cruiser oder eslint-plugin-boundaries). Die Regeln aus Abschnitt 2.1 des [Plans](../../../docs/review/spec.md) gelten sofort. Heutige Verstöße stehen in einer Ausnahmeliste, die nur kürzer werden darf. Befunde E2 und A4 im [Review](../../../docs/review/review.md). Bezug: Plan, Phase 0, Arbeitspaket 0.3.

Die Regeln:

- `shared` importiert nichts aus `main`, `preload` oder `renderer`.
- `features` importieren `ports` und `shared`, nie `adapters`, nie `electron`, nie `node-pty`.
- `adapters` importieren `ports` und `shared`, nie `features`.
- Nur `app/` kennt alles und setzt es zusammen. Nur dort steht `process.platform`.
- In der Oberfläche greift nur der API-Zugang auf `window.minimap` zu.
- Eine Funktion importiert von einer anderen nur deren `index.ts`.

**Blocked by:** [infrastructure/03](../../infrastructure/issues/03-ci-bei-push-und-pull-request.md) (für den Lauf in CI)

**Status:** ready-for-human — Luis: wie in [06](../../infrastructure/issues/03-ci-bei-push-und-pull-request.md) den Besitzer des Repositorys bitten, Actions freizuschalten; dann läuft `npm run lint` auch in CI.

- [ ] `npm run lint` läuft lokal ohne Fehler und in CI
- [x] Die Regeln aus 2.1 sind eingerichtet; heutige Verstöße stehen in einer Ausnahmeliste
- [x] Ein neuer Import von `electron` in einer Funktion schlägt fehl

## Comments

- Die Ordner `features`, `ports`, `adapters` und `app` gibt es noch nicht. Die Regeln müssen so geschrieben sein, dass sie greifen, sobald Dateien dorthin ziehen.
- **Umgesetzt (3. Dezember 2026).** `eslint.config.js` mit ESLint 10, typescript-eslint (`recommended`), eslint-plugin-vue (`flat/essential`) und eslint-plugin-boundaries 7 (`boundaries/dependencies`). `npm run lint` führt `eslint .` aus und läuft in `checks.yml` nach der Typprüfung.
- **Entscheidung Werkzeug:** eslint-plugin-boundaries statt dependency-cruiser. Zwei Regeln aus 2.1 betreffen keine Importe (`process.platform`, `window.minimap`) und brauchen ESLint ohnehin (`no-restricted-properties`). So gibt es ein Werkzeug und eine Ausnahmeliste.
- **Ausnahmeliste:** `eslint-suppressions.json` (Massenunterdrückung von ESLint). Sie kann nur kürzer werden: Ein Eintrag, der nicht mehr gebraucht wird, lässt `npm run lint` mit Exit 2 scheitern (Hinweis auf `--prune-suppressions`), ein zusätzlicher Verstoß mit Exit 1. Beides geprüft. Heute stehen dort 58 Stellen mit `process.platform` außerhalb von `src/main/app` und `window.minimap` außerhalb des API-Zugangs, dazu sechs Altbefunde der Grundregeln (`no-control-regex` im Diagnoseskript, `no-misleading-character-class` in `prompt-screen.ts`, zwei ungenutzte Namen im E2E-Test).
- **Geprüft:** `tests/lint/grenzen.test.ts` prüft mit der ESLint-API an ausgedachten Pfaden: `electron` und `node-pty` in einer Funktion schlagen fehl, `electron` in einem Adapter nicht; `shared` darf nicht aus `main` importieren; `process.platform` nur in `src/main/app`; `window.minimap` nur in `src/renderer/src/app`. Jeder Fall wurde rot, als die jeweilige Regel abgeschaltet war. Von Hand mit vorübergehend angelegten Dateien geprüft: Import aus dem Inneren einer anderen Funktion schlägt fehl, über `index.ts` nicht; Adapter → Funktion schlägt fehl.
- **Abweichungen:** Zusätzlich dürfen `ports` nur `shared` importieren (folgt aus „nur `app/` kennt alles“). Namen mit führendem Unterstrich gelten als absichtlich ungenutzt. Der API-Zugang ist als Ordner `src/renderer/src/app` angenommen (Plan 2.2); heute greift jede Komponente direkt zu.
- **Offen im Plan:** 2.2 nennt `adapters/platform/index.ts` als „Auswahl“ der Plattform, 2.1 erlaubt `process.platform` nur in `app/`. Die Regel folgt 2.1; die Auswahl bekommt den Wert dann aus `app/`.
- **Fehlt:** Lauf in CI. GitHub Actions startet für dieses Repository keine Läufe (siehe [06](../../infrastructure/issues/03-ci-bei-push-und-pull-request.md)). Lokal: `npm run typecheck` und `npm run lint` grün; `npm test` 338 bestanden, 11 übersprungen, `file-list.test.ts` scheitert wie zuvor an `EPERM: symlink`.
- Feinschliff 23 (4. Dezember 2026): Status auf `ready-for-human`. Lokal läuft `npm run lint` als Teil von `npm run check` ohne Fehler (`04`). Offen ist nur der Lauf in CI, und der hängt an [06](../../infrastructure/issues/03-ci-bei-push-und-pull-request.md). Das erste Kriterium bleibt darum offen.
