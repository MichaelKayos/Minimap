# 48: Workflow-Dialoge und Session-Vorlagen als Komponenten prüfen

**What to build:** Die Dialoge „Neues Feature“, „Neues Ticket“, „Workflow konfigurieren“ samt Reiter „Vorlagen“, die Vorlagenauswahl und die Rückfrage bei laufender Session haben Komponententests; der lange E2E-Fall zum Anlegen ist auf den Hauptpfad gekürzt.

**Type:** task

**Blocked by:** 40, 46

**Status:** needs-triage

## Abnahmekriterien

- [ ] `NewFeatureDialog.test.ts`, `NewTicketDialog.test.ts`, `FeatureList.test.ts`: Pfadvorschau, „existiert bereits“, Pflichtfeld beim Bug, Suche mit Zähler und Leertext, Voreinstellung „Danach Session starten“ je Dialog (1280, 1686).
- [ ] `TicketState.test.ts`: „Session startet …“ auf der Karte (1686).
- [ ] `WorkflowConfigDialog.test.ts`: Abschlussspalte gesperrt mit Grund, Entfernen per Tastatur erreichbar, Basisordner „ungültig“, „gibt es nicht“, „gefunden“, Speichern (1618).
- [ ] `ConfigTemplatesTab.test.ts`: Reiter, Listenzeile mit „Repo“ und „Standard“, Anlegen, Einstiege, Standard, Löschen, erste eigene Vorlage fragt nach den Vorgaben (1830, 1915).
- [ ] `TemplatePicker.test.ts`, `TemplateSplitButton.test.ts`: Auswahl, Esc wird verbraucht und der Fokus geht zurück, „Weiter“ füllt den Dialog „Neue Session“, auch mit Datei im Prompt (1963, 5042).
- [ ] `StartQuestionDialog.test.ts`: Fokus auf „Zur Session wechseln“, Fokus zurück zur Karte (Rest von 2017).
- [ ] E2E: 1618, 1686, 1830, 1915, 1963, 2017, 5042 entfernt; 1280 gekürzt auf neues Feature mit Session → Vertrauensfrage → Ticket hängt an der Session → Sprung hin und zurück (Ticket 56).
- [ ] `npm run check` grün.

## Comments

Aus `../research/tests/e2e-zu-unit-2026-12-08.md`. 2017 wartet heute bis zu 120 s auf eine freie Session; als Unit-Test über die Zeitquelle `now.ts` ohne Warten. Das Kürzen von 1280 betrifft den Timeout aus `workflow-board/45`; dessen Ursache bleibt dort offen.
