---
stage: verify
---

# 79: Fehler und Anleitung sagen, was zu tun ist

**What to build:** Der Agent kommt mit `docs` und den Fehlern von `check` ohne Raten zur gültigen Datei.

**Type:** task

**Status:** ready-for-human

Plan: [Diagramme ohne laufende App](../specs/diagramme-ohne-app.md), Abschnitt „Erprobung“.

## Abnahmekriterien

- [x] Ein unbekanntes Feld heißt auch so und steht mit seinem Namen und den erlaubten Feldern im Fehler, nicht nur als `form`.
  - Beleg: test · tests/unit/shared/diagrams/diagrams.test.ts („nennt ein unbekanntes Feld mit den erlaubten“) · e80ae4271
- [x] Fehler zu Sicht, Teil und Endpunkt nennen die gültigen Werte; `outside_boundary` nennt die Grenze der Sicht und die des Teils.
  - Beleg: test · tests/unit/shared/diagrams/diagrams.test.ts („nennt zu einem Endpunkt die Elemente und zu einer Grenze beide Seiten“) · e80ae4271
- [x] `docs c4` nennt die Grenzregel für component, code und dynamic, und das Beispiel zeigt `view` und `focus` in einem Schritt.
  - Beleg: commit · Regeln und Beispiel in `src/shared/diagrams/types/c4/`, gezeigt von `docs c4` · e80ae4271
- [x] Die Anleitung rät zu höchstens 8 Teilen je Sicht und 7 Beteiligten je Ablauf und zu einer Übersicht ohne Fokus.
  - Beleg: commit · `src/shared/diagrams/types/c4/`, `.claude/skills/explain-system/SKILL.md` · e80ae4271
- [x] Ein Aufruf an sich selbst gibt keinen Hinweis `relation_cycle`.
  - Beleg: test · tests/unit/shared/interactions/c4/rules.test.ts („hält einen Aufruf an sich selbst nicht für einen Zyklus“) · e80ae4271
- [x] SKILL.md nennt, wie lange `story` etwa braucht.
  - Beleg: commit · `.claude/skills/explain-system/SKILL.md`: 40 Sekunden bis 3 Minuten · e80ae4271

## Comments

- 2026-12-24: gebaut in [PR 353](https://github.com/MichaelKayos/Minimap/pull/353). `Entwurf grün` auf e80ae4271 ([Lauf](https://github.com/MichaelKayos/Minimap/actions/runs/51564437484)), darin die betroffenen Unit-Tests und E2E unter Linux. Voller Lauf auf `d64e5d412`: grün bis auf zwei veraltete Erwartungen, danach korrigiert.
- 2026-12-24: `origin/main` eingeholt, `CI grün` auf 692b12359 ([Lauf](https://github.com/MichaelKayos/Minimap/actions/runs/51619233713)): Unit-Tests, E2E unter Linux, Coverage. `quality:change` ohne neuen Befund auf d71048570.
