# 18: Bahnen im schmalen Feld

**What to build:** Entscheiden und bauen, wie die Planungsfläche in einem schmalen Feld aussieht: Bahnen untereinander wie heute, oder nebeneinander mit Rollen.

Plan: [Releases](../spec.md) · Entscheidung D14

**Anforderungen:** A2

**Type:** task

**Status:** needs-info — der Nutzer entscheidet an zwei Bildern

Bei einem Fenster von etwa 1030 px mit offener Seitenleiste ist das Feld unter 760 px breit; dann stehen Backlog und Bahnen untereinander (`@container workflow` in `PlanningSurface.vue`). Ziehen zwischen Bahnen, die untereinander stehen, braucht langes Rollen.

## Abnahmekriterien

- [ ] Der Nutzer hat an Bildern beider Fassungen entschieden; die Entscheidung steht im Plan.
  - Prüfung: critical · Entscheidung mit Datum unter `## Comments` · manual
- [ ] Die gewählte Fassung ist gebaut und in der echten App bei 1030 und 850 px Fensterbreite geprüft; nichts rollt ungewollt seitwärts.
  - Prüfung: review · Bilder bei beiden Breiten · manual
- [ ] `npm run check:fast`, `npm run quality:change` und die CI des Pull Requests sind grün.
  - Prüfung: standard · grüner CI-Lauf des Commits unter `## Comments` · manual

## Comments

- 2026-12-25 · Angelegt nach dem Merge von PR 284 aus den dort genannten Grenzen.
