# 37: Dialoge: Tastatur, Klarheit, sichtbare Fehler

**Früher:** `ai-workflow/37`

**What to build:** Die Workflow-Dialoge folgen dem Dialog „Neue Session“ und sagen, was sie bewirken (Bericht 4).

**Type:** task

**Blocked by:** 31

**Status:** resolved

## Abnahmekriterien

- [x] Enter allein schickt nichts ab; Strg/Cmd+Enter schickt aus jedem Feld ab; „Abbrechen Esc“ und die Abschick-Taste stehen als Tastenhinweis da; die Aktionsleiste rollt nicht weg.
- [x] Startet der Dialog eine Session, sagt der Knopf es („Anlegen und Session starten“); fehlende Pflichtfelder werden genannt; „(optional)“ einheitlich.
- [x] „Feature einstellen“ ist im Bearbeiten-Dialog ein normaler Knopf und verwirft keine ungespeicherten Änderungen; der Einstellen-Dialog nennt die betroffenen Tickets zuerst.
- [x] Während der Arbeit sagen die Knöpfe „Wird angelegt …“ usw.; Esc bricht dann nicht scheinbar ab.

## Comments

- Aus der UI/UX-Prüfung vom 6. Dezember 2026 (Impeccable `critique`, fünf Berichte für Übersicht, Board, Details, Dialoge und Abläufe).
- Umgesetzt (7. Dezember 2026, Dialog-Rahmen `WorkflowDialog.vue`, „Neues Ticket“/„Neuer Bug“, „Feature bearbeiten“, „Feature einstellen“): Die Tastatur-Regel steht im Rahmen (`dialog-keys.ts`, Unit-Test) und gilt damit auch für „Neues Feature“ und „Workflow konfigurieren“; Kopf und Fuß bleiben stehen, nur die Felder rollen; Beschriftungen 600, „optional“ als leises `<small>`; Schließen-Knopf wie in „Neue Session“. Die Tastenhinweise reicht der Rahmen als Slot-Wert `keys` an den Fuß; „Neues Feature“ und „Workflow konfigurieren“ zeigen sie erst, wenn sie ihn übernehmen. Fehlende Pflichtfelder stehen im Fuß („Noch leer: Was passiert“) und am gesperrten Knopf. „Neues Ticket“ zeigt die künftige Datei unter „Ergebnis“ und erklärt den gewählten Typ. Während des Schreibens sind Esc, Schließen und Abbrechen gesperrt (`busy` am Rahmen).
- Nicht im Fenster geprüft; nur Typecheck, Lint und Unit-Tests. Der E2E-Schritt mit „Ticket anlegen“ bei vorausgewähltem Haken braucht den neuen Knopftext „Anlegen und Session starten“. Status bleibt, bis E2E und ein Blick im Fenster bestätigen.
- Bewusst nicht: Screenshot am Bug (geparkt, 42); nur der Hinweis „Screenshot? Nach dem Anlegen in die Session einfügen.“ bei angehaktem Session-Start.
- Geprüft unter Linux (7. Dezember 2026): Typecheck, Lint, Unit-Tests, E2E `Workflow-Board (workflow-board/09)` in der Stufe `fake` und Screenshots aller Zustände vor und nach der Überarbeitung. Nicht unter macOS und Windows geprüft.
