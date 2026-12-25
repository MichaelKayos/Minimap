---
stage: verify
---

# 78: Der Fokus blendet ab, statt Text wegzulassen

**What to build:** Teile außerhalb des Fokus behalten Beschreibung, Technik und Protokoll und treten nur zurück.

**Type:** task

**Status:** ready-for-human

Plan: [Diagramme ohne laufende App](../specs/diagramme-ohne-app.md), Abschnitt „Erprobung“.

## Abnahmekriterien

- [x] Ein Kasten außerhalb des Fokus zeigt denselben Text wie ohne Fokus.
  - Beleg: test · tests/unit/shared/diagrams/diagrams.test.ts („lässt den Text der abgeblendeten Teile stehen“) · e80ae4271
- [x] Der abgeblendete Text hat hell und dunkel mindestens den Kontrast 4,5:1.
  - Beleg: manuell · gemessen: hell 4,97 und 4,88, dunkel 7,42 und 7,25 · e80ae4271
- [x] Was im Fokus steht, ist auf den ersten Blick zu erkennen (Bilder vorher und nachher im Ticket).
  - Beleg: screenshot · assets/78-vorher.png, assets/78-nachher.png · e80ae4271

## Comments

Bilder derselben Sicht mit demselben Fokus: [vorher](assets/78-vorher.png), [nachher](assets/78-nachher.png). Kontrast des abgeblendeten Texts: hell 4,97 auf der Seite und 4,88 im Kasten, dunkel 7,42 und 7,25.

- 2026-12-24: gebaut in [PR 353](https://github.com/MichaelKayos/Minimap/pull/353). `Entwurf grün` auf e80ae4271 ([Lauf](https://github.com/MichaelKayos/Minimap/actions/runs/51564437484)), darin die betroffenen Unit-Tests und E2E unter Linux. Voller Lauf auf `d64e5d412`: grün bis auf zwei veraltete Erwartungen, danach korrigiert.
- 2026-12-24: `origin/main` eingeholt, `CI grün` auf 692b12359 ([Lauf](https://github.com/MichaelKayos/Minimap/actions/runs/51619233713)): Unit-Tests, E2E unter Linux, Coverage. `quality:change` ohne neuen Befund auf d71048570.
