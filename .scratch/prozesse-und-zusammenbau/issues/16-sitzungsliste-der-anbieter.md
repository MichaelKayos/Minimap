# 16: Gemeinsame Sessionliste der Anbieter nach `providers`

**What to build:** `aggregate-sessions.ts`, `direct-aliases.ts`, `session-parts.ts` und `background-instance.ts` ziehen von `src/main/app/` nach `src/main/providers/`.

**Type:** task

**Herkunft:** [prozesse-und-zusammenbau/04](04-fachlogik-aus-dem-zusammenbau.md)

**Status:** needs-triage

## Befund

- `aggregate-sessions.ts` (193 Codezeilen) entscheidet, welcher Anbieter eine Session hat, und führt Listen und Aktionen zusammen. `direct-aliases.ts` übersetzt die IDs direkter Terminals.
- Beide importieren als Funktion nur `providers`; `session-parts.ts` und `background-instance.ts` nur Ports und `src/shared`. Der Umzug braucht keine neue Richtung.

## Abnahmekriterien

- [ ] Die vier Dateien liegen in `src/main/providers/`, der Zusammenbau erreicht sie über dessen `index.ts`.
  - Prüfung: standard · keine der Dateien liegt mehr unter `src/main/app/` · manual
- [ ] Verhalten unverändert: Die Tests der Dateien ziehen in den Spiegel des neuen Ortes und ändern sich nur in Importen.
  - Prüfung: standard · Diff der Tests zeigt nur Pfade und Importe · manual
- [ ] Die Grenzen stimmen: `providers` kennt weiter keine andere Funktion.
  - Prüfung: standard · `npm run quality:change` und ESLint ohne neuen Befund · npm run quality:change

## Comments
