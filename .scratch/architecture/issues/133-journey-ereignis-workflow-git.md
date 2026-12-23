---
stage: verify
---
# 133: Journey: Git-Ereignis startet Workflow, Lauf meldet sich

**What to build:** Eine E2E-Journey beweist das Zusammenspiel: Ein Commit im Terminal löst `git.head-moved` aus, ein aktivierter Workflow startet darauf, eine Probe-Erweiterung empfängt `workflow.run-started` und `workflow.run-ended`, und ein Commit bei geschlossener App startet nach dem nächsten Öffnen genau einen Lauf (Vergleich mit dem Stempel, 129).

**Type:** task

**Blocked by:** 127, 129, 131, 134, 135, 136, 137, 138

**Status:** claimed

Plan: [Ereignisse je Erweiterung, Workflows und Git](../specs/ereignisse-workflows-git.md), `docs/e2e-teststrategie.md`, `docs/howto/e2e-journey.md`.

## Abnahmekriterien

- [x] Die Journey steht unter dem passenden Job in `tests/e2e/jobs/` und läuft gegen den Fake-`claude`.
  - Prüfung: standard · grün in der CI (Linux) · manual
- [x] Ohne lokale Aktivierung startet derselbe Commit keinen Lauf.
  - Prüfung: standard · Schritt der Journey · manual
- [x] Ein Commit bei geschlossener App startet nach dem Öffnen genau einen Lauf; Nachlesen und Vergleich starten für ihn keinen zweiten.
  - Prüfung: critical · Schritt der Journey; der Mensch bestätigt den Ablauf einmal in der echten App · manual

## Comments

2026-12-19 (Orchestrator): Nutzerentscheidung vor implement-feature: Vorschläge in den Entscheidungen abgenommen, Status ready-for-agent; Blocker aus der parallelen Erweiterungs-Architektur gelockert (Bau auf main).

2026-12-21 (Schreiber): Gebaut.
- Journey „Ein Commit startet den lokal aktivierten Ablauf genau einmal, auch bei geschlossener App, und die Probe hört Beginn und Ende“ in `tests/e2e/jobs/14-ablaeufe-fuer-agenten-entwerfen/ablauf-startet-auf-einen-commit.e2e.mjs`, neuer Use Case 3 „Ablauf startet auf einen Commit“ in `job.md` und im Katalog von `docs/e2e-teststrategie.md`. Job 14 statt 13: Der Auslöser ist ein Ablauf, die Git-Leiste spielt keine Rolle.
- Zehn Schritte: ohne Aktivierung hört die Probe `git.head-moved`, im Journal kein Lauf; „Automatik“ mit Recht „Mensch“ lokal aktivieren; der nächste Commit startet genau einen Lauf, die Probe hört `workflow.run-started`; im Monitor bestätigen, die Probe hört `workflow.run-ended` mit `completed`; Commit bei geschlossener App (`restartApp({ whileClosed })`), nach dem Öffnen genau ein neuer Lauf, die Aktivierung hat den Commit als Stempel und bleibt aktiv, nach 9 s (längster Abstand der Blicke des Wächters) weiter zwei Läufe; den zweiten bestätigen.
- Neu: `fixtures/workflows/git-commit-review.bpmn` (Start auf neuen Git-Stand, Aufgabe für einen Menschen), Probe `fixtures/erweiterungen/workflow-probe` (Haupt-Teil hört auf die drei Ereignisse und schreibt sie ins Protokoll `main.log`, die Journey liest es), `useCommitTrigger`, `commit`, `probeHeard`, `runsOf`, `activationOf` in `ausgangslage.mjs` des Jobs.
- Geändert in `tests/e2e/support/harness.mjs`: `restartApp` nimmt `whileClosed`, das zwischen Beenden und Start läuft.
- Abweichung: „Ein Commit im Terminal“ ist ein Commit von außen. In der Stufe `fake` antwortet git aus Aufzeichnungen (`git-antworten.json`), die Shell im Terminal hat kein git; der Wächter des Checkouts sieht beides gleich über `git status`.
- Lokal geprüft: die Journey allein grün (`node tests/e2e/run.mjs --files=jobs/14-ablaeufe-fuer-agenten-entwerfen/ablauf-startet`, 17 s), ESLint auf Job 14 und `harness.mjs`, `tsc -p tests/e2e/tsconfig.e2e.json`. Rot gesehen habe ich sie nicht (kein zweiter Bau unter dem Speicherlimit). Dass kein zweiter Lauf kommt, prüft der Schritt nur über ein Zeitfenster; die Duplikate selbst prüfen die Unit-Tests unter `tests/unit/main/workflows/triggers/`.
- Offen: Kriterium 1 wartet auf `CI grün` (Linux) dieses Commits. Bei Kriterium 3 läuft der Schritt grün, aber die Bestätigung durch den Menschen in der echten App steht aus. Darum bleibt das Ticket in seiner Spalte.

- 2026-12-21: CI grün auf 0f62d2380 (https://github.com/MichaelKayos/Minimap/actions/runs/50781060060, PR bereit: Linux-E2E aller Stufen, Paket, macOS, Windows). Kriterien 1 und 3 damit belegt; der Ablauf in der echten App ist noch einmal vom Menschen zu bestätigen. Nachprüfen.
