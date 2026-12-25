---
stage: verify
---

# 81: Skill `eli5` mit häufigen Fragen

**What to build:** Wer etwas im Projekt nicht versteht, bekommt es mit einem einfachen Bild und einem Vergleich aus dem Alltag erklärt. Die Diagramme bringen die häufigen Fragen zu Software und Produktentwicklung fertig mit.

**Type:** task

**Status:** claimed

Plan: [Diagramme ohne laufende App](../specs/diagramme-ohne-app.md), Abschnitt „Nach der Erprobung gebaut“.

## Abnahmekriterien

- [x] `questions` nennt häufige Fragen zu Software und Produktentwicklung; `questions <id>` gibt dazu, wo die Antwort steht, was das Bild zeigt, und eine gültige Diagrammdatei.
  - Beleg: test · tests/unit/scripts/diagrams-questions.test.ts („nennt jede Frage einmal, zur Software und zum Produkt“) · e80ae4271
- [x] Jede Beispieldatei zeichnet ohne Mangel im Bild.
  - Beleg: test · tests/unit/scripts/diagrams-questions.test.ts · e80ae4271
- [x] Der Skill beantwortet eine Frage mit einem Satz, einem Bild und einem Vergleich und sagt, was Vermutung ist.
  - Beleg: manuell · Erprobung: drei Fragen zu Minimap, je Satz, Bild und Vergleich · e80ae4271
- [x] Ein Agent ohne Vorwissen beantwortet mit dem Skill Fragen einer Person ohne Programmierkenntnisse.
  - Beleg: manuell · Erprobung durch einen Agenten ohne Vorwissen, drei Fragen beantwortet, kein Kommando gescheitert · e80ae4271
- [x] Eine neue Frage ist ein Eintrag in einer Liste.
  - Beleg: commit · `src/shared/diagrams/questions/`, Rezept in `docs/howto/neuer-diagrammtyp.md` · e80ae4271

## Comments

- 2026-12-24: gebaut in [PR 353](https://github.com/MichaelKayos/Minimap/pull/353). `Entwurf grün` auf e80ae4271 ([Lauf](https://github.com/MichaelKayos/Minimap/actions/runs/51564437484)), darin die betroffenen Unit-Tests und E2E unter Linux. Voller Lauf auf `d64e5d412`: grün bis auf zwei veraltete Erwartungen, danach korrigiert.
- Nicht erprobt: `/eli5` ohne Gegenstand und die Nachfrage „noch unklar“.
- 2026-12-24: `origin/main` eingeholt, `CI grün` auf 692b12359 ([Lauf](https://github.com/MichaelKayos/Minimap/actions/runs/51619233713)): Unit-Tests, E2E unter Linux, Coverage. `quality:change` ohne neuen Befund auf d71048570.
