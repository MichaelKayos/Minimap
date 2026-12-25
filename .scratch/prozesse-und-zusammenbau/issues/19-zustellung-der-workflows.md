# 19: Eigene Funktion für die Zustellung der Workflows

**What to build:** Ein neuer Ordner `src/main/workflow-delivery/` nimmt auf, wie ein Schritt eines Workflows eine Session erreicht: `workflow-session-delivery.ts`, `workflow-session-consent.ts`, `workflow-prompt.ts`, `workflow-native-delivery.ts`, `workflow-interactive.ts`, `workflow-account.ts` und `workflow-agents.ts`.

**Type:** task

**Herkunft:** [prozesse-und-zusammenbau/04](04-fachlogik-aus-dem-zusammenbau.md)

**Status:** needs-triage

## Befund

- Diese Logik verbindet `workflows` mit `sessions` und `terminal`. In der Ordnung von `.fallowrc.main.jsonc` darf keine von beiden die andere nutzen; darum liegt sie heute im Zusammenbau.
- `workflow-agents.ts` importiert aus `src/main/ipc/`; die nötigen Teile kommen als eigene, schmale Typen.
- `workflow-actors.ts` ist gemischt: `reserveStep`, `guarded` und `localAuthority` entscheiden über Belegung und Rechte und ziehen in dieselbe Funktion; das Zusammenstecken der Ausführer bleibt in `src/main/app/`.

## Abnahmekriterien

- [ ] `.fallowrc.main.jsonc` hat die Zone `workflow-delivery` mit `index.ts` als Einstieg und `allow: page, providers, sessions, terminal, workflows`; keine Funktion darunter nennt sie.
  - Prüfung: standard · Zone und Zeile vorhanden, Lauf ohne Befund · npm run quality:change
- [ ] Die sieben Dateien und die Entscheidungen aus `workflow-actors.ts` liegen dort, ohne Import aus `src/main/ipc/` oder `src/main/app/`.
  - Prüfung: standard · Durchsicht der Importe · manual
- [ ] Verhalten unverändert: Die Tests der Dateien ziehen in den Spiegel des neuen Ortes und ändern sich nur in Importen.
  - Prüfung: standard · Diff der Tests zeigt nur Pfade und Importe · manual
- [ ] `docs/architecture.md` nennt den Ordner in der Tabelle „Hauptprozess“.
  - Prüfung: standard · Text stimmt mit dem Code überein · manual

## Comments
