# 82: Ein Schritt eines Workflows nennt einen Agenten

**What to build:** Ein Schritt eines Workflows nennt einen Agenten als Ausführenden; der Workflow besitzt Lauf und Journal, der Agent bringt Profil, Werkzeuge und Rechte mit.

**Type:** task

**Blocked by:** 78, workflow-board/73, workflow-board/85, workflow-board/90

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 8 · Entscheidungen 40

**Anforderungen:** A20

**Wartet auf:** Pull Request #333 (Autopiloten) in `main` (E143)

## Abnahmekriterien

- [ ] Das Modell der Workflows nimmt die Kennung eines Agenten am Schritt an; `npm run workflows -- pruefen` meldet eine unbekannte oder nicht aktivierte Kennung.
  - Prüfung: standard · Test des Prüfers mit beiden Fällen · manual
- [ ] Der Lauf geht über den Harness mit der Kennung und der Stufe des Agenten.
  - Prüfung: critical · Test: Token des Laufs trägt die Kennung des Agenten · manual
- [ ] `max_concurrent_runs` aus dem Profil begrenzt die gleichzeitigen Läufe; ein weiterer Schritt wartet.
  - Prüfung: standard · Test mit zwei Schritten zugleich · manual

## Comments
