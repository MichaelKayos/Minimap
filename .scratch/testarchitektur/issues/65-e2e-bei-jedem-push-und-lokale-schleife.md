# 65: E2E bei jedem Push, lokale Schleife ohne schwere Läufe

**What to build:** Die CI fährt bei jedem Push, auch auf Entwürfe, die Linux-E2E mit `--affected`; lokal verlangt AGENTS.md vor der Prüfspalte nur noch die schnelle Schleife, die schweren Läufe zählen aus der CI.

**Type:** task

**Status:** ready-for-agent

Aus dem [Review der Testsuite](../../../docs/review/testsuite-review-2026-12-18.md), Befund 1. Heute läuft die E2E nur bei bereiten Pull Requests (`checks.yml`), Pull Requests bleiben bis zum vollen Inkrement Entwurf, und AGENTS.md verlangt lokal `npm run check` (bis 10 GB) und die volle oder parallele E2E.

## Abnahmekriterien

- [x] Ein Push auf einen Entwurfs-Pull-Request startet die Linux-E2E mit `--affected` gegen die Basis; ohne Treffer läuft `--kern`.
  - Prüfung: standard · Lauf auf einem Entwurf zeigt den Job und die gewählten Dateien · manual
- [x] Ein bereiter Pull Request fährt weiter die ganze Stufe `fake`, `real`, `sprache` und `englisch`.
  - Prüfung: standard · Lauf nach `ready_for_review` zeigt alle Stufen · manual
- [x] AGENTS.md und der Skill `testing` nennen als lokale Schleife `check:fast` und `run.mjs --affected`; vor der Prüfspalte zählt der grüne CI-Lauf des Commits, `npm run check` lokal nur auf Verlangen oder ohne CI.
  - Prüfung: review · Text widerspricht nicht `docs/agents/issue-tracker.md` („Closing implementation tickets“) · manual
- [ ] ADR 0023 ist ergänzt oder durch eine neue ADR abgelöst, mit Kosten in Runner-Minuten je Push.
  - Prüfung: review · Kosten gemessen an drei Pull Requests · manual

## Comments

- 2026-12-18, Entscheidung des Nutzers: AGENTS.md stellt um: lokal check:fast und E2E --affected, vor der Prüfspalte zählt der grüne CI-Lauf des Commits; npm run check lokal nur auf Verlangen oder ohne CI.

- 2026-12-18, Umsetzung (Welle 3, PR #108): Entwürfe fahren die Linux-E2E mit `auswahl: affected` (`checks.yml`, `electron-e2e-plattform.yml` Eingaben `auswahl`/`basis`; Auswahl und Teile aus `scripts/quality/e2e-auswahl.mjs`, `ciSelection` in `scripts/lib/e2e-affected.mjs`, höchstens 3 Teile nach Zeit, ohne Treffer der Kern). Bereite Pull Requests fahren wie bisher alle Stufen. AGENTS.md, `docs/agents/issue-tracker.md`, Skills `testing`, `implement-ticket`, `implement-feature`: lokal `check:fast`, `run.mjs --affected`, `quality:change`; vor der Prüfspalte zählt `CI grün`. ADR 0023 hat einen Nachtrag mit geschätzten Kosten (Entwurf etwa 5–11 Runner-Minuten je Push).
  - Beleg Kriterium 1: PR-Lauf 50276793787 (Entwurf, fa4e3492a) fuhr die Linux-E2E in drei Teilen (3:54, 4:19, 4:49 min); die Auswahl war die ganze Fake-Stufe, weil der Diff Läufer und Gerüst berührt.
  - Offen: Kriterium 2 zeigt erst der bereite PR; Kriterium 4 verlangt gemessene Kosten an drei PRs, der Nachtrag schätzt nur.
- 2026-12-18, abgehakt: Kriterien 1, 3 von 4. CI grün: Lauf 50280265155 auf 28b79e4b6 (Linux-Prüfungen und Linux-E2E im Entwurf). Die übrigen bleiben offen (siehe oben).
- 2026-12-18, Nutzer: Die Kosten werden später an drei Entwurfs-PRs gemessen; Kriterium 4 bleibt bis dahin offen (testarchitektur/79).
- 2026-12-18: Kriterium 2 erfüllt: Der bereite PR #108 fuhr auf 1baa9611b die Fake-Teile, „Weitere Electron-Stufen“ (real, sprache, englisch) und das Paket, alles grün (Lauf 50309191837). Kriterium 4 bleibt bis testarchitektur/79 offen.
