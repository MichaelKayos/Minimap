# 17: Konten einer Session nach `providers`

**What to build:** `account-ids.ts`, `account-sessions.ts`, `account-watchers.ts` und `account-instances.ts` ziehen von `src/main/app/` nach `src/main/providers/`.

**Type:** task

**Herkunft:** [prozesse-und-zusammenbau/04](04-fachlogik-aus-dem-zusammenbau.md)

**Blocked by:** prozesse-und-zusammenbau/16

**Status:** needs-triage

## Befund

- Sie entscheiden, wem eine Session gehört, führen Liste, Verlauf und Wächter mehrerer Konten zusammen und halten das Register der Konten.
- Zwei Importe passen dort nicht: `account-ids.ts` nimmt `sha256OfText` aus `src/main/adapters/node-hash`, `account-instances.ts` nimmt `createStateSource` aus `src/main/page/`. Beides kommt als Parameter vom Zusammenbau.
- `account-parts.ts` bleibt: Es steckt die Teile zusammen.

## Abnahmekriterien

- [ ] Die vier Dateien liegen in `src/main/providers/` und importieren weder Adapter noch `src/main/page/`.
  - Prüfung: standard · Durchsicht der Importe · manual
- [ ] Verhalten unverändert: Die Tests der Dateien ziehen in den Spiegel des neuen Ortes und ändern sich nur in Importen.
  - Prüfung: standard · Diff der Tests zeigt nur Pfade und Importe · manual
- [ ] Die Grenzen stimmen: `providers` kennt weiter keine andere Funktion.
  - Prüfung: standard · `npm run quality:change` und ESLint ohne neuen Befund · npm run quality:change

## Comments
