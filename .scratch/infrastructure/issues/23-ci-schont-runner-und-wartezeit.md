---
stage: build
---

# 23: CI schont Runner und Wartezeit

**Früher:** `technik/237`

**What to build:** Die CI auf GitHub so umbauen, dass sie mit den knappen Runnern (vor allem macOS) sparsam umgeht und ein Pull Request schnell ein verlässliches Grün bekommt. Grundlage ist das Review vom 16.12.2026: Ein bereiter Push kostete unter macOS etwa 24 Minuten, davon 11 für `test:web`; `npm test` lief viermal, die Schnellprüfung zweimal; jeder Push auf `main` startete macOS und Windows; reine Doku-PRs liefen voll; 21 bis 26 % der macOS-Jobs bekamen nie einen Runner.

Entscheidungen:

1. `test:web` läuft nicht mehr im Plattform-Job eines Pull Requests, sondern nachts, von Hand mit allen Systemen und mit dem Label `alle-systeme` (electron-e2e.yml, Job „Rauchtest im Browser (macOS)“).
2. Unit- und Komponententests unter macOS und Windows und unter Node 26 ohne Coverage; Coverage nur unter Linux, wo fallow sie auswertet.
3. Beim Push auf `main` laufen nur die Linux-Prüfungen. macOS, Windows und Node 26 laufen nachts auf `main` (Zeitplan in checks.yml), von Hand und Node 26 im Pull Request, wenn sich die Abhängigkeiten ändern. Läufe auf `main` brechen sich nicht mehr gegenseitig ab; nur Pull Requests brechen den Lauf für den alten Stand ab.
4. Ein Job „CI grün“ fasst die Linux-Prüfungen und die Linux-E2E zusammen. Er wird nach dem Merge Pflicht im Ruleset; macOS und Windows bleiben beratend.
5. Reine Doku-PRs (`docs/`, `.scratch/`, `.claude/`, Markdown im Wurzelordner) bekommen nur die Schnellprüfung. Die Entscheidung trifft `scripts/quality/ci-umfang.mjs` über die Dateien des ganzen Pull Requests.
6. ESLint und die Unit-Tests unter Linux laufen als zwei Jobs nebeneinander. Kein ESLint-Cache: Die Regeln sind typbasiert, ein Cache sähe Änderungen an Typen anderer Dateien nicht.
7. Die Schnellprüfung läuft einmal je Push: Die Linux-E2E eines Pull Requests ist ein Job in checks.yml. electron-e2e.yml läuft nachts, von Hand (Eingabe `systeme`, Vorgabe `linux`) und mit dem Label; README-Screenshots nur im Zeitplan.
8. Ein Workflow startet einen roten Lauf einmal neu, wenn jeder rote Job ohne Schritt blieb (kein Runner). Testfehler startet er nie neu; `retries` bleibt 0.

**Type:** task

**Status:** ready-for-agent

## Abnahmekriterien

- [ ] Ein bereiter Pull Request startet unter macOS keinen `test:web`, und unter macOS und Windows läuft `npx vitest run` ohne Coverage.
- [ ] Ein Push auf `main` startet weder macOS noch Windows; ein Lauf auf `main` bricht keinen anderen ab.
- [ ] checks.yml hat den Job „CI grün“, der bei `failure` oder `cancelled` eines Linux-Jobs rot und bei übersprungenen Jobs grün ist.
- [ ] Ein Pull Request, der nur Doku ändert, startet außer Schnellprüfung, Umfang und „CI grün“ keinen Job.
- [ ] Die Schnellprüfung läuft je Push auf einen Pull Request genau einmal.
- [ ] Der Neustart-Workflow startet nur Läufe im ersten Versuch neu, deren rote Jobs alle ohne Schritt blieben, und checkt keinen Code aus.
- [ ] `tests/unit/scripts/ci-workflows.test.ts` und `ci-umfang.test.ts` beschreiben das, ADR 0023 und `docs/electron-testing.md` sind nachgezogen.

## Comments
