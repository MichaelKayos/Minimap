---
description: "Woher kommen die etwa 5 bis 6 s, die fast jeder E2E-Fall mindestens braucht, und lassen sie sich senken?"
---

# 57: Festen Aufwand je E2E-Fall messen und senken

**What to build:** Bekannt ist, woraus der feste Aufwand von etwa 5 s je E2E-Fall (ohne Last) besteht; was davon vermeidbar ist, ist gesenkt oder als eigenes Ticket beschrieben.

**Type:** research

**Status:** needs-triage

## Abnahmekriterien

- [ ] Für drei kurze Fälle (etwa aus „Datei suchen“) ist die Zeit aufgeteilt in: Umgebungsfenster öffnen (`openProject`, Warten auf „Beendet (“), den eigentlichen Fall und den `afterEach` (Fenster schließen, `agents.json` zurückschreiben, Startseite suchen). Messung ohne andere Last auf der Maschine, Werte unter `## Comments`.
- [ ] Bekannt ist, ob das Warten auf das Laden der Session-Liste, das Erzeugen des `BrowserWindow` oder der Abbau den größten Teil ausmacht.
- [ ] Vorschläge mit geschätzter Ersparnis, zum Beispiel: ein Block öffnet die Umgebung einmal (`beforeAll`) statt je Fall, das Fenster bleibt offen und nur der Zustand wird zurückgesetzt, oder die App lädt schneller. Was die Isolation der Fälle schwächt, ist genannt.
- [ ] Umsetzbare Vorschläge stehen als Tickets in `codebase-quality` oder im passenden Bereich.

## Comments

Aus `../research/tests/e2e-zu-unit-2026-12-08.md` (Abschnitt „Laufzeit jetzt und danach“). Am 2026-12-08 brauchten fünf Fälle ohne Umgebungsfenster unter 1 s, fast alle anderen mindestens 5,6 s unter Last und 5,0 s ohne Last; zusammen etwa 840 s der 1451 s der Stufe `fake` unter Last. Unabhängig vom Umzug in Unit-Tests; kann sofort beginnen und senkt auch die Laufzeit der verbleibenden Smoke-Fälle (Ticket 56).
