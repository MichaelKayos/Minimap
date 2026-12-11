# Design Studio ausprobieren

[Clickdummy öffnen](clickdummy.html). Eine Datei, läuft direkt im Desktop-Browser, ohne Netz. Farben, Knöpfe, Seitenleiste, Baumzeilen, Kontextmenü und Dialoge sind aus der App kopiert, über den Clickdummy der Worktrees (`../../../worktree-management/prototype/worktrees/`). Die rechte Seitenleiste folgt `EnvironmentView.vue` und `RightSidebarContent.vue` aus PR 20 (`b1958ccd`). Grundlage sind die Entscheidungen Q1–Q22 in [`../../spec.md`](../../spec.md) und Ticket [02](../../issues/02-clickdummy-design-studio.md).

Ordner, Bereiche und die Clickdummies unter „Nicht eingerichtet“ stammen aus diesem Repo (Stand 11. Dezember 2026). Das Kundenportal im Browser, Sessions, Rückmeldungen, Aufträge und Belege sind erfunden. Das Terminal in der rechten Seitenleiste ist nur angedeutet. Nichts wird gespeichert; die Prototyp-Leiste zeigt, was Minimap nach `.minimap/studio/` schreiben würde.

## Zum Durchklicken

1. **Reiter „Studio“** (linke Seitenleiste, Q17): Prototypen mit Quelle, Session und Zahl offener Rückmeldungen. Darunter „Nicht eingerichtet“: echte Clickdummies dieses Repos. Ein Klick richtet sie ein und öffnet sie (Q7). Das Plus bietet „Dev-URL hinzufügen …“ (nur lokale Adressen) und „Prototyp erstellen …“ (Dialog „Neue Session“ mit Vorlage „Clickdummy“, Q8). Rechtsklick oder Umschalt+F10 an einem Prototyp: Öffnen, Session wechseln, Neue Session, Entfernen. Im Reiter „Dateien“ bietet ein Klick auf eine HTML-Datei „Im Studio öffnen“.
2. **Browser-Ansicht** (Q2): Tableiste, Zurück/Vorwärts/Neu laden, Adresse mit Herkunft (Datei, Lokaler Server, HTTPS, Prüftab), Marker, Viewport. Neue Tabs starten mit „An Fläche anpassen“.
3. **Markieren**: „Elemente markieren“ fängt Klicks ab (die Seite navigiert nicht), bis zu 8 Ziele, „Elementliste …“ als Tastaturweg. „Bereich markieren“: ziehen oder „Bereich eingeben …“. Enter startet den Kommentar, Esc leert erst die Auswahl und verlässt dann den Modus.
4. **Spalte** „Rückmeldungen (n)“ / „Aufträge (n)“ (Q11): Filter, Suche, Häkchen für den Auftrag, Detail mit Zielen, „Zum Ziel“, „Neu zuordnen“, „Erledigen“. Unter etwa 700 px Breite der Ansicht wird sie eine Schublade.
5. **Auftrag** (Q10): „Auftrag erstellen …“ zeigt Session, Anweisung, Rückmeldungen, Aufnahmen und den Text der Datei `.minimap/studio/handoffs/ho-NN.md`. Ist die Session *frei*, tippt Minimap den Verweis ins Terminal der rechten Seitenleiste. *Läuft* sie, steht der Auftrag als „Wartet“ (mit „Zurückhalten“) und geht raus, sobald sie frei ist. Ist sie beendet, gibt es „Fortsetzen und senden“.
6. **Ergebnis** (Q15): „Agent schreibt Ergebnis“ trägt je Rückmeldung eine Agentennotiz in den Auftrag ein. Die Rückmeldungen stehen dann auf „zur Prüfung“ (Marker amber), die Seite springt auf Fassung B. Erledigen und Wieder öffnen bleiben beim Nutzer.
7. **Prüftab** (Stufe 3, Q19): Im Auftrag „Prüftab freigeben …“ mit „Nur beobachten“ oder „Lesen und testen“. Danach öffnet sich ein eigener Tab „Prüftab“. „Agent klickt“ wird bei „Nur beobachten“ abgewiesen, „Agent prüft“ legt einen Beleg an. Nach „Widerrufen“ wird jede weitere Operation abgewiesen; Belege bleiben.
8. **Rechte Seitenleiste** (Q9): Sie folgt dem aktiven Tab. Ohne Session zeigt sie „Session zuordnen …“ und „Neue Session …“. Mit „Session ist als Feld offen“ zeigt sie nur Name, Status und „Im Feld öffnen“. Das Symbol oben rechts in der Titelzeile blendet sie aus.

## Prototyp-Leiste

„Prototyp“ in der Titelzeile. Sie hat diese Teile:

- Szenarien C01–C11.
- Ereignisse:
  - Session frei, läuft oder beendet
  - Ergebnis
  - fremde Änderung an 01
  - Datei geändert
  - Datei des neuen Prototyps entsteht
  - Agent prüft oder klickt
  - Gast stürzt ab
  - Neu starten
- Fassungen A, B, B mehrdeutig und B Ziel fehlt der Seite.
- Schalter:
  - Dev-Server aus
  - HTTPS aus
  - Session als Feld offen
  - Viele (40 Rückmeldungen, 8 Tabs, sehr langer Name)
- Das Protokoll der Dateien, die Minimap schreiben würde.

## Direkt in einen Zustand

| Hash | Zustand |
|---|---|
| `#c=C01` | Prototyp erstellen (Dialog „Neue Session“) |
| `#c=C02` | Kundenportal, Durchsuchen |
| `#c=C03` | Elementliste per Tastatur |
| `#c=C04` | Mobil, Bereich markieren |
| `#c=C05` | Fassung B mehrdeutig, Rückmeldung 03 mit Kandidaten |
| `#c=C06` | Auftrag an freie Session |
| `#c=C07` | Auftrag an laufende Session (Wartet) |
| `#c=C08` | Zugestellter Auftrag, Prüftab freigeben |
| `#c=C09` | Ausgangslage für „Neu starten“ |
| `#c=C10` | Rückmeldung 01 in Bearbeitung; dann „Fremde Änderung an 01“ und Speichern |
| `#c=C11` | Ergebnis eingetragen, Rückmeldungen zur Prüfung |
| `#stress` | Viele |
| `&panel` | Prototyp-Leiste offen (z. B. `#c=C08&panel`) |

## Geprüft (Runde 1, 11. Dezember 2026)

- **Automatisch durchgeklickt** mit Playwright in Edge bei 1280 × 900 (25 Prüfungen grün, keine Skriptfehler). Abgedeckt waren:
  - Durchsuchen und Markieren (C02)
  - Rückfrage beim Verwerfen eines Entwurfs (G2)
  - Bereich ziehen (C04)
  - Senden an eine freie Session (C06)
  - „Wartet“ bis die Session frei ist (C07)
  - Freigabe, Abweisung bei „Nur beobachten“ und Widerruf (C08)
  - Konflikt (C10)
  - Kandidat bestätigen ergibt r2 (C05)
  - Dev-URL nur lokal, Session zuordnen, Clickdummy einrichten, Stress-Datensatz
- **Nur als Screenshot angesehen:**
  - bei 1280, 1030 und 700 px: Grundzustand
  - bei 1280 px: C01, C03, C05, C06, C08, C10, C11 und „Viele“

Nicht nachgebaut sind:
- das Board als Einstieg
- das Verschieben der Session in ein Feld
- echte Fokusführung mit Screenreader
