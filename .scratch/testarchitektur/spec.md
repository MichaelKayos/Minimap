---
title: "Testarchitektur und Leitplanken"
description: "Wie Minimap sich selbst prüft: Vitest-Projekte, Fakes, Lint-Tests, E2E-Journeys, fallow, ESLint und oxlint, Skripte, CI und Budget."
epic: "software-design"
---

# Testarchitektur und Leitplanken

## Zweck

Dieser Baustein sagt, ob eine Änderung in Ordnung ist. Er umfasst die Tests aller Schichten und die Werkzeuge, die die Regeln der Architektur durchsetzen. Für Agenten, die den Code ändern, ist er die Schleife „ändern, prüfen, abhaken“.

## Umfang

- Vitest: `vitest.config.ts` (Projekte `node`, `node-io`, `lint`, `dom`, `renderer-node`, `ssr`, `clickdummy`), `vitest.pty.config.ts`, `vitest.mutation.config.ts`, `stryker.config.mjs`
- Tests: `tests/unit/` (Spiegel von `src/` und `scripts/`), `tests/fakes/`, `tests/support/`, Konformitätssuiten `tests/files/`, `tests/file-watcher/`, `tests/pty/`, `tests/agent-providers/`, `tests/fake-claude/`, `tests/lint/`, `tests/e2e/`, `tests/web/`; Fixtures unter `fixtures/`
- Leitplanken: `eslint.config.js`, `eslint-suppressions.json`, `.oxlintrc.json`, `.fallowrc.jsonc`, `.fallowrc.main.jsonc`, `.oxfmtrc.json`, `tsconfig*.json`
- Skripte: `scripts/quality/`, `scripts/lib/` (Prüf-, CI- und E2E-Logik), `scripts/package/` (Paketprüfung und Rauchtests), `scripts/measure/`, `scripts/dev/live.mjs`
- CI: `.github/workflows/` und `.github/actions/setup/`
- Budget: `scripts/quality/entry-budget.json`, `scripts/quality/entry-budget.mjs`

## Abgrenzung

- `prozesse-und-zusammenbau`: Build-Konfiguration (electron-vite, electron-builder, Fuses) und der Zusammenbau gehören dorthin. Hier liegt nur, was sie prüft (Paketprüfung, E2E-Einstieg unter `tests/e2e/build/`).
- `vertrag-und-ipc`: der Vertrag selbst. Hier: die Fake-API und der Route-Harness, die gegen ihn prüfen.
- `kern-und-ports`: Ports und Adapter. Hier: ihre Fakes unter `tests/fakes/` und die Konformitätssuiten.
- `oberflaechen-architektur`: die Ordnerregel der Oberfläche. Hier: die Lint-Tests und Zonen, die sie prüfen.
- `daten-und-persistenz`, `agenten-anbindung`, `geteilte-domaene`: deren Tests liegen gespiegelt unter `tests/unit/`; was sie prüfen, beschreibt der jeweilige Baustein, wie sie gebaut sind, dieser.

## Karte

[specs/karte.md](specs/karte.md)

## Pläne

- [Teststufen](specs/teststufen.md): billig im Entwurf, teurer bis zum Merge; Suites, Nachtlauf mit Stryker, Warteschlange je Rechner
- [Verbesserungsplan aus den GitHub-Issues](specs/verbesserungsplan-github-issues.md): Triage vom 30.12.2026, sieben Pakete und zwei Vorschläge gegen liegen gebliebene Issues

## Verwandte Dokumente

- ADRs: [0010 Komponententests mit happy-dom](../../docs/adr/0010-komponententests-mit-happy-dom.md), [0014 Ausgaben und Ereignisse als Schemas](../../docs/adr/0014-ausgaben-und-ereignisse-als-schemas.md), [0022 E2E prüft Journeys nach Jobs](../../docs/adr/0022-e2e-prueft-journeys-nach-jobs.md), [0023 E2E in Pull Requests nur unter Linux](../../docs/adr/0023-e2e-in-pull-requests-nur-unter-linux.md)
- Doku: [docs/architecture.md](../../docs/architecture.md) (Abschnitte „Richtung → Werkzeug“ und „Tests“), [docs/electron-testing.md](../../docs/electron-testing.md), [docs/e2e-teststrategie.md](../../docs/e2e-teststrategie.md)
- Rezepte: [E2E-Journey](../../docs/howto/e2e-journey.md), [Port mit Adapter](../../docs/howto/port-mit-adapter.md), [Fixtures für eine neue Claude-Version](../../docs/howto/fixtures-neue-claude-version.md), [Live-Prüfung](../../docs/howto/live-pruefung.md)
- Skill `testing` (`.claude/skills/testing/SKILL.md`)

## Wie man hier eine Verbesserungs-Session startet

Lies die Karte und den Abschnitt „Richtung → Werkzeug“ in `docs/architecture.md`. Wähle ein Ticket unter `issues/` oder eines der bestehenden Tickets, die die Karte am Ende nennt. Eine Änderung an Leitplanken braucht einen Lint-Test unter `tests/lint/`, der die Regel rot und grün zeigt; vor dem Abhaken laufen `npm run check` und `npm run quality:change`, bei Änderungen an `tests/e2e/` zusätzlich die betroffenen E2E-Dateien (`node tests/e2e/run.mjs --affected`).

## Integration von App, Kern und Erweiterungen

[Gemeinsamer Implementierungsplan und Reihenfolge](../architecture/specs/plugin-app-core.md) · [Architekturreview](../architecture/research/plugin-app-core/README.md)

- [94 · Modulgrenzen durch Architekturtests absichern](issues/94-modulgrenzen-absichern.md)
- [95 · Zusammenspiel von Host, Ereignissen und Workflows absichern](issues/95-gemeinsamer-vertrag.md)
