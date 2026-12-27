---
stage: verify
---

# 30: Entwicklungsmetriken nach dem Merge auf main prüfen

**What to build:** Nachweis, dass der Workflow „Entwicklungsmetriken“ auf main läuft und die Coverage von main im Bericht erscheint.

**Type:** task

**Blocked by:** 28

**Status:** ready-for-human

## Abnahmekriterien

- [x] Der Workflow „Entwicklungsmetriken“ lief auf main von Hand grün, die Tabelle steht in seiner Zusammenfassung.
- [x] Ein Lauf von „Prüfungen“ auf main hat das Artefakt `metriken-coverage` abgelegt.
- [x] Ein Bericht danach zeigt die Coverage der laufenden Woche.

## Comments

### 22.12.2026: auf main nachgewiesen

- Merge von PR #326 als 7f036979a. Der [Lauf von „Prüfungen“ auf main](https://github.com/MichaelKayos/Minimap/actions/runs/51139360592) ist grün und hat `metriken-coverage` abgelegt (verfällt am 22.03.2027).
- Der [von Hand gestartete Lauf „Entwicklungsmetriken“](https://github.com/MichaelKayos/Minimap/actions/runs/51143229066) auf demselben Commit ist grün.
- Sein Bericht zeigt für die Woche ab 21.12. eine Coverage von 89,2 % der Anweisungen, frühere Wochen bleiben leer.

Nicht geprüft: der erste Start nach Zeitplan (Montag, 28.12.2026).
