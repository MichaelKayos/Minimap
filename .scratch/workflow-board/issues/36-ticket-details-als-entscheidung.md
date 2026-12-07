# 36: Ticket-Details als Entscheidungsfläche

**Früher:** `ai-workflow/36`

**What to build:** Die Details zeigen zuerst, was als Nächstes zu tun ist, dann den Auftrag, die Kriterien und die Dateien (Bericht 3).

**Type:** task

**Blocked by:** 30, 31, 32

**Status:** resolved

## Abnahmekriterien

- [x] Oben stehen Spalte, Status, Blocker und verknüpfte Sessions mit Status; ein Bug zeigt „Was passiert“, „Was passieren sollte“ und die Schritte; Kommentare sind eingeklappt lesbar.
- [x] Die Fußzeile ist eine Zeile und sagt, was die Aktionen bewirken; „Ticket schließen…“ fragt nach, „Session starten“ bleibt bei Blockern sichtbar mit Grund.
- [x] Konflikte nennen die nicht gespeicherte Änderung, Erfolgsmeldungen verschwinden wieder, Fehler sind rot und werden angesagt; Archivieren nutzt den App-Dialog statt `window.confirm`.
- [x] Das Kreuz heißt „Details ausblenden“; Ticketnummern sind Mono; Dateien hinzufügen braucht weniger Bedienelemente.

## Comments

- Aus der UI/UX-Prüfung vom 6. Dezember 2026 (Impeccable `critique`, fünf Berichte für Übersicht, Board, Details, Dialoge und Abläufe).
- Umgesetzt in `TicketDetails.vue` mit `TicketBrief`, `TicketNotices`, `TicketReferences` und `TicketConfirmDialog` (UI/UX-Runde, 7. Dezember 2026): Statusblock oben (Spalte, Status als Wort mit Tracker-Wert, Blocker mit `#NN`, Sessions mit Statuswort), Bug-Abschnitte und „Auftrag“, Kommentare eingeklappt; Fußzeile mit Hinweiszeile, „Ticket schließen …“ und Archivieren über App-Dialog, Start nach Phase („Umsetzen …“) bleibt gesperrt mit Grund sichtbar; Konflikt nennt die Änderung (rot, `role="alert"`), Rückgängig nach Entfernen von Kriterium und Datei, Strg/Cmd+Enter und Strg/Cmd+1/2. Nicht im Fenster geprüft (Breite der Fußzeile bei 420px nur geschätzt); E2E muss nachgezogen werden. „Neues Ticket“ im Board-Kopf als Standardknopf bei offenen Details (One Light Rule) gehört zum Board.
- Geprüft unter Linux (7. Dezember 2026): Typecheck, Lint, Unit-Tests, E2E `Workflow-Board (workflow-board/09)` in der Stufe `fake` und Screenshots aller Zustände vor und nach der Überarbeitung. Nicht unter macOS und Windows geprüft.
