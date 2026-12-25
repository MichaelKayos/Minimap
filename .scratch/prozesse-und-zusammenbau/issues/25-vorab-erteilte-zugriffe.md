# 25: Vorab erteilte Zugriffe nach `agent-api`

**What to build:** `preGrantWriter`, `forgetClientIn` und `agentsIn` aus `access-parts.ts` ziehen nach `src/main/agent-api/`.

**Type:** task

**Herkunft:** [prozesse-und-zusammenbau/04](04-fachlogik-aus-dem-zusammenbau.md)

**Status:** needs-triage

## Befund

- Sie entscheiden, wie ein vorab erteilter Zugriff in den Einstellungen steht, wann er verschwindet und welche Agenten eine Umgebung hat.
- `agent-api` darf `settings` nicht nutzen; der Schreibweg kommt als schmaler Typ (`get`, `set`).

## Abnahmekriterien

- [ ] Die drei Teile liegen in `src/main/agent-api/`, `access-parts.ts` steckt nur noch zusammen.
  - Prüfung: standard · Durchsicht · manual
- [ ] Verhalten unverändert: Die Tests der Dateien ziehen in den Spiegel des neuen Ortes und ändern sich nur in Importen.
  - Prüfung: standard · Diff der Tests zeigt nur Pfade und Importe · manual
- [ ] Die Grenzen stimmen: keine neue Richtung.
  - Prüfung: standard · `npm run quality:change` und ESLint ohne neuen Befund · npm run quality:change

## Comments
