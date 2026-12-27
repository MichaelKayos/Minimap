---
stage: verify
---

# 68: Flusskennzahlen aus dem Laufjournal

**What to build:** Eine Auswertung der Läufe zeigt je Workflow und Schritt Arbeitszeit, Wartezeit auf Menschen, Wiederholungen und Kosten und lässt sich ohne Inhalte exportieren.

**Type:** task

**Status:** ready-for-human

Herkunft: [Wertstrom](../../../docs/wertstrom/luecken.md) · Lücke 6 · verwandt: infrastructure/29

Als Verantwortlicher für den Ablauf möchte ich sehen, wo Arbeit wartet und wo sie zurückkommt, damit ich den größten Engpass zuerst angehe.

## Abnahmekriterien

- [x] Je Schritt stehen Median von Arbeits- und Wartezeit, Anteil wiederholter Läufe und Kosten, mit der Zahl der Läufe dahinter.
  - Prüfung: standard · Unit-Test der Auswertung · manual
  - Beleg: test · tests/unit/renderer/src/workflows/run-metrics.node.test.ts, tests/unit/renderer/src/components/workflows/monitor/RunMetrics.test.ts · 0091c39c2
- [x] Unter fünf Läufen steht „zu wenige Läufe“ statt eines Medians.
  - Prüfung: standard · Unit-Test · manual
  - Beleg: test · tests/unit/renderer/src/workflows/run-metrics.node.test.ts, tests/unit/renderer/src/components/workflows/monitor/RunMetrics.test.ts · 0091c39c2
- [x] Der Export enthält keine Prompts, Werte, Namen oder Pfade.
  - Prüfung: critical · Test des Exports, Ansicht durch einen Menschen · manual
  - Beleg: test · tests/unit/renderer/src/workflows/run-metrics.node.test.ts (exportiert weder Prompts noch Werte, Namen, Kennungen oder Pfade) · 5a6771970
  - Beleg: manuell · Lauf in der App am 23.12.2026 durch den Agenten, vom Nutzer beauftragt, nicht durch einen Menschen: Export gelesen, nur Zahlen und Schrittarten

## Comments

- 2026-12-23: gebaut in [PR 335](https://github.com/MichaelKayos/Minimap/pull/335), CI grün auf 0091c39c2. Offen: Die Ansicht des Exports durch einen Menschen (Kriterium 3); der Test in `run-metrics.node.test.ts` findet weder Prompts noch Werte, Namen oder Pfade. Kennzahlen nach fünf Läufen in der App angesehen.

- 2026-12-23: Offener Punkt nachgeholt, mit Ollama (gemma3) in der App, geprüft vom Agenten im Auftrag des Nutzers, nicht von einem Menschen. CI grün auf 5a6771970. Nicht gezeigt: Claude Code und der Chat von Codex.
