# Design Studio ausprobieren

[Clickdummy öffnen](clickdummy.html). Eine Datei, läuft direkt im Desktop-Browser, ohne Netz. Farben, Knöpfe, Seitenleiste, Baumzeilen, Kontextmenü und Dialoge sind aus der App kopiert, über den Clickdummy der Worktrees (`../../../worktree-management/prototype/worktrees/`). Die rechte Seitenleiste folgt `EnvironmentView.vue` und `RightSidebarContent.vue` aus PR 20 (`b1958ccd`). Grundlage sind die Entscheidungen Q1–Q22 und N1–N15 (Runde 2) in [`../../spec.md`](../../spec.md) und Ticket [02](../../issues/02-clickdummy-design-studio.md).

Ordner, Bereiche und die Clickdummies unter „Nicht eingerichtet“ stammen aus diesem Repo (Stand 11. Dezember 2026). Das Kundenportal im Browser, Sessions, Rückmeldungen, Aufträge und Belege sind erfunden. Der Agenten-Chat folgt dem Clickdummy aus PR 20 (`.scratch/native-agent-sessions/`); Anbieter, Modelle und Läufe sind erfunden, das Terminal ist n## Zum Durchklicken

1. **Aufteilung** (N6): Im Studio ist die linke Seitenleiste eingeklappt (Symbol links in der Titelzeile; ab 1440 px offen). Bei 1280 px: Seite rund 600 px, Spalte 300 px, Chat 380 px. Bei 1030 px gibt es keine Spalte im Studio; die rechte Leiste hat die Reiter „Chat“ und „Rückmeldungen (n)“.
2. **Reiter „Studio“** (linke Seitenleiste, Q17): Prototypen mit Quelle, Session und Zahl offener Rückmeldungen; „Nicht eingerichtet“ mit echten Clickdummies dieses Repos (Q7). „Prototyp erstellen …“ öffnet „Neue Session“ mit Art (bevorzugte Art aus den Einstellungen, N9) und Anbieter.
3. **Browser-Ansicht und Markieren** (Q2): wie Runde 1. Marker „zur Prüfung“ sind nicht mehr amber, sondern umrandet (N7).
4. **Auftrag im Chat** (N2): Häkchen an Rückmeldungen werden Chips im Composer, die Anweisung ist vorbelegt. Ein Chip lässt sich mit × entfernen (hebt das Häkchen auf). „Senden“ legt `handoffs/ho-NN.md` an; im Verlauf steht die Nachricht mit Chips und dem Verweis, darunter der Lauf mit „Zugestellt“, sobald der Anbieter ihn angenommen hat (N10). Die Rückmeldungen stehen auf *zugewiesen*.
5. **Warteschlange** (N5): Läuft die Session, wird aus „Senden“ „Einreihen“; über dem Eingabefeld steht „Wartet“ mit „Zurückhalten“. Höchstens ein Auftrag je Session. Nach „Neu starten“ steht er auf „Zurückgehalten“ und geht nicht von selbst raus.
6. **Ergebnis an der Rückmeldung** (N3, N4): „Agent meldet Ergebnis“ trägt je Rückmeldung eine Agentennotiz mit „nicht geprüft“ oder „im Prüftab geprüft“ ein; der Lauf im Chat zeigt nur sein Ende und Chips zu den Rückmeldungen. „Lauf endet ohne Ergebnis“ setzt *zur Prüfung* mit „Keine Agentennotiz“; „Lauf unterbrochen“ lässt sie *zugewiesen* (N11).
7. **Prüftab** (Q19): am Lauf „Prüftab freigeben …“. Der Prüftab hat eine eigene Leiste mit Umfang, „Steuerung übernehmen“ und „Widerrufen“; Abweisungen und Belege stehen am Lauf.
8. **Erlaubnis** (PR 20): „Agent fragt nach Erlaubnis“ setzt die Session auf *braucht dich* und zeigt eine Entscheidungskarte mit „Ablehnen“ und „Einmal erlauben“.
9. **Terminal-Session** (N1, Rückfall): Prototyp „Kundenportal (Dev)“. Unten in der Spalte „Auftrag erstellen …“ öffnet eine Vorschau der Auftragsdatei in der Spalte; „Senden“ tippt den Verweis ins Terminal, der Auftrag steht als „Gesendet“ über der Liste.
10. **Fähigkeiten** (N12, N15): Profil „Nur lesen“ sperrt „Senden“. Eine Session ohne Fortsetzen bietet nach dem Ende „Neue Session …“ statt „Fortsetzen und senden“; ohne MCP gibt es keinen Prüftab.

 Feld offen“ zeigt sie nur Name, Status und „Im Feld öffnen“. Das Symbol oben rechts in der Titelzeile blendet sie aus.

## Prototyp-Leiste

„Prototyp“ in der Titelzeile. Sie hat diese Teile:

- Szenarien C01–C15.
- Ereignisse:
  - Session frei, läuft oder beendet
  - Ergebnis, Lauf ohne Ergebnis, Lauf unterbrochen
  - Agent fragt nach Erlaubnis
  - Verbindung bricht beim nächsten Senden ab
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
  - Profil „Nur lesen“
  - Bevorzugt: Agenten-Session
  - Viele (40 Rückmeldungen, 8 Tabs, sehr langer Name)
- Das Protokoll der Dateien, die Minimap schreiben würde.

## Direkt in einen Zustand

| Hash | Zustand |
|---|---|
| `#c=C01` | Prototyp erstellen (Dialog „Neue Session“, linke Leiste offen) |
| `#c=C02` | Kundenportal, Durchsuchen |
| `#c=C03` | Elementliste per Tastatur |
| `#c=C04` | Mobil, Bereich markieren |
| `#c=C05` | Fassung B mehrdeutig, Rückmeldung 03 mit Kandidaten |
| `#c=C06` | Zwei Rückmeldungen als Chips im Chat |
| `#c=C07` | Session läuft, Auftrag wartet |
| `#c=C08` | Lauf läuft, Prüftab freigeben |
| `#c=C09` | Ausgangslage für „Neu starten“ |
| `#c=C10` | Rückmeldung 01 in Bearbeitung; dann „Fremde Änderung an 01“ und Speichern |
| `#c=C11` | Ergebnis an Rückmeldung 01 |
| `#c=C12` | Terminal-Session, Vorschau des Auftrags in der Spalte |
| `#c=C13` | Profil „Nur lesen“, Senden gesperrt |
| `#c=C14` | Verbindung vor der Annahme verloren: „Unklar“ |
| `#c=C15` | Session beendet, ohne Fortsetzen: „Neue Session …“ |
| `#stress` | Viele |
| `&panel` | Prototyp-Leiste offen (z. B. `#c=C08&panel`) |

## Geprüft (Runde 2, 11. Dezember 2026)

- **Automatisch durchgeklickt** mit Playwright in Edge (42 Prüfungen grün, keine Skriptfehler), bei 1280 × 900:
  - Maße der Aufteilung, Markieren und Speichern
  - Chips im Composer, Chip entfernen, Senden, „Zugestellt“, *zugewiesen*, kein Dialog
  - Ergebnis an der Rückmeldung, „Erledigen“ nicht primär
  - Wartet → Zurückgehalten nach Neustart → Wartet → zugestellt (C07)
  - Prüftab mit Abweisung, Widerruf und Beleg im Ergebnis (C08)
  - Erlaubnis (Entscheidungskarte), C12–C15, Konflikt (C10), Kandidat (C05), Stress, Art-Auswahl (C01)
- bei 1030 × 900: keine Spalte im Studio, Reiter in der rechten Leiste, Seite 650 px, Rückmeldungen im Reiter.
- **Nur als Screenshot angesehen:** C04, C06, C07, C08, C11, C12, C15 und „Viele“ bei 1280 px; C06 und C11 bei 1030 px; C06 bei 700 px (die rechte Leiste liegt dort über der Seite).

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
- Modellwahl, Steuern laufender Arbeit und der Vollbild-Chat aus PR 20
- echte Fokusführung mit Screenreader
