# 23: Schutz der Pull Requests und Konto der Prüfung an ihren Ort

**What to build:** `pr-removal.ts` zieht nach `src/main/pull-requests/`, `cliVersionOf` und `accountOf` aus `wire-reviews.ts` nach `src/main/independent-review/`.

**Type:** task

**Herkunft:** [prozesse-und-zusammenbau/04](04-fachlogik-aus-dem-zusammenbau.md)

**Status:** needs-triage

## Befund

- `pr-removal.ts` entscheidet, welche Branches und Datensätze ein Entfernen verliert; es kennt nur `pull-requests` und `work-contexts`, was `pull-requests` schon darf.
- `cliVersionOf` und `accountOf` entscheiden mit Merkzeit, welches Konto und welche Fassung die Review nutzt; sie kennen nur `sessions`, was `independent-review` schon darf. Der Rest von `wire-reviews.ts` bleibt.

## Abnahmekriterien

- [ ] Die Teile liegen an den genannten Orten.
  - Prüfung: standard · Durchsicht · manual
- [ ] Verhalten unverändert: Die Tests der Dateien ziehen in den Spiegel des neuen Ortes und ändern sich nur in Importen.
  - Prüfung: standard · Diff der Tests zeigt nur Pfade und Importe · manual
- [ ] Die Grenzen stimmen: keine neue Richtung.
  - Prüfung: standard · `npm run quality:change` und ESLint ohne neuen Befund · npm run quality:change

## Comments
