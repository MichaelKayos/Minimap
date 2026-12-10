# 45: Shell: Gruppe „Terminals“ im Reiter „Sessions“

**What to build:** Der Reiter „Sessions“ der Seitenleiste zeigt offene und beendete Shells in einer eigenen Gruppe „Terminals“; ein Klick öffnet sie wie eine Session (Entscheidung 22).

**Type:** task

**Blocked by:** 42, 35, app-rahmen/39

**Status:** needs-triage

Plan: [Shell](../specs/shell.md), Entscheidung 2.

## Entwurf

- Baum: `src/renderer/src/sessions/session-tree.ts` kennt heute Features, Tickets und „Ohne Ticket“ (`LOOSE_KEY`). Eine neue Gruppe mit eigenem Schlüssel (etwa `f:terminals`), als letzte Gruppe nach „Ohne Ticket“; Vorschlag, im Clickdummy (28) zu bestätigen.
- Zeilen zeigen wie bei Sessions nur einen Punkt; das Wort (*offen*, *beendet (Code n)*) steht im `aria-label` und im Tooltip (`SessionTree.vue`).
- Die Gruppe zählt nicht in „braucht dich“ (`needsYou`).

## Abnahmekriterien

- [ ] Gibt es Shells, steht die Gruppe „Terminals“ / „Terminals“ im Reiter, sonst nicht.
- [ ] Jede Shell ist eine Zeile mit ihrem Titel; das Zustandswort steht im `aria-label` und im Tooltip.
- [ ] Klick öffnet die Shell wie in Entscheidung 22; steht sie schon in einem Feld, wird es aktiv, und die Zeile ist gedämpft mit „im Feld“ wie eine Session.
- [ ] Tastaturbedienung und Einklappen wie bei den anderen Gruppen.
- [ ] Die Suche „Session suchen“ findet Shells nach Titel.
- [ ] Test für den Baum mit und ohne Shells.
- [ ] `npm run check` und `npm run quality:change` grün.

## Comments

- 2026-12-09, angelegt aus dem Grilling zur Shell; die Gruppe wünschte der Nutzer nach dem Grilling.
