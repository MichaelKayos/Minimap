# 21: Ansprüche und Sessions des Autopiloten nach `autopilot`

**What to build:** `ticket-claims.ts` sowie `autopilotSessions` und `reserveAutomaticFolder` aus `autopilot-parts.ts` ziehen nach `src/main/autopilot/`.

**Type:** task

**Herkunft:** [prozesse-und-zusammenbau/04](04-fachlogik-aus-dem-zusammenbau.md)

**Status:** needs-triage

## Befund

- `ticket-claims.ts` entscheidet, wer ein Ticket hält (Autopilot, Workflow, Session). Es kennt `workflows` und `claude-check`; beide stehen in der Ordnung unter `autopilot` und kennen ihn nicht. Die Richtung wird in `.fallowrc.main.jsonc` eingetragen.
- `autopilotSessions` führt Terminals und native Chats zu einer Sicht zusammen, `reserveAutomaticFolder` prüft und belegt den Ordner.
- `autopilot-parts.ts` und `unattended-start-parts.ts` bleiben als Verdrahtung.

## Abnahmekriterien

- [ ] Die Logik liegt in `src/main/autopilot/`, die Zeile `autopilot` in `.fallowrc.main.jsonc` nennt `claude-check` und `workflows` mit Grund.
  - Prüfung: standard · Lauf ohne Befund · npm run quality:change
- [ ] Verhalten unverändert: Die Tests der Dateien ziehen in den Spiegel des neuen Ortes und ändern sich nur in Importen.
  - Prüfung: standard · Diff der Tests zeigt nur Pfade und Importe · manual

## Comments
