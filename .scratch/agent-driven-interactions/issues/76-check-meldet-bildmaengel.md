---
stage: verify
---

# 76: `check` meldet Mängel im Bild

**What to build:** `check` nennt, was im Bild schlecht aussehen wird, damit der Agent nicht erst nach dem Zeichnen und Ansehen davon erfährt.

**Type:** task

**Status:** ready-for-human

Plan: [Diagramme ohne laufende App](../specs/diagramme-ohne-app.md), Abschnitt „Erprobung“.

## Abnahmekriterien

- [x] Hinweise für gekürzten Text („…“), im Wort gebrochenen Text und eine Beschriftung, die eine fremde Linie verdeckt; jeder nennt Diagramm, Sicht und Teil.
  - Beleg: test · tests/unit/scripts/diagrams-cli.test.ts („check nennt Mängel im Bild mit Sicht und Teil“) · e80ae4271
- [x] Ein Hinweis für einen Ablauf, der bei 800 Pixel Breite nicht mehr lesbar ist.
  - Beleg: test · tests/unit/scripts/diagrams-cli.test.ts, tests/unit/shared/diagrams/diagrams.test.ts · e80ae4271
- [x] Die Hinweise ändern den Exit-Code nicht.
  - Beleg: test · tests/unit/scripts/diagrams-cli.test.ts („… ohne daran zu scheitern“) · e80ae4271
- [x] Keine Beschriftung liegt auf dem Rahmen oder dem Kopf einer Grenze, wenn eine andere Stelle frei ist.
  - Beleg: test · tests/unit/shared/diagrams/diagrams.test.ts · e80ae4271

## Comments

- 2026-12-24: gebaut in [PR 353](https://github.com/MichaelKayos/Minimap/pull/353). `Entwurf grün` auf e80ae4271 ([Lauf](https://github.com/MichaelKayos/Minimap/actions/runs/51564437484)), darin die betroffenen Unit-Tests und E2E unter Linux. Voller Lauf auf `d64e5d412`: grün bis auf zwei veraltete Erwartungen, danach korrigiert.
- 2026-12-24: `origin/main` eingeholt, `CI grün` auf 692b12359 ([Lauf](https://github.com/MichaelKayos/Minimap/actions/runs/51619233713)): Unit-Tests, E2E unter Linux, Coverage. `quality:change` ohne neuen Befund auf d71048570.
