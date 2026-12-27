# 30: Aufträge für den Autopiloten ableiten

**What to build:** Aus einer Abnahme entstehen überprüfbare Umsetzungstickets mit Grundlage, Umfang, Ausschlüssen, Abhängigkeiten und Entscheidungsspielraum.

**Type:** task

**Plan:** [Entscheidungen D5, D13](../spec.md#bedienung) · [Arbeitsvertrag und PR-Abgleich](../specs/autopilot.md) · [Prüfwege](../../projektkarte/prototype/projektkarte/README.md)

**Blocked by:** 19, 29, always-on-agents/23, always-on-agents/24, always-on-agents/27

**Status:** ready-for-agent

## Umsetzungsschnitt

Die Ableitung erzeugt eine Vorschau und nach Bestätigung Umsetzungstickets. Die im Repo vorhandenen Vorlagen und Zustände aus #125 verwenden. Keine automatische Aktivierung oder Übernahme. In einer zweiten Arbeitskopie ohne Fenster prüfen.

## Abnahmekriterien

- [ ] Ein zweiter Rechner kann den Auftrag ohne private Session und ohne Fenster rekonstruieren. Fehlende Rechte oder Pakete werden vor Übernahme angezeigt.
  - Prüfung: critical · Der Prüfweg funktioniert ohne private Session · manual
- [ ] Frage offen, fremde Übernahme und Prüfbremse folgen PR #125. Eine offene Entscheidung sperrt nur betroffene Tickets. Eine Übergabe startet nicht stillschweigend den Autopiloten.
  - Prüfung: critical · Nur abhängige Arbeit wartet · manual
- [ ] Der folgende Prüfweg ist mit Stand, Ergebnis und verbleibenden Grenzen dokumentiert.
  - Prüfung: review · Test mit frischer Arbeitskopie, fehlender lokaler Quelle und zwei konkurrierenden Übernahmen · manual

## Comments

21.12.2026 · #125 ist in main enthalten. Auf dafd60385 stehen Anspruch, Prüfbremse und Vorlagen (always-on-agents/23, /24 und /27) in der Prüfspalte. Beim Start auf dem Zielzweig erneut prüfen. Die Abhängigkeiten zu 19 und 29 bleiben bestehen. Für 29 weiterhin auf die produktive Grundlage zu #163 warten.

21.12.2026 · Übergabe an den Autopilot. Remote-Anspruch, Bremse und Rückfragen aus #125 abwarten.
