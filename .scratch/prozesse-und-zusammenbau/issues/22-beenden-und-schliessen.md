# 22: Regeln für Schließen und Beenden nach `quit`

**What to build:** `quit-flow.ts`, `quit-drain.ts`, `window-lifecycle.ts` und die Rückfragen aus `native-lifecycle.ts` ziehen nach `src/main/quit/`.

**Type:** task

**Herkunft:** [prozesse-und-zusammenbau/04](04-fachlogik-aus-dem-zusammenbau.md)

**Status:** needs-triage

## Befund

- `quit-flow.ts` (168 Codezeilen, 23 Verzweigungen) ist der Ablauf beim Beenden, `quit-drain.ts` wartet auf die Terminals, `window-lifecycle.ts` entscheidet, was nach dem letzten Fenster geschieht.
- `native-lifecycle.ts` ist gemischt: `confirmHistory`, `allowClose`, `closeNativeWindow` und `nativeHistoryGuard` entscheiden über das Schließen und ziehen mit; `nativeOccupancy` gehört zu `sessions`; `nativePreview` und `nativeRegistry` bleiben.
- `quit` darf `sessions` und `settings` nicht nutzen; was sie davon brauchen, steht als schmaler Typ in `quit`.

## Abnahmekriterien

- [ ] Die genannten Teile liegen in `src/main/quit/` und `src/main/sessions/`; `quit-parts.ts` steckt nur noch zusammen.
  - Prüfung: standard · Durchsicht der verbliebenen Dateien · manual
- [ ] Verhalten unverändert: Die Tests der Dateien ziehen in den Spiegel des neuen Ortes und ändern sich nur in Importen.
  - Prüfung: standard · Diff der Tests zeigt nur Pfade und Importe · manual
- [ ] Die Grenzen stimmen: keine neue Richtung.
  - Prüfung: standard · `npm run quality:change` und ESLint ohne neuen Befund · npm run quality:change
- [ ] Beenden verhält sich in der App wie vorher.
  - Prüfung: standard · E2E-Kern grün · npm run test:e2e:kern

## Comments
