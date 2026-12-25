# 24: Arbeit und Fenster einer Sandbox nach `sandbox`

**What to build:** Was beim Löschen und Behalten einer Sandbox über laufende Arbeit und Fenster entscheidet, zieht nach `src/main/sandbox/`.

**Type:** task

**Herkunft:** [prozesse-und-zusammenbau/04](04-fachlogik-aus-dem-zusammenbau.md)

**Status:** needs-triage

## Befund

- `sandbox-windows.ts` schließt die Fenster einer Sandbox mit Zeitgrenze, `removalWindows` in `sandbox-removal-parts.ts` fragt sie und öffnet sie wieder.
- `sandbox-deletion-parts.ts` (185 Codezeilen) enthält `listingsOf`, `unsavedTexts` und das Zählen laufender Arbeit.
- `sandbox` darf nur `setup` nutzen. Fenster, Terminals und Sessions kommen als schmale Typen von `sandbox`; der Zusammenbau reicht sie hinein.

## Abnahmekriterien

- [ ] Die genannten Teile liegen in `src/main/sandbox/`; die `sandbox-*-parts.ts` reichen nur noch weiter.
  - Prüfung: standard · Durchsicht der verbliebenen Dateien · manual
- [ ] Verhalten unverändert: Die Tests der Dateien ziehen in den Spiegel des neuen Ortes und ändern sich nur in Importen.
  - Prüfung: standard · Diff der Tests zeigt nur Pfade und Importe · manual
- [ ] Die Grenzen stimmen: `sandbox` nutzt weiter nur `setup`.
  - Prüfung: standard · `npm run quality:change` und ESLint ohne neuen Befund · npm run quality:change

## Comments
