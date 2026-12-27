# 40: Dateivorschau und Editor als Komponente prüfen

**Früher:** `testing/86`, davor `codebase-quality/43`

**What to build:** `FilePreview.vue` hat Komponententests für Umschalter, Zeilennummern, Hinweise, Bearbeiten, Speichern und Nachladen; die E2E-Fälle dazu sind entfernt oder auf Layout und Zwischenablage gekürzt.

**Type:** task

**Blocked by:** testing/83

**Status:** resolved

## Abnahmekriterien

- [x] `src/renderer/src/components/FilePreview.test.ts` (Renderer-Worker und `CanvasView` gestubbt) prüft:
  - [x] Umschalter Quelltext/Gerendert, Kopfzeilenpfad, Esc emittiert `back` (3477)
  - [x] Zeilennummern in Code und Text, keine in gerendertem Markdown (3964, ohne Layout)
  - [x] Hinweise „gibt es nicht“, „Keine Vorschau“, „nur der Anfang“, „außerhalb des Ordners“ und der Knopf für das Standardprogramm (4086)
  - [x] Tippen setzt `*`, Speichern ruft `api.preview.save` (4205)
  - [x] gerendertes Markdown ohne Textfeld, der Entwurf bleibt beim Umschalten (4258)
  - [x] kein Editor bei `kind: none` oder `truncated` (4284)
  - [x] gescheitertes Speichern zeigt das Banner mit `role=alert`, `*` und Text bleiben (4313)
  - [x] speichert nur in der aktiven Hälfte (4335)
  - [x] stilles Nachladen behält die Auswahl (4597)
  - [x] „Automatisch speichern“ nach der letzten Eingabe, mit Fake-Timern (4755)
  - [x] Banner-Knöpfe „Meine Fassung behalten“ und „Neu laden“ (Rest von 4633)
- [ ] E2E: 4086, 4258, 4284, 4313, 4335, 4597, 4633, 4755 entfernt; 3477, 3964, 4205 auf Layout und Zwischenablage gekürzt (Ticket 50).
- [x] `npm run check` grün.

## Comments

Aus `../research/tests/e2e-zu-unit-2026-12-08.md`. `FilePreview.vue` hat 761 Zeilen; das Mounten ist die größte Einzelinvestition (M), danach je Fall S. Zeigt der Spike in 40, dass `selectionStart` in der DOM-Umgebung nicht trägt, bleibt 4597 E2E. 4313 läuft heute unter Windows nicht (übersprungen).

### Umsetzung (2026-12-08)

**Herausgezogen** (Verhalten, Texte, Klassen und DOM unverändert):

- `preview/editor-session.ts` (neu): Editor-Modell, Auto-Speichern und Wächter zusammen. Daraus kommen `input`, `reloadFromDisk`, `keepMine` (ruft `autoSaver.touch()`), `autoSaveChanged`, `saveNow`, `dispose` und `failedSave` aus `FilePreview.vue`.
- `preview/file-view.ts` (neu): Hinweise „Keine Vorschau“ (`nothingOf`), Standardprogramm, Bild, abgeschnittener Text, angezeigter Text, Canvas-Zustand und -Hinweis, Umschalter, Zeilennummern, Auftrag an den Arbeits-Thread, Ergebnis/ausstehend, Auswahl nach dem Nachladen, Filter für Stände der eigenen Hälfte, Cmd+S nur aktiv.
- `preview/escape.ts` (neu): Esc-Entscheidung und zurück/schließen, gemeinsam für `FilePreview.vue` und `ReadingView.vue`.
- `preview/reading.ts` (neu): Übernehmen, „am Ende“, oberste Zeile, Zusammenführen der dargestellten Nachrichten aus `ReadingView.vue`.
- `preview/link.ts` (neu): Linkklick aus `MarkdownView.vue`.

**Tests:** Unit 54 neue Tests in neuen Dateien (`file-view` 25, `editor-session` 13, `reading` 8, `escape` 4, `link` 4) und einer in einer bestehenden; Komponenten: `FilePreview.test.ts` von 4 auf 39, 12 in `ReadingView.test.ts`, 4 in `MarkdownView.test.ts`, 1 in `LoadingNotice.test.ts`. Der Spike trägt: `selectionStart/End` und Fokus funktionieren in happy-dom (mit `attach`).

**E2E-Fälle:** Alle Aussagen dieser Fälle sind durch Unit- und Komponententests gedeckt, wenn nicht anders vermerkt:

- 4086 (Hinweise, Standardprogramm): gedeckt. Das externe Nachladen selbst deckt „lädt ohne * still nach“ im Smoke.
- 4258 (Markdown nur lesen, Entwurf bleibt): gedeckt.
- 4284 (nur erkannter Text bearbeitbar, `truncated`/`none`): gedeckt.
- 4313 (gescheitertes Speichern): gedeckt (läuft unter Windows ohnehin nicht).
- 4335 (nur aktive Hälfte): gedeckt für das Speichern der Ansicht. Das Ziehen an den Rand ist Ticket testing/56.
- 4597 (stilles Nachladen behält Auswahl): gedeckt für die Auswahl. Der Scrollstand (`scrollTop`) ist Layout und bleibt E2E (Ticket 50).
- 4633 („Meine Fassung behalten“/„Neu laden“): gedeckt.
- 4755 (Auto-Speichern nach der letzten Eingabe, Cmd+S sofort): gedeckt mit Fake-Timern.
- 4786 („pausiert bei einer Änderung von außen, bis im Hinweis gewählt wurde“): gedeckt in `FilePreview.test.ts` und `editor-session.test.ts`; entfällt im E2E.
- 3477, 3964, 4205: Umschalter, Kopfzeilenpfad, Esc, Nummern und Speichern sind gedeckt; bleiben als Layout-/Zwischenablage-/Smoke-Rest in Ticket 50 (Ausrichtung der letzten Zeile, Kopieren ohne Nummern, `scrollLeft`, Menü-Speichern auf Platte).
- E2E entfernt (Koordinator, 2026-12-08): „lädt die Vorschau neu und öffnet anderes im Standardprogramm“; „lässt Markdown gerendert nur lesen und im Quelltext bearbeiten, ohne Änderungen beim Umschalten zu verlieren“; „bearbeitet nur, was die Vorschau als Text erkennt“; „meldet ein gescheitertes Speichern und behält * und Text“; „lässt mit * die Wahl: „Meine Fassung behalten“ oder „Neu laden““; „speichert kurz nach der letzten Eingabe, und Cmd+S speichert weiter sofort“; „pausiert bei einer Änderung von außen, bis im Hinweis gewählt wurde“. Kriterium bleibt offen. Es bleiben: „schreibt nur in die aktive Hälfte“ (4335; der Fall zieht echt an den Rand, Rest ist das Ziehen, das „öffnet die Datei beim Loslassen, hält genau eine Hälfte aktiv und schreibt nur dorthin“ schon prüft, Entscheidung des Nutzers) und „behält beim stillen Nachladen Auswahl und Scrollstand“ (4597; `scrollTop` ist Layout, der Fall wird auf `scrollTop` gekürzt, Ticket 50). 3477, 3964, 4205 kürzt Ticket testing/56.

- 2026-12-18, Prüfung gegen ADR 0022 (testarchitektur/74): Komponententests erledigt, E2E-Kriterium durch ADR 0022 überholt; drei Aussagen sind bewusste Verluste. Empfehlung: **schließen**, wenn der Nutzer die Verluste (unten) hinnimmt.
  - Erledigt: `tests/unit/renderer/src/components/preview/FilePreview.test.ts` besteht (gelesen: „speichert nur in der aktiven Hälfte“, Banner „Das Speichern ist fehlgeschlagen“), dazu `renderer/src/preview/file-view.node.test.ts`. 4086, 4258, 4284, 4313, 4633, 4755 fehlen in der Suite.
  - Journeys statt „gekürzter Fälle“ (testing/46, Zeilen 10-a, 11-a, 11-c, 11-i): 3477, 3964 und das Kopieren ohne Nummern: `tests/e2e/jobs/04-projektdateien-lesen-und-aendern/datei-ansehen.e2e.mjs`, „README und Code stehen in der Vorschau, neue Dateien erscheinen von selbst, kopiert wird ohne Zeilennummern“. 4205 und 4597 (Auswahl und `scrollTop` bleiben beim stillen Nachladen): `datei-aendern-und-speichern.e2e.mjs`, „Ohne * lädt die Datei still nach; mit * bleibt der eigene Text, und Speichern fragt vor dem Überschreiben“ (Schritte „Text markieren und nach unten rollen“, „Auswahl und Scrollstand sind geblieben“). 4335 (nur die aktive Hälfte schreibt) ist laut testing/46 (11-c) Unit-Sache und steht in `FilePreview.test.ts`; die Tastatur der aktiven Hälfte prüft zusätzlich `tests/e2e/jobs/06-nebeneinander-arbeiten/datei-neben-ein-terminal.e2e.mjs`.
  - Rest, laut testing/46 als Verlust (Kat. 4) gebucht und von mir nicht neu bewertet: dass die letzte Zeilennummer auf Höhe der letzten Zeile liegt und die Nummernspalte beim waagerechten Rollen stehen bleibt (Zeile 10-a), und dass die Schreibmarke beim Tippen im sichtbaren Teil bleibt (11-b); beides prüft nichts mehr (happy-dom misst kein Layout). `dateien/22` (needs-triage, „Schreibmarke und Nummern schwankt auf macOS“) betrifft genau den gestrichenen Fall 11-b; ob es geschlossen wird, entscheidet der Nutzer.
  - Die Verweise „Ticket 99“ und „Ticket 56“ in den Kommentaren oben sind veraltet (56 ist heute Job 13).
- 2026-12-18, Nutzer (über testarchitektur/74): Geschlossen wie empfohlen; die drei gebuchten Verluste (Nummernspalte bei der letzten Zeile, Nummernspalte beim waagerechten Rollen, Schreibmarke im sichtbaren Teil) nimmt der Nutzer hin.
