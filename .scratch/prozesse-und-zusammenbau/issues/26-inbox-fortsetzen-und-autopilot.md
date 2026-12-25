# 26: Rückfragen des Autopiloten nach `agent-inbox`

**What to build:** `resume.ts` und `autopilot.ts` aus `src/main/ipc/plugins/inbox/` geben ihre Entscheidungen an `src/main/agent-inbox/` ab.

**Type:** task

**Herkunft:** [prozesse-und-zusammenbau/04](04-fachlogik-aus-dem-zusammenbau.md)

**Status:** needs-triage

## Befund

- Beide liegen in der Zone `assembly` und entscheiden, ob eine Antwort zugestellt ist oder die Session fortgesetzt wird.
- Der Haupt-Teil einer Erweiterung ist Zusammenbau wie `src/main/app/`: Er meldet Routen an und reicht Teile weiter.
- `agent-inbox` darf nur `agent-profiles` nutzen; Sessions und Läufe kommen als schmale Typen.

## Abnahmekriterien

- [ ] Die Entscheidungen liegen in `src/main/agent-inbox/`; im Haupt-Teil bleibt das Weiterreichen.
  - Prüfung: standard · Durchsicht · manual
- [ ] Verhalten unverändert: Die Tests der Dateien ziehen in den Spiegel des neuen Ortes und ändern sich nur in Importen.
  - Prüfung: standard · Diff der Tests zeigt nur Pfade und Importe · manual
- [ ] Die Grenzen stimmen: keine neue Richtung.
  - Prüfung: standard · `npm run quality:change` und ESLint ohne neuen Befund · npm run quality:change

## Comments
