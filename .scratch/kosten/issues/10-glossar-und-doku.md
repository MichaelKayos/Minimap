---
stage: verify
---

# 10: Glossar und Doku

**What to build:** Die neuen Begriffe stehen in `GLOSSARY.md`, die Dateien und das Vorgehen in README und Doku.

**Type:** task

**Blocked by:** 05, 06

**Status:** ready-for-agent

## Abnahmekriterien

- [x] `GLOSSARY.md` erklärt **Verbrauch** (Tokens einer Session), **Geschätzte Kosten**, **Gemeldete Kosten**, **Laufzeit**, **Modellzeit**, **Effort**, **Provider**, **Kostenbuch**, **Kennzahlen** (einer Session) und „Ohne Ticket“, mit Begriffen, die man vermeiden soll, und mit dem englischen Wort.
- [x] Die README erklärt, woher die Zahlen kommen, dass Geld eine Schätzung nach API-Preisen ist, und wie man `prices.json` überschreibt. Deutsch und Englisch.
- [x] `docs/agents/issue-tracker.md` beschreibt die Momentaufnahme fürs Team, sobald 09 gebaut ist.

## Comments

- 2026-12-19: Triage für den Bau (implement-feature, PR #118): bereit; das Kriterium zur Momentaufnahme gilt, weil 09 in diesem Lauf gebaut wird.

- 2026-12-19: Fertig gebaut (implement-feature). CI grün: Lauf [50486303561](https://github.com/MichaelKayos/Minimap/actions/runs/50486303561) auf `0017f429c`. Nach dem Review: Momentaufnahme fürs Team in Glossar und README nachgeführt (`bb3f24c55`), Architektur und Rezept „Seite mit Angaben“ (`b0a12e1f6`). Das Format der Momentaufnahme steht inzwischen mit Bezeichnung und `machineId` in `docs/agents/issue-tracker.md`. Von Hand prüfen: Glossar- und README-Texte beim Lesen (Deutsch und Englisch).
- 2026-12-19, Review: abnehmen — Glossar, beide READMEs und `docs/agents/issue-tracker.md` beschreiben Begriffe, Preisdatei, Momentaufnahme mit Bezeichnung und `machineId` sowie den Abzug des Ursprungs zum Zeitpunkt der Abzweigung passend zum Code; nur `.scratch/kosten/spec.md:42,44` und der fehlende Hinweis auf unbekannte Preise bei Aufschlägen (Batch, Fast Mode, Region) sind nachzuziehen, außerhalb der Kriterien.
