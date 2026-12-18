# 44: Workflow-Dialoge und Session-Vorlagen als Komponenten prüfen

**Früher:** `testing/91`, davor `codebase-quality/48`

**What to build:** Die Dialoge „Neues Feature“, „Neues Ticket“, „Workflow konfigurieren“ samt Reiter „Vorlagen“, die Vorlagenauswahl und die Rückfrage bei laufender Session haben Komponententests; der lange E2E-Fall zum Anlegen ist auf den Hauptpfad gekürzt.

**Type:** task

**Blocked by:** testing/83, testing/89

**Status:** needs-triage

## Abnahmekriterien

- [x] `NewFeatureDialog.test.ts`, `NewTicketDialog.test.ts`, `FeatureList.test.ts`: Pfadvorschau, „existiert bereits“, Pflichtfeld beim Bug, Suche mit Zähler und Leertext, Voreinstellung „Danach Session starten“ je Dialog (1280, 1686).
- [ ] `TicketState.test.ts`: „Session startet …“ auf der Karte (1686).
- [x] `WorkflowConfigDialog.test.ts`: Abschlussspalte gesperrt mit Grund, Entfernen per Tastatur erreichbar, Basisordner „ungültig“, „gibt es nicht“, „gefunden“, Speichern (1618).
- [x] `ConfigTemplatesTab.test.ts`: Reiter, Listenzeile mit „Repo“ und „Standard“, Anlegen, Einstiege, Standard, Löschen, erste eigene Vorlage fragt nach den Vorgaben (1830, 1915).
- [ ] `TemplatePicker.test.ts`, `TemplateSplitButton.test.ts`: Auswahl, Esc wird verbraucht und der Fokus geht zurück, „Weiter“ füllt den Dialog „Neue Session“, auch mit Datei im Prompt (1963, 5042).
- [x] `StartQuestionDialog.test.ts`: Fokus auf „Zur Session wechseln“, Fokus zurück zur Karte (Rest von 2017).
- [ ] E2E: 1618, 1686, 1830, 1915, 1963, 2017, 5042 entfernt; 1280 gekürzt auf neues Feature mit Session → Vertrauensfrage → Ticket hängt an der Session → Sprung hin und zurück (Ticket 50).
- [x] `npm run check` grün.

## Comments

- Koordinator (2026-12-08): Pfadvorschau, „existiert bereits“, Pflichtfeld beim Bug, Suche mit Zähler und Leertext, Voreinstellung je Dialog gedeckt durch NewFeatureDialog › „zeigt die Vorschau des Pfads …“, „sagt bei einem vorhandenen Ordner „existiert bereits“ …“, „Voreinstellung …“ (2 Tests); NewTicketDialog › „Bug“ › „verlangt „Was passiert“ …“, „Danach gleich eine Session starten“ (9 Tests); FeatureList › „sucht, Enter öffnet den ersten Treffer“ („1 von 2 Features“), „ohne Treffer nennt sie die Suche“.
- Koordinator (2026-12-08): `TicketState.test.ts` bleibt offen: „eine Session startet gerade …“ prüft nur `.state.starting` und dass es keinen Start-Knopf gibt; der Text „Session startet …“ wird nicht behauptet.
- Koordinator (2026-12-08): `TemplatePicker`/`TemplateSplitButton` bleibt offen: Auswahl, Esc (verbraucht, Fokus zurück auf den Pfeil) und Datei im Prompt sind gedeckt; es fehlt „Weiter“ füllt den Dialog „Neue Session“: `EnvironmentView.continueWithFile` (öffnet `openDialog({ prompt: promptOf(…, file) })`) ist in keinem Test, `EnvironmentView.test.ts` stubbt `TemplatePicker` und `NewSessionDialog`, und `NewSessionDialog.test.ts` prüft den vorbefüllten Prompt nur für die Ticket-Vorgabe („Bitte triagieren.“), nicht für Vorlage mit Datei im Prompt (der Test „übergibt bei einer Vorlage ohne Ticket …“ prüft den Prompt „Los.“ nicht).

Aus `../research/tests/e2e-zu-unit-2026-12-08.md`. 2017 wartet heute bis zu 120 s auf eine freie Session; als Unit-Test über die Zeitquelle `now.ts` ohne Warten. Das Kürzen von 1280 betrifft den Timeout aus `testarchitektur/64`; dessen Ursache bleibt dort offen.

### Umsetzung (2026-12-08)

Erledigt sind die Kriterien 3, 4 und 6. Offen bleiben: Kriterium 1 (`NewFeatureDialog.test.ts` und `NewTicketDialog.test.ts` stehen, `FeatureList.test.ts` gehört zu `FeatureList.vue`, das nicht in diesem Auftrag lag: Suche mit Zähler und Leertext fehlen hier); Kriterium 2 (`TicketState.test.ts`, gleiche Begründung); Kriterium 5 (`TemplatePicker.test.ts` und `TemplateSplitButton.test.ts` stehen und prüfen Auswahl, Esc verbraucht, Fokus zurück zum Pfeil, die gemeldete Wahl mit geändertem Text und die Vorschau für `session` mit Datei; dass „Weiter“ den Dialog „Neue Session“ füllt, ist Verdrahtung der Aufrufer (Raster, Explorer) und gehört in deren Komponententests, nicht hierher); die E2E-Kriterien und `npm run check` macht die Koordination.

Herausgezogen (neue Module neben den Komponenten, je mit Unit-Test):
- `new-feature-form.ts` aus `NewFeatureDialog.vue`: Ordnername und Pfadvorschau, Ordnerfehler, „etwas getippt“, Anlegen erlaubt, Vorschau-Gegenstand, Anfrage, Ergebnis zu Meldung, „Fehlendes ergänzen“.
- `new-ticket-form.ts` aus `NewTicketDialog.vue`: fehlende Pflichtfelder, „angefangen“, Dateipfad, Knopfbeschriftung, Anfrage (Ticket und Bug mit Bildern), Ergebnis zu Meldung.
- `alt-submit.ts` (beide Anlegen-Dialoge teilten das Alt+Klick-Flag als doppelter Code).
- `template-picker.ts` aus `TemplatePicker.vue`: Liste mit „Keine Vorlage“, Vorauswahl, Text je Vorlage, gemeldete Wahl, Datei der Vorlage (auch vom Reiter „Vorlagen“ genutzt, vorher doppelt), Ziel, Esc.
- `config-dialog.ts` aus `WorkflowConfigDialog.vue`: Reiter-Tasten, Spalten ändern, hinzufügen, Zuordnung, Prüfung des Basisordners, Speichern erlaubt und Grund, neuer Stand bei geändertem Entwurf, Ergebnis des Speicherns.
- `template-tab.ts` aus `ConfigTemplatesTab.vue`: Entwurf beim Öffnen, ID aus dem Namen, Speichern erlaubt, Zielspalte, Zeile je Einstieg, Verdecken, Ergebnis zu Grund, Zählung der Vorgaben.
- `link-ticket.ts` (Gruppen und Filter von `LinkTicketDialog.vue`), `feature-dialogs.ts` (Bearbeiten und Einstellen), `ticket-images.ts` (Einfügen, Ziehen, Fokus nach dem Entfernen in `NewTicketImages.vue`), `start-question.ts` (`StartQuestionDialog.vue`).
- Hilfen für die Tests: `test-support.ts` (Store mit Konfiguration, Board und Vorlagen).

Tests: 26 neue Testdateien (10 Unit, 16 Komponenten), rund 270 Fälle (Unit: je Modul; Komponenten: `WorkflowDialog`, `ConfigDiscardConfirm`, `ConfigSourceLine`, `ConfigColorPicker`, `ConfigTemplatesTab`, `WorkflowConfigDialog`, `TemplatePicker`, `TemplateSplitButton`, `NewFeatureDialog`, `NewTicketDialog`, `NewTicketImages`, `EditFeatureDialog`, `SunsetFeatureDialog`, `LinkTicketDialog`, `TicketConfirmDialog`, `StartQuestionDialog`). Die Rückfrage und `answerStart` hatte `stores/workflow.test.ts` schon; 2017 braucht kein Warten auf *frei*, weil der Test die Session im Store als `free` setzt.

E2E-Fälle:
- 1618 (Basisordner und Spalten speichern): die Dialog-Aussagen sind gedeckt (Abschlussspalte mit Grund und per Tab erreichbar, „ungültig“, „gibt es nicht“ mit Speichern erlaubt, „Ordner gefunden.“, Spalte umbenennen, beide Haken, kein Prompt-Feld, Speichern mit bereinigtem Pfad). „Neu laden nach Neustart“ deckt `src/main/workflow/config-store.test.ts`. Was am Ende bleibt, ist Boardanzeige (Gamma in „Umsetzen“, Delta ohne Session): Anzeige gehört zu `WorkflowBoard`/`FeatureList`. Entfernbar, sobald diese Tests da sind.
- 1686 („Danach Session starten“ je Dialog): Voreinstellung aus der Konfiguration, letzte Wahl geht vor, Ticket und Bug getrennt, Merken erst beim Anlegen, Abbrechen merkt nichts, `setPreferences` mit `ticketSession`/`bugSession`: gedeckt in `NewTicketDialog.test.ts`; `preferences.test.ts` deckt die Datei. Offen: „Session startet …“ auf der Karte (`TicketState.test.ts`, nicht hier). Entfernbar, wenn `TicketState.test.ts` steht.
- 1830 (Vorlage anlegen, Einstiege, Standard, löschen): gedeckt in `ConfigTemplatesTab.test.ts` (Vorgaben in der Liste, „Vorlagen anlegen …“, ID aus Name, Ort, Einstiege mit „Standard: keine“, „Zum Standard machen“, genaue Anfrage an `saveTemplate`, Löschen mit Rückfrage und gelesenem Stand, „außerhalb geändert“ und „Neu laden“). Nicht mehr geprüft ist, dass „Neuer Bug“ danach „Anlegen + Mein Bug-Check“ nennt: das folgt aus `workflow.defaultTemplate` (Store-Test `workflow.test.ts`, Standard je Einstieg) und dem Knopf in `NewTicketDialog.test.ts`. Entfernbar.
- 1915 (erste eigene Vorlage fragt): gedeckt in `ConfigTemplatesTab.test.ts` („Abbrechen“ schreibt nichts, „Nein“ nur die Vorlage, „Ja“ legt die Vorgaben am selben Ort an, danach keine Frage mehr). Die feste Zahl „13 Vorlagen“ und 14 Dateien hängen am eingebauten Satz und stehen im Test als Zahl des Satzes. Entfernbar.
- 1963 und 5042 (Auswahl für Session ohne Feature und mit Datei): die Auswahl ist gedeckt (Namen der Vorgaben, kein Standard, Prompt beginnt mit `/grilling`, „Keine Vorlage“ zuerst, vorgewählt, fokussiert, Datei im Prompt, geänderter Text und „Weiter“ als gemeldete Wahl, Esc verbraucht, Fokus zurück zum Pfeil). Offen: dass der Dialog „Neue Session“ mit dem Prompt aufgeht und Esc im Fenster des Rasters nicht trifft, und die Menüeinträge im Explorer; das gehört in `NewSessionDialog.test.ts` und die Tests von Raster und Explorer. Bleiben, bis diese stehen.
- 2017 („Mit Optionen…“ und Rückfrage): `StartQuestionDialog.test.ts` deckt Titel, Text, Fokus auf „Zur Session wechseln“, Strg+Enter als dessen Antwort, „Trotzdem neue starten“, Abbrechen mit Fokus zurück zum Auslöser, genau eine Antwort; der Store (`workflow.test.ts`) deckt Start, Wechsel und Alt+Klick. Der Picker-Teil „Mit Optionen…“ ist in `TemplatePicker.test.ts` gedeckt. Offen: der Dialog „Neue Session“ mit Ticket-Block (Komponente nicht hier) und der Fokus zurück auf `button.main` der Karte (Karte gehört zu `TicketState.vue`). Bleibt, bis `NewSessionDialog.test.ts` und `TicketState.test.ts` stehen.
- 1280 (Feature und Ticket anlegen): gekürzt werden kann auf Hauptpfad. Gedeckt sind jetzt Pfadvorschau, „Anlegen + Feature klären“, „existiert bereits“ mit Esc und „Verwerfen“, „Anlegen + Ticket bearbeiten“, der Haken je Konfiguration, Bug-Felder und Pflicht „Was passiert“, kein Typ „bug“ im Ticket-Dialog, Teilzustand. Offen und nicht hier: Suche in der Übersicht mit Zähler und Leertext (`FeatureList.test.ts`), die Karte mit Bug-Markierung (Anzeige).

Verhalten unverändert: Texte, Klassen, Struktur und Ereignisse der Komponenten blieben. Zwei Hinweise: `LinkTicketDialog.vue` fängt ein von `linkSession` geworfenes Versprechen nicht ab (der Store gibt `false` statt zu werfen, daher bisher folgenlos); und `workflow-fixture.ts` (nicht von mir) hat Umlaute in Zeichenketten und lässt `tests/lint/feste-texte.test.ts` scheitern.

- E2E entfernt (Koordinator, 2026-12-08): „legt im Reiter „Vorlagen“ eine Vorlage an, die ihr Einstieg anbietet, und löscht sie wieder (session-templates/06)“; „fragt beim ersten eigenen Speichern, ob die Vorgaben mit angelegt werden, und legt sie bei „Ja“ am selben Ort an (session-templates/09)“. Kriterium bleibt offen. Es bleiben: „speichert Basisordner und Spalten je Umgebung …“ (1618) und „merkt sich „Danach gleich eine Session starten“ je Dialog …“ (1686) wegen der Boardanzeige (Gamma in „Umsetzen“, Delta ohne Session) und „Session startet …“ auf der Karte, die `TicketState.test.ts` nicht ausdrücklich prüft (Entscheidung des Nutzers); „füllt aus dem Raster mit einer Vorlage ohne Feature den Dialog „Neue Session“ vor“ (1963), „öffnet über „Neue Session mit Datei…“ Vorlagen und den Dialog mit der Datei im Prompt“ (5042) und „öffnet über „Mit Optionen…“ den Dialog mit Ticket-Block …“ (2017), weil `NewSessionDialog.test.ts` den vorbefüllten Prompt aus einer Vorlage, die Datei im Prompt und den Ticket-Block nicht prüft und `TicketState.test.ts` den Fokus zurück auf `button.main` nicht (die Notiz oben sagt „bleibt, bis …“). 1280 kürzt Ticket testing/56.

**Koordinator (2026-12-08):** Für 1830 und 1915 fehlten nach der Prüfung (Opus-Subagent, 2026-12-08) aller in 68489fe gestrichenen Fälle gegen die Regel aus Ticket 39 die Bedingungen der Vorlagen-Aktualisierung in `routes/workflow.ts`; jetzt in `src/main/ipc/routes/workflow.test.ts` geprüft.
