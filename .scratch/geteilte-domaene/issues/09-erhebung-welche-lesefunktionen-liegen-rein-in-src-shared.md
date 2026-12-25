# 09: Erhebung: Welche Lesefunktionen liegen rein in `src/shared`?

**What to build:** Eine Erhebung nennt für Tickets, Board, Pull Requests, Workflows, Agenten und die Spur von Anforderung zu Ticket, welche Lesefunktionen heute ohne Electron, ohne Ports und ohne Zustand in `src/shared` liegen und was dafür fehlt.

**Type:** research

**Status:** resolved

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 12 · Entscheidungen 68, 107, 141

**Anforderungen:** A13

## Abnahmekriterien

- [x] Eine Tabelle unter `.scratch/architecture/research/einordnung/` nennt je Abfrage die Funktion, ihre Datei und ob sie rein ist; für jede, die es nicht ist, was zu verschieben wäre.
  - Prüfung: review · Tabelle im Abschnitt „Projekt-Kit“ des Plans · manual
  - Beleg: manuell · Tabelle: [g-projekt-kit](../../architecture/research/einordnung/g-projekt-kit.md), Abschnitte „Tabelle“ und 3
- [x] Die Erhebung nennt die Größe des Bündels als Schätzung und ob `scripts/dev/wertstrom.mjs` und der Parser der Tickets dieselben Funktionen nutzen.
  - Prüfung: review · Absatz im Plan · manual
  - Beleg: manuell · Abschnitt 5 der Erhebung: gemessen 234 KB minifiziert für alle Abfragen, geschätzt rund 250 KB mit Befehlen; Abschnitt 4: `scripts/lib/wertstrom.mjs` nutzt dasselbe Modul `plan-trace.ts` wie die Projektkarte
- [x] Braucht eine Abfrage einen Umbau, entsteht dafür ein Ticket im Bereich; 10 nennt es als Blocker.
  - Prüfung: review · Tickets im Bereich · manual
  - Beleg: manuell · Umbauten als eigene Tickets: 12, 13, 14, 15, 16; 10 nennt sie als Blocker

## Comments

- 2026-12-24: Erhebung von einem Recherche-Agenten am 24. Dezember 2026; der Nutzer hat den Schnitt mit E141 entschieden. Geschlossen nach E112.
