# 20: Regeln des Befehls `minimap autopilot` nach `autopilot`

**What to build:** Die Regeln des Befehls ohne Fenster ziehen von `src/main/app/` nach `src/main/autopilot/`; der Einstieg bleibt.

**Type:** task

**Herkunft:** [prozesse-und-zusammenbau/04](04-fachlogik-aus-dem-zusammenbau.md)

**Status:** needs-triage

## Befund

- `autopilot-command.ts` liest die Argumente, `autopilot-report.ts` meldet Läufe, `autopilot-status.ts` baut die Statuszeile. Alle drei kennen nur Ports und `src/shared`.
- Aus gemischten Dateien ziehen mit: `checkStart` und die Exitcodes aus `autopilot-check.ts`, `trustedProject` aus `autopilot-project.ts`, `startNeed` aus `autopilot-account.ts`.
- `autopilot-cli.ts`, `autopilot-cache.ts`, `headless.ts` und der Rest der drei gemischten Dateien bleiben: Sie wählen Adapter und lesen das System.

## Abnahmekriterien

- [ ] Die genannten Dateien und Funktionen liegen in `src/main/autopilot/`; `src/main/app/` behält nur Einstieg und Verdrahtung.
  - Prüfung: standard · Durchsicht der verbliebenen Dateien · manual
- [ ] Verhalten unverändert: Die Tests der Dateien ziehen in den Spiegel des neuen Ortes und ändern sich nur in Importen.
  - Prüfung: standard · Diff der Tests zeigt nur Pfade und Importe · manual
- [ ] Die Grenzen stimmen: keine neue Richtung.
  - Prüfung: standard · `npm run quality:change` und ESLint ohne neuen Befund · npm run quality:change

## Comments
