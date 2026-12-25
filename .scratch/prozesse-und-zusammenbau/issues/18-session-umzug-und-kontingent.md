# 18: Umzug der Sessiondaten und Kontingent nach `sessions`

**What to build:** `session-migration.ts` und `quota-turns.ts` ziehen von `src/main/app/` nach `src/main/sessions/`.

**Type:** task

**Herkunft:** [prozesse-und-zusammenbau/04](04-fachlogik-aus-dem-zusammenbau.md)

**Status:** needs-triage

## Befund

- `session-migration.ts` (89 Codezeilen, 26 Verzweigungen) plant und prüft den Umzug der Sessiondaten; es kennt nur Ports und `sessions`.
- `quota-turns.ts` entscheidet, wann nach einem Turn das Kontingent neu gelesen wird; es kennt `page` und `providers`, beides darf `sessions` schon.
- `qualify-session-storage.ts` bleibt: Es ist der Aufruf für die Prüfung am echten Speicher und wählt den Adapter.

## Abnahmekriterien

- [ ] Beide Dateien liegen in `src/main/sessions/`.
  - Prüfung: standard · keine liegt mehr unter `src/main/app/` · manual
- [ ] Verhalten unverändert: Die Tests der Dateien ziehen in den Spiegel des neuen Ortes und ändern sich nur in Importen.
  - Prüfung: standard · Diff der Tests zeigt nur Pfade und Importe · manual
- [ ] Die Grenzen stimmen: keine neue Richtung.
  - Prüfung: standard · `npm run quality:change` und ESLint ohne neuen Befund · npm run quality:change

## Comments
