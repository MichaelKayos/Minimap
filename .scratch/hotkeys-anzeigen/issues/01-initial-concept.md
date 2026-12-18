---
sessions: ["9404b59a-0583-42ee-ae6d-681346d3d4d9"]
---

# 01: Initial concept

**What to build:** Clarify the goal, users, scope, limits and open questions of the feature together and record them in the spec. Derive the first tickets from it.

**Type:** grilling

**Status:** resolved

## Acceptance criteria

- [x] The spec describes the goal, scope and limits.
- [x] Open questions are answered or recorded as a ticket.
- [x] The first tickets are created.

## Comments

- 2026-12-14: Grilling begonnen. Ausgangslage gelesen: Kürzel-Tabelle in `docs/user-flows.md` (Abschnitt „Tastenkürzel“), Befehls-Register `src/shared/commands.ts` und `src/shared/app-menu-commands.ts`.
- Ziel geklärt: Nachschlagen zuerst, Entdecken als Nebeneffekt (Spec, „Ziel“).
- Öffnen geklärt: `?` außerhalb von Eingaben, dazu Cmd+/ bzw. Ctrl+/ und Menü Hilfe → Tastenkürzel (Spec, „Öffnen“). Offen für den Bau: Ctrl+/ in Claude Code unter Windows prüfen.
- Clickdummy zur Frage „Was enthält die Übersicht“: [prototype/uebersicht/clickdummy.html](../prototype/uebersicht/clickdummy.html) mit [README](../prototype/uebersicht/README.md). Zeigt alle drei Arten (Register-Befehle, ortsgebundene Kürzel, Terminal-Tasten nur unter Windows), nach Bereichen, mit Filter, nur Kürzel des eigenen Systems. Befund: Das Register kennt Kürzel, die in `docs/user-flows.md` fehlen (Ctrl+Shift+T, Zoom).
- Inhalt und Anordnung geklärt (Spec, „Inhalt und Anordnung“): alle drei Arten, nur eigenes System, eine Spalte, Ort als zweite Angabe. Clickdummy auf diese Vorgaben umgestellt.
- Quelle geklärt: Register für Befehle, Katalog für ortsgebundene Kürzel und Terminal-Tasten (Spec, „Quelle der Kürzel“).
- Grenzen geklärt (Spec, „Grenzen“): kein Stapeln von Dialogen, Cmd+/ als Umschalter, Startseite mit eigener Auswahl, abgeschaltete Befehle bleiben sichtbar, Abgrenzung.
- Tickets angelegt: 02 Katalog und Modell, 03 Dialog, 04 Öffnen. Die einzige offene Frage (Ctrl+/ in Claude Code) ist Kriterium von 04. Grilling abgeschlossen.
