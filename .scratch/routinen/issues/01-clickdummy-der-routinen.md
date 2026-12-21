# 01: Clickdummy der Routinen

**What to build:** Ein Clickdummy aus den echten Komponenten der App zeigt den Bereich „Routinen“: Liste nach Zuständigen, Seite einer Routine, Editor, „Erledigt“ und Neuzuweisen mit Diff und den eigenen fälligen Routinen in der Inbox.

Plan: [Routinen](../spec.md), D1, D2, D4, D5, D6, D7, D11, V2, V3, V8.

**Type:** prototype

**Status:** ready-for-human

## Abnahmekriterien

- [ ] Der Clickdummy liegt unter `.scratch/routinen/prototype/routinen/main.ts`, startet mit `npm run clickdummy -- routinen/routinen` und baut mit `npm run clickdummy:build -- routinen/routinen` (Rezept `docs/howto/clickdummy.md`). Die gebaute HTML-Datei wird nicht committet.
  - Prüfung: standard · beide Befehle laufen ohne Fehler, `dist/clickdummy.html` öffnet über `file:///` · manual
- [ ] Der Ribbon zeigt „Routinen“ direkt nach dem Feature Backlog (D7).
  - Prüfung: standard · Reihenfolge im Ribbon gesehen · manual
- [ ] Die Liste gruppiert nach Zuständigen; eine Adresse ohne Kontakt steht als nackte ID (D1), ein Agent als `agent:<id>` mit seinem Profilnamen, wo die Beispieldaten einen haben.
  - Prüfung: standard · Gruppen für zwei Menschen und einen Agenten gesehen · manual
- [ ] Jede Routine zeigt ihren Zustand als Wort: *fällig*, *überfällig seit N Tagen*, *erledigt · wieder am …*, *geplant* (V3), *pausiert* und *ungültig · Grund* (D4). Kein Zustand nur als Farbe.
  - Prüfung: critical · jeder der sechs Zustände in den Beispieldaten sichtbar, Nutzer nimmt die Wörter ab · manual
- [ ] Die Seite einer Routine zeigt Titel, Zuständigen, Rhythmus, nächste Fälligkeit, letzte Erledigung mit Person, die Schritte als Markdown und, wenn genannt, den Workflow oder die Vorlage mit „Starten“.
  - Prüfung: standard · Seite einer Routine mit Vorlage und einer ohne gesehen · manual
- [ ] „Erledigt“ und „Neu zuweisen“ zeigen zuerst den Diff der Datei und schreiben erst auf Klick (D5, D11). Danach zeigt die Liste den neuen Zustand.
  - Prüfung: critical · Diff mit `last_done`/`last_done_by` bzw. `assignee` gesehen, Nutzer nimmt den Ablauf ab · manual
- [ ] Der Editor legt eine neue Routine an und ändert Felder; ein ungültiges `every` (`3x`) zeigt den Grund am Feld (D10).
  - Prüfung: standard · Anlegen und Fehler am Feld durchgespielt · manual
- [ ] Die Inbox zeigt eigene fällige Routinen leise in einer Gruppe „Routinen“, ein Eintrag je Routine, ohne Zähler am Ribbon (D6, V8). Fremde Routinen stehen dort nicht.
  - Prüfung: critical · Nutzer nimmt Ort und Ruhe der Einträge ab · manual
- [ ] Der Nutzer nimmt den Clickdummy ab; ändert er dabei eine der bestätigten Entscheidungen V1–V9, steht die Änderung in der Spec und in Ticket 02.
  - Prüfung: critical · Abnahme des Nutzers im Ticket vermerkt · manual
- [ ] Texte aus dem Katalog `src/shared/i18n/` wie im Rezept, neue Texte in de und en; keine erklärenden Hinweissätze.
  - Prüfung: standard · Umschalten auf Englisch zeigt keine deutschen Reste · manual

## Comments
