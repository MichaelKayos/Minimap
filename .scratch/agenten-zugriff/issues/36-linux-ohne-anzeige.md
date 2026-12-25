# 36: Läuft `minimap serve` unter Linux ohne Anzeige?

**What to build:** Ein Lauf in der CI unter Linux ohne Anzeige startet `minimap serve` und fragt `core.status`; das Ticket hält fest, ob das Programm der App dort läuft und was es dafür braucht.

**Type:** task

**Blocked by:** 34

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 2 · Entscheidungen 20, 157

**Anforderungen:** A1

Der Spike lief nur unter Windows; die E2E-Läufe unter Linux starten sich heute unter `xvfb-run`. Beide Ausgänge schließen das Ticket (E20): Ein Scheitern an Electron hält das Inkrement nicht auf.

## Abnahmekriterien

- [ ] Ein Lauf der CI unter Linux ohne `xvfb` und ohne `DISPLAY` startet `minimap serve` aus dem gebauten Programm und fragt `core.status` über die CLI. Die Antwort unter `## Answer` nennt den Lauf mit Link und sein Ergebnis: die Hülle der Antwort oder die Fehlerzeilen des Starts.
  - Prüfung: standard · Der verlinkte Lauf zeigt den Start ohne Anzeige und die Antwort oder den Fehler · manual
- [ ] Die Antwort zieht die Folge aus dem Ergebnis. Läuft der Kern, nennt sie die Schalter, die Electron dafür braucht, und schlägt vor, wo der Lauf dauerhaft läuft (je Push oder im Nachtlauf). Scheitert der Start an Electron, nennen der Plan und der Abschnitt „Zielarchitektur“ in `docs/architecture.md` den Befund unter „Offen“ mit Verweis auf dieses Ticket.
  - Prüfung: review · Schalter und Laufzeit stehen im Lauf, oder der offene Punkt steht an beiden Stellen · manual

## Comments

- 2026-12-24: Von einer Recherche zu einer Aufgabe gemacht (E157), damit ein Orchestrator-Lauf das Ticket baut. Kriterien unverändert.
