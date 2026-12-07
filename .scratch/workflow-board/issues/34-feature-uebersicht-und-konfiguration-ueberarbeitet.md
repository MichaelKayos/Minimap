# 34: Feature-Übersicht und Konfiguration überarbeitet

**Früher:** `ai-workflow/34`

**What to build:** Übersicht, „Neues Feature“ und „Workflow konfigurieren“ nach der UI/UX-Prüfung (Bericht 1 und 5, Abschnitt Konfiguration).

**Type:** task

**Blocked by:** 33

**Status:** resolved

## Abnahmekriterien

- [x] Kopf mit Basisordner und Zählung; leerer Zustand mit „Neues Feature“; Fehler zum Basisordner als gerahmte Hinweise.
- [x] „Neues Feature“ hat das Häkchen „Gleich eine Session starten“ und die Knopfbeschriftung folgt ihm.
- [x] „Workflow konfigurieren“ ist ruhig, fragt vor dem Verwerfen geänderter Eingaben, hat einen klaren Einstieg, einheitlich „Basisordner“, einklappbare Vorlagen mit „Vorgabe wiederherstellen“ und warnt, wenn `{{auftrag}}` fehlt.
- [x] Zählung „6 offen, davon 2 blockiert · 1 geschlossen“; Abstände, Fokus und Kontraste nach DESIGN.md.

## Comments

- Aus der UI/UX-Prüfung vom 6. Dezember 2026 (Impeccable `critique`, fünf Berichte für Übersicht, Board, Details, Dialoge und Abläufe).
- Umgesetzt (7. Dezember 2026): Kopf mit Basisordner, Zahl der Features und offenen Tickets; Zeilen mit „N braucht dich“/„N läuft“ und nach Bedarf sortiert; Zählung „6 offen, davon 2 blockiert · 1 geschlossen“ (blockiert gedämpft mit Schloss, Balken ohne Statusfarben); leerer Zustand mit „Neues Feature“ als einzigem hellen Knopf, Fehler zum Basisordner gerahmt; Strg/Cmd+F setzt den Fokus in die Suche. „Neues Feature“: Haken „Gleich eine Session starten“ (Vorgabe aus der Konfiguration), Knopf „Anlegen und Session starten“ bzw. „Feature anlegen“, Rückfrage vor dem Verwerfen. „Workflow konfigurieren“: Rückfrage vor dem Verwerfen, kurzer Einstieg, „Basisordner“, ein Farbfeld mit Popover statt sechs, sichtbarer Grund und eigenes Symbol beim Entfernen, einklappbare Vorlagen mit „Vorgabe wiederherstellen“ und Warnung bei fehlendem Platzhalter, „Speichern“ statt „Übernehmen“.
- Offen: nicht im Fenster geprüft (keine Screenshots in diesem Lauf). Strg/Cmd+N für „Neues Feature“ entfällt, weil es im Menü schon „Neue Session“ ist. Abstände in WorkflowView.vue und WorkflowDialog.vue (Bericht 1, F21) gehören nicht zu diesem Teil.
- Geprüft unter Linux (7. Dezember 2026): Typecheck, Lint, Unit-Tests, E2E `Workflow-Board (workflow-board/09)` in der Stufe `fake` und Screenshots aller Zustände vor und nach der Überarbeitung. Nicht unter macOS und Windows geprüft.
