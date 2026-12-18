---
stage: backlog
---

# 23: Rauchtest im Browser unter Linux

**Früher:** `testing/66`, davor `technik/235`

**What to build:** Ursache finden, warum `npm run test:web` unter Linux (Ubuntu 24.04 in der CI) drei Fälle verliert, die unter macOS bestehen:

- `tests/web/markdown-split.web.mjs` „Teilung bleibt bei 200 Prozent Zoom und mit Tastatur bedienbar“, Chromium und WebKit: `.split-tools` ist 68 statt höchstens 40 Pixel hoch, die Leiste bricht um.
- `tests/web/markdown-table.web.mjs` „Tabellenkopf und Tastaturfokus bleiben in einem schmalen Feld erreichbar“, WebKit: „Großansicht“ bekommt den Fokus nicht.

Erster Lauf: Pull Request MichaelKayos/Minimap#83, Job „ESLint, Unit-Tests und fallow (Linux)“ (15.12.2026). Bis dahin läuft `test:web` im Plattform-Job unter macOS (ADR 0023). Zuerst klären: Schriften und Layout der Umgebung oder ein Fehler der App unter Linux. Ist die Ursache behoben, darf `test:web` nach Linux ziehen.

**Type:** bug

**Status:** needs-triage

## Abnahmekriterien

- [ ] Die Ursache ist benannt: Umgebung oder Verhalten der App unter Linux.
- [ ] `test:web` besteht unter Linux, oder das Ticket begründet, warum der Rauchtest unter macOS bleibt.

## Comments
