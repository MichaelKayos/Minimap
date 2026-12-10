# 45: Shell: Gruppe „Terminals“ im Reiter „Sessions“

**What to build:** Der Reiter „Sessions“ der Seitenleiste zeigt offene und beendete Shells in einer eigenen Gruppe „Terminals“; ein Klick öffnet sie wie eine Session (Entscheidung 22).

**Type:** task

**Blocked by:** 42, 35, app-rahmen/39

**Status:** ready-for-agent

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
- 2026-12-10, Triage: Gebaut auf dem Stand von 42 (`b42bbdc9`) im Zweig `feature/terminal-45-46-47-gruppe-kuerzel-titel`, parallel zu 43, 48, 49 und `terminal/25`. Alle Kriterien sind hier baubar; `npm run check` und `quality:change` laufen erst nach dem Zusammenführen.
- 2026-12-10, Triage: Die Gruppe „Terminals“ (Schlüssel `f:terminals`) steht ganz unten, auch nach „In anderer App“, und zählt nie in „braucht dich“. Eine Zeile trägt wie im Clickdummy (Runde 3, Punkt 7) vorn das Terminal-Zeichen statt des Punkts; eine beendete ist gedämpft. Das Zustandswort kommt aus `shellStateWord` (`src/renderer/src/terminal/shell-facts.ts`), damit 43 dort seine Zustände ergänzt; einen Code zeigt die Zeile erst mit 43. Tooltip ist der native `title` der Zeile („Titel · Zustand“), ohne Erklärtext.
- 2026-12-10, Triage: „im Feld“ gilt wie bei Sessions für das gezeigte Raster der Felder (`paneOf`), aktuell (hervorgehoben) ist die Shell im aktiven Feld. Rechtsklick und Umschalt+F10 auf einer Shell zeigen kein Menü: Schließen kommt mit 43, „Öffnen“ allein wäre nur ein zweiter Klick. Enter im Suchfeld öffnet die erste Session oder Shell. Die Überschrift „Terminals“ selbst ist kein Suchtreffer (wie „Ohne Ticket“).
- 2026-12-10, Politur der Shell: Rechtsklick und Umschalt+F10 auf einer Shell zeigen jetzt ein Menü: „Terminal schließen“ (mit derselben Rückfrage wie ✕ auf Kachel und Feld) und bei einer beendeten vorn „Neu öffnen“ (`shellMenuCommands` in `src/shared/commands.ts`). Das schließt die Lücke aus der Triage oben, seit 43 da ist.
