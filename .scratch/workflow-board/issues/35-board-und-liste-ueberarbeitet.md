# 35: Board und Liste überarbeitet

**Früher:** `ai-workflow/35`

**What to build:** Kopf, Karten, Liste und eingestellter Zustand des Boards nach der UI/UX-Prüfung (Bericht 2).

**Type:** task

**Blocked by:** 30, 31, 32, 33

**Status:** resolved

## Abnahmekriterien

- [x] Der Kopf hat höchstens ein helles Element: „Neues Ticket“ mit Menü für „Neuer Bug“; bei offenen Details ist er gedämpft. Kopf und Filter brauchen deutlich weniger Höhe.
- [x] Karten sind dichter (Typ nur, wenn nicht Bau-Ticket), Ziehen ist sichtbar angedeutet, Karten lassen sich mit Alt+←/→ verschieben, in der Liste über eine Auswahl der Spalte.
- [x] Eingestellte Features zeigen einen gerahmten Hinweis mit „Wiederbeleben“ statt gesperrter Knöpfe und leerer Spalten; „Kein Ticket passt“ bietet „Filter zurücksetzen“; „Archiv zeigen“ rollt die Archivspalte ins Bild.
- [x] Die Liste behält im schmalen Fenster die Bug-Markierung; die ausgewählte Zeile hat keinen Randstreifen mehr.

## Comments

- Aus der UI/UX-Prüfung vom 6. Dezember 2026 (Impeccable `critique`, fünf Berichte für Übersicht, Board, Details, Dialoge und Abläufe).
- Umgesetzt (7. Dezember 2026, Board-Runde): Kopf mit „Neues Ticket ▾“ als geteiltem Knopf (Menü „Neuer Bug“, `BoardNewMenu.vue`), „Neue Session“ als normaler Knopf, „Bearbeiten“ als ruhiger Symbolknopf am Titel; bei offenen Details ist „Neues Ticket“ nicht mehr hell. Zähler und Treffer in einer Zeile, Filter und Board/Liste in einer; Nullen außer „offen“ ausgeblendet. Karten: Typ nur, wenn nicht Bau-Ticket, eine Zeile Beschreibung, Anfasser bei Zeiger oder Fokus, Alt+←/→ auf dem Titel (mit `moveRefusalOf`, Grund im Hinweis mit `role=status`), in der Liste die Spalte als Auswahl mit den erlaubten Zielen. Eingestellt: gerahmter Hinweis mit „Wiederbeleben“ und Häkchen zum Zurücksetzen der Tickets, keine Anlege-Knöpfe; ein Feature ohne Tickets zeigt einen Hinweis statt leerer Spalten; „Kein Ticket passt“ mit „Filter zurücksetzen“; „Archiv zeigen“ rollt die Archivspalte ins Bild. Liste: Bug-Marke vor dem Titel, wenn die Spalte Typ fehlt; gewählte Zeile mit Fläche und Rahmen statt Randstreifen. Tasten N (Neues Ticket) und / (Suche), nicht in Eingabefeldern. Spaltenkopf mit Info-Knopf: Status, Auffang, was eine Session dort tut (F34).
- Offen: nicht im Fenster geprüft (keine E2E in dieser Runde); die E2E-Schritte für „Neuer Bug“, „Bearbeiten“, eingestellte Features und die Spalte in der Liste müssen an die neuen Bedienelemente angepasst werden.
- Geprüft unter Linux (7. Dezember 2026): Typecheck, Lint, Unit-Tests, E2E `Workflow-Board (workflow-board/09)` in der Stufe `fake` und Screenshots aller Zustände vor und nach der Überarbeitung. Nicht unter macOS und Windows geprüft.
