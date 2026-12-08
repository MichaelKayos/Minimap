# 63: fallow: Grenzen der Architektur einrichten

**What to build:** `fallow list --boundaries` meldet „not configured“. Zonen für `shared`, `ports`, `adapters`, `app`, `ipc`, die Funktionen des Hauptprozesses und die Schichten der Oberfläche prüfen die Architektur in einem Zehntel der Zeit von ESLint und schließen, was `eslint-plugin-boundaries` offen lässt.

**Type:** task

**Status:** ready-for-agent

Bezug: [Review](../../../docs/review/foundation-review.md), Abschnitt 6.1. Plan: [Fundament](../../technik/specs/fundament.md), Welle 1.

## Entwurf

- Zonen und erlaubte Richtungen aus `docs/review/spec.md`, Abschnitt 2.1, in `.fallowrc.jsonc`. Erst mit `fallow guard <datei>` und `fallow architecture --boundaries` ansehen, was die Regeln heute melden.
- Was ESLint schon prüft, doppelt fallow nicht zwingend; Ziel sind die Lücken: das Element `main` (51 flache Dateien und die Funktionsordner sind unbeschränkt) und die Oberfläche (heute ein einziges Element).
- Heutige Verstöße: entweder beheben oder mit Begründung in der Konfiguration ausnehmen; keine `fallow-ignore`-Kommentare im Code (Spezifikation des Bereichs).
- Überschneidung mit dem Ticket „Grenze für `main`“ in diesem Bereich: dort ESLint, hier fallow. Eine der beiden Stellen ist die maßgebliche; die Wahl steht unter `## Comments`.

## Abnahmekriterien

- [ ] `fallow list --boundaries` zeigt die Zonen mit Dateizahlen.
- [ ] `fallow architecture --boundaries` läuft in `npm run check` und ist grün.
- [ ] Ein absichtlicher Verstoß (eine Datei unter `src/shared` importiert aus `src/main`) lässt den Lauf scheitern (geprüft, danach entfernt).
- [ ] `npm run check` grün.

## Comments

- 2026-12-08, angelegt aus dem Review `docs/review/foundation-review.md`, Abschnitt 6.1.
