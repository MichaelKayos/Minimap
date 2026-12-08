# 103: `test:pty` und `test:web` laufen in `check:full` und in CI

**What to build:** Die Konformität des echten PTY (`npm run test:pty`) und der Rauchtest im Browser (`npm run test:web`) laufen in keiner Prüfung. So blieb unbemerkt, dass `dev:web` hängt.

**Type:** task

**Blocked by:** 100

**Status:** ready-for-agent

Bezug: [Review](../../../docs/review/foundation-review.md), Abschnitt 6.3. Plan: [Fundament](../specs/fundament.md), Welle 1.

## Entwurf

- `check:full` in `package.json`: `npm run test:pty` und `npm run test:web` vor den E2E-Stufen.
- `test:web` braucht die Browser von Playwright (Chromium und WebKit); die Installation in `docs/electron-testing.md` beschreiben.
- `.github/workflows/checks.yml`: beide Läufe als Schritte. CI läuft seit dem 29. November 2026 nicht (`06`); die Workflow-Dateien werden trotzdem angepasst, die Prüfung in CI bleibt bis dahin offen.
- Unter Linux gehört der Job zu `39`.

## Abnahmekriterien

- [ ] `npm run check:full` führt beide Läufe aus und ist unter Linux grün.
- [ ] Die Workflow-Dateien enthalten beide Schritte.
- [ ] Offen bis `06`: ein grüner Lauf in CI. Das steht unter `## Comments`, das Kriterium bleibt bis dahin offen.
- [ ] `npm run check` grün.

## Comments

- 2026-12-08, angelegt aus dem Review `docs/review/foundation-review.md`, Abschnitt 6.3.
