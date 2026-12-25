---
stage: verify
---

# 77: Belege an Verbindungen und Belege zum Nachlesen

**What to build:** Auch eine Verbindung kann ihren Beleg nennen, und `check` zeigt die belegte Zeile, damit der Agent sieht, ob sie die Aussage trägt.

**Type:** task

**Status:** ready-for-human

Plan: [Diagramme ohne laufende App](../specs/diagramme-ohne-app.md), Abschnitt „Erprobung“.

## Abnahmekriterien

- [x] Eine Beziehung nimmt `source` an; Baustein `architecture`, Export und Story zeigen den Beleg.
  - Beleg: test · tests/unit/shared/interactions/c4/rules.test.ts („nimmt an einer Beziehung einen Beleg an“), tests/unit/renderer/src/components/interactions/ArchitectureBlock.test.ts („öffnet auch den Beleg einer Verbindung“) · e80ae4271
- [x] Eine Beziehung ohne Beleg ist im Bild als Annahme erkennbar, ohne dass vorhandene Modelle ungültig werden.
  - Beleg: test · tests/unit/shared/diagrams/diagrams.test.ts („strichelt eine Verbindung ohne Beleg und nennt sonst die Stelle“) · e80ae4271
- [x] `check` nennt die Zahl der geprüften Belege und je Beleg den Text der Zeile; fehlende stehen in einem Feld, dessen Name das sagt.
  - Beleg: test · tests/unit/scripts/diagrams-cli.test.ts („check zeigt den Text jeder belegten Zeile“); Felder `checkedSources`, `missingSources` · e80ae4271
- [x] Eine belegte Zeile ohne Buchstaben (etwa `)`) gibt einen Hinweis.
  - Beleg: test · tests/unit/scripts/diagrams-cli.test.ts („… merkt eine ohne Wörter an“) · e80ae4271

## Comments

**24. Dezember 2026, CI rot auf `d64e5d412`:** [Unit-Tests (Linux, 2/3)](https://github.com/MichaelKayos/Minimap/actions/runs/51561770802/job/159360243652), 2 von 11.856 Tests. `quick-choice.test.ts` erwartete die Version `1.62.0` des Servers, `quick-docs.test.ts` die Fassung 25 der Doku. Beide sind mit diesem Ticket absichtlich auf `1.63.0` und 26 gestiegen; die Erwartungen sind nachgezogen.

- 2026-12-24: gebaut in [PR 353](https://github.com/MichaelKayos/Minimap/pull/353). `Entwurf grün` auf e80ae4271 ([Lauf](https://github.com/MichaelKayos/Minimap/actions/runs/51564437484)), darin die betroffenen Unit-Tests und E2E unter Linux. Voller Lauf auf `d64e5d412`: grün bis auf zwei veraltete Erwartungen, danach korrigiert.
- 2026-12-24: `origin/main` eingeholt, `CI grün` auf 692b12359 ([Lauf](https://github.com/MichaelKayos/Minimap/actions/runs/51619233713)): Unit-Tests, E2E unter Linux, Coverage. `quality:change` ohne neuen Befund auf d71048570.
