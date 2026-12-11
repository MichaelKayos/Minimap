---
stage: build
---

# 23: Worktree-Kopie eines Tickets in den Ticket-Details und in der Vorschau

**What to build:** Die Ticket-Details zeigen wie die Board-Karte, dass das Ticket aus einem Worktree gelesen wird, und „Datei öffnen“ öffnet die Worktree-Kopie in der Vorschau der App.

**Type:** task

**Blocked by:** 12

**Status:** ready-for-agent

Priorität P2, aus dem UX-Review vom 11. Dezember 2026 (Befund 13).

## Was passiert

Die Board-Karte nennt „im Worktree <name>“ (`BoardWorktreeHint.vue`), die Ticket-Details nicht, obwohl Abhaken, Verschieben und Verknüpfen dort in den Worktree schreiben (Q10). „Datei öffnen“ öffnet eine Worktree-Kopie im Systemeditor, ein Ticket im Hauptordner in der Vorschau (`src/renderer/src/stores/workflow-board.ts`).

## Entwurf

- Derselbe Hinweis „im Worktree <name>“ im Kopf der Ticket-Details.
- „Datei öffnen“ öffnet auch die Worktree-Kopie in der Vorschau; ihr Titel nennt den Worktree.

## Abnahmekriterien

- [x] Ticket-Details eines Tickets mit Worktree-Kopie zeigen „im Worktree <name>“.
- [x] „Datei öffnen“ öffnet die Worktree-Kopie in der Vorschau der App, mit dem Worktree im Titel.

## Comments

- 2026-12-11, aus dem UX-Review der Worktree-Abläufe.
- 2026-12-11: Gebaut in Welle 1, Prüfung am Ende. Commits `1db47d6e` (Hinweis im Kopf der Details), `7c6f9e01` (Hauptprozess: `workflow.showTicketCopy`), `64c2cf95` (Feld der Vorschau).
  - Kopf der Details: `BoardWorktreeHint` wie auf der Karte, eigene Zeile unter Feature und Typ.
  - „Datei öffnen“ (auch „Datei ansehen“ in den Hinweisen) öffnet bei einer Worktree-Fassung ein eigenes Feld `ticketCopy`, nicht mehr das Programm des Systems. Der Hauptprozess bestimmt die Kopie wie beim Schreiben (`copyOfTicket`) und liest sie mit dem Worktree als Wurzel des Datei-Ports (drinnen, Verweise aufgelöst), beobachtet wie jede Vorschau. Gilt keine Kopie mehr, sagt das Feld „gibt es nicht (mehr)“, statt still die Datei im Hauptordner zu zeigen.
  - Nur lesend: Die Vorschau speichert über `preview.save` immer in die Umgebung, Menü der Datei, Erwähnen und Explorer meinen Dateien der Umgebung; derselbe Pfad wie im Hauptordner hätte sonst dort geschrieben. Ein eigener Inhalt statt `file` mit Zusatzfeld, damit nichts davon die Kopie mit der Datei im Hauptordner verwechselt. Das Feld wird nicht in `layouts.json` gemerkt.
  - „Im Standardprogramm öffnen“ (zu groß, keine Vorschau) öffnet die Kopie über `workflow.openTicketFile` wie bisher.
  - Grenze: Das Feld hat keinen Umschalter Gerendert/Quelltext und kein Menü ⋯; Esc führt dort nicht eigens zurück (der Befehl „Zum Raster“ gilt wie überall).
