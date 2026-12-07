# 42: Session-Baum in der Seitenleiste

**What to build:** Die Seitenleiste lässt sich vom Explorer auf „Sessions“ umschalten. Dort stehen die Sessions des Ordners als Baum: Feature und Ticket als Überschriften, darunter die Sessions des Tickets, und Sessions, die aus einer anderen Session gestartet wurden, eingerückt unter dieser (Vorbild: die Seitenleiste der Claude-Desktop-App). So sieht man die Sessions in jeder Ansicht (Raster, Vollbild, Board, Vorschau) und öffnet sie mit einem Klick. Die Seitenleiste lässt sich am Rand in der Breite ändern; die Breite ist eine Benutzereinstellung. Gestaltung und Verhalten sind im Klick-Dummy [`prototype/session-baum/index.html`](../prototype/session-baum/index.html) festgelegt; er ist die Vorlage.

**Type:** task

**Status:** ready-for-agent

## Abnahmekriterien

### Umschalten und Kopf
- [ ] Der Kopf der Seitenleiste ist eine Zeile: links ein Umschalter „Explorer | Sessions“ (DESIGN.md-Umschalter, an der Stelle der heutigen Überschrift), rechts „Alle einklappen“ für den offenen Reiter. Umschalter, Suchfeld und Baum beginnen an derselben linken Kante.
- [ ] Der zuletzt gewählte Reiter gilt je Ordner und bleibt nach Neustart erhalten.
- [ ] Strg+Umschalt+E (macOS: Cmd) öffnet den Explorer, Strg+Umschalt+S den Reiter „Sessions“; beide setzen den Fokus in den Baum, auch aus dem Terminal und im schmalen Fenster (öffnet die Schublade). Strg+Umschalt+S ersetzt „Session wechseln“; `docs/user-flows.md` ist angepasst.
- [ ] Strg+Umschalt+A (nächste Session, die dich braucht) deckt diese Session zusätzlich im Baum auf und markiert sie, wenn der Reiter „Sessions“ offen ist.

### Baum
- [ ] Überschriften: Feature, darunter Ticket (Nummer und Titel); hat ein Feature nur ein Ticket, eine gemeinsame Überschrift „Feature › Nummer Titel“. Sessions ohne Ticket unter „Ohne Ticket“. Archivierte Sessions erscheinen nicht.
- [ ] Unter dem Ticket die Sessions, die das Ticket führt (`sessions` im Ticket). Eine Session, die aus einer anderen gestartet wurde, hängt eingerückt unter dieser. Minimap merkt sich dafür künftig die startende Session (gespeichert, übersteht Neustart); ältere Sessions ohne diese Angabe stehen auf oberster Ebene ihres Tickets. Wie der Start aus einer Session erkannt wird, ist festgehalten (Kommentar unten).
- [ ] Beendete Sessions ohne laufende Nachkommen sind je Ebene zu einer Zeile „n beendet“ zusammengefasst, die sich auf- und zuklappen lässt; beendete mit laufenden Nachkommen bleiben sichtbar, grau.
- [ ] Session-Zeilen zeigen Titel und rechts nur den Status-Punkt (*braucht dich* amber, *läuft* blau, *frei* grün, *beendet* grau). Das Status-Wort steht im `aria-label` und im Tooltip. Überschriften zeigen einen amber Punkt, wenn darunter (auch eingeklappt) eine Session dich braucht, sonst nichts. DESIGN.md hält diese Ausnahme von „The Word Beside the Colour Rule“ für die Seitenleiste fest.
- [ ] Zeilen 28px hoch, Einzug 13px je Ebene (begrenzt wie im Explorer), kein Text unter 12px, keine Schatten oder Glühen; Titel werden gekürzt, der volle Titel steht im Tooltip.
- [ ] Der Baum folgt Änderungen live (neue, beendete, umbenannte Sessions, Status), ohne Fokus oder Auf-/Zugeklapptes zu verlieren.

### Bedienen
- [ ] Ein Klick auf eine Session öffnet sie im Vollbild, aus jeder Ansicht; die offene Session ist im Baum markiert. Im schmalen Fenster schließt sich danach die Schublade.
- [ ] Ein Klick auf den Chevron klappt; ein Klick auf einen Ticket-Titel öffnet das Ticket im Board.
- [ ] Tooltip nach 500 ms bei Maus und Tastaturfokus: Titel, Status-Wort, Zahl der Subagents, letzte Nachricht; verschwindet bei Klick, Menü, Scrollen und Taste.
- [ ] Rechtsklick, Umschalt+F10 oder Menütaste öffnen ein Kontextmenü. Session: Öffnen, Daneben öffnen, Umbenennen …, Archivieren, Ticket öffnen (nur mit Ticket), Beenden … (fragt wie `StopQuestionDialog`) bzw. Fortsetzen. Ticket: Ticket öffnen, Neue Session zum Ticket …, Ein-/Aufklappen. Feature und „Ohne Ticket“: Ein-/Aufklappen. Das Menü geht mit Pfeiltasten, Pos1/Ende und Buchstaben; Esc und Tab schließen es und geben den Fokus an die Zeile zurück.
- [ ] Tastatur im Baum (`role="tree"`, wandernder Tabindex): ↑ ↓, ← → (zuklappen/zum Elternteil, aufklappen), Pos1/Ende, `*` klappt Geschwister auf, Buchstaben springen, Enter öffnet bzw. klappt, `/` springt ins Suchfeld.

### Suche
- [ ] Unter dem Kopf ein Feld „Session suchen“, gestaltet wie „Datei suchen“. Tippen filtert den Baum: passende Sessions (Titel) samt Vorfahren, alles aufgeklappt, beendete nicht gefaltet, Treffer markiert. Passt ein Ticket (Nummer, Titel) oder Feature, erscheinen alle seine Sessions.
- [ ] ↓ geht in den Baum, Enter öffnet den ersten Treffer, Esc leert das Feld. Ohne Treffer: „Keine Session passt zu „…““ mit „Suche leeren“. Strg+F (Fokus in der Seitenleiste) fokussiert das Feld, ohne die Suche im Terminal zu stören.

### Breite
- [ ] Am rechten Rand der Seitenleiste ein Griff (`role="separator"`, nach `SplitDivider.vue`): in Ruhe die 1px-Linie, beim Überfahren (nach 150 ms) und Ziehen `line-accent`; 8px Fläche, zur Hauptfläche hin versetzt; `col-resize`, beim Ziehen eine Abdeckung über dem Fenster.
- [ ] Pfeiltasten ±16px, mit Umschalt ±64px; Pos1/Ende = Minimum/Maximum; Enter oder Doppelklick setzt auf den Standard zurück. `aria-valuenow/min/max` stimmen.
- [ ] Standard 252px, Minimum 200px, Maximum `min(480px, 50vw)`. Ist das Fenster zu schmal, wird nur die Darstellung begrenzt, nicht der gespeicherte Wert.
- [ ] Die Breite ist eine Benutzereinstellung (eine für beide Reiter, alle Ordner und Fenster), gespeichert beim Loslassen bzw. kurz nach Tastenschritten, und gilt nach Neustart.
- [ ] Im schmalen Fenster (Schublade) gibt es keinen Griff; die Schublade nutzt die gespeicherte Breite, höchstens `100vw − 24px`. Geöffnet bekommt sie den Fokus, der Rest ist `inert`, geschlossen ist sie nicht erreichbar; der Knopf trägt `aria-expanded`.

### Zustände und Qualität
- [ ] Leerer Ordner: eine Zeile „In diesem Ordner laufen keine Sessions.“ und ein ruhiger Knopf „Neue Session“ (kein Hauptknopf).
- [ ] Lässt sich eine Session nicht öffnen (z. B. läuft sie in einem anderen Programm), zeigt die Zeile den Grund und „Erneut versuchen“.
- [ ] Texte auf Deutsch und Englisch; Begriffe wie im `GLOSSARY.md`; neue Begriffe dort ergänzt.
- [ ] Unit-Tests für den Aufbau des Baums (Gruppen, Ketten, Falten beendeter, Suche) und für Grenzen und Speichern der Breite; E2E: umschalten per Klick und Tastenkürzel, Session aus dem Baum öffnen, suchen, Breite ziehen und nach Neustart wiederfinden.

## Entscheidungen

- **Was verbindet (Frage 1):** Beides. Feature und Ticket sind Gruppen-Überschriften; darunter die Sessions, die am Ticket hängen (das Ticket führt sie heute schon: `linkSession` in `src/main/workflow/write.ts`, Liste `sessions` im Ticket). Sessions, die aus einer anderen Session heraus gestartet wurden, hängen unter dieser. Dafür merkt sich Minimap künftig die startende Session; ältere Sessions haben keine. Wie Minimap das zuverlässig erkennt (eigener Start, `claude --bg` aus einer Session), ist bei der Umsetzung zu klären.
- **Welche Sessions (Frage 2):** Laufende Sessions und kürzlich beendete, diese ausgegraut und einklappbar, damit eine Kette sichtbar bleibt. Sessions ohne Ticket stehen unter „Ohne Ticket“. Archivierte erscheinen nicht.
- **Umschalten (Frage 3):** Zwei Reiter oben in der Seitenleiste, „Explorer“ und „Sessions“, je mit Tastenkürzel. Die Seitenleiste merkt sich den zuletzt gewählten je Ordner; im schmalen Fenster (Schublade) gleich.
- **Zeilen und Klicks (Frage 4):** Ein Klick öffnet die Session im Vollbild, in jeder Ansicht, auch aus dem Raster (geändert: zuerst war im Raster nur das Fokussieren der Kachel vorgesehen). Beim Überfahren die letzte Nachricht. Rechtsklick bietet dieselben Aktionen wie die Kachel. (Status-Wort und Zahlen in der Zeile: ersetzt durch Frage 8.)
- **Breite (Frage 5):** Die Seitenleiste lässt sich an ihrem Rand per Ziehen in der Breite ändern (auch per Tastatur am Griff). Die Breite wird in den Einstellungen des Benutzers gespeichert und gilt für beide Reiter. Einzelheiten in den Abnahmekriterien.
- **Review mit Impeccable (Frage 6):** Alle Befunde werden umgesetzt. Status-Farben nach DESIGN.md und Wörter nach Glossar, nichts unter 12px, Umschalter statt Reiterleiste, Zeilen 28px und Einzug 13px wie im Explorer, verschmolzene Überschrift bei einem Ticket, Beendete nur über „n beendet“, Kontextmenü mit Tastatur und Rückfrage beim Beenden, Tooltip auch bei Fokus, leere und Fehlerzustände. (Status-Wort neben dem Punkt und „n braucht dich“ im Kopf: ersetzt durch Fragen 8 und 9.)
- **Tasten (Frage 7):** Strg+Umschalt+S öffnet „Sessions“ und ersetzt „Session wechseln“; Strg+Umschalt+E den Explorer; Strg+Umschalt+A deckt die nächste Session, die dich braucht, auch im Baum auf.
- **Nur Punkte (Frage 8):** Session-Zeilen zeigen nur den farbigen Punkt, Überschriften einen amber Punkt, wenn darunter eine Session dich braucht. Das Wort steht im Tooltip und im `aria-label`. Bewusste Ausnahme von DESIGN.md „The Word Beside the Colour Rule“ (zu viel Text in der schmalen Leiste).
- **Kopf der Seitenleiste (Frage 9):** Eine Zeile: links der Umschalter, bündig mit Suchfeld und Baum, rechts „Alle einklappen“. Kein Hinweis neben dem Umschalter, keine Zusammenfassung „n offen“.
- **Suche (Frage 10):** Feld „Session suchen“ wie „Datei suchen“, aber als Filter direkt im Baum.

## Comments

- Heute kennt `Session` (`src/shared/session.ts`) keine Beziehung zwischen Sessions, nur `subagents` (Helfer innerhalb einer Session) und `replaces` (frühere IDs derselben Session). Die Seitenleiste (`EnvironmentView.vue`) zeigt nur `FileExplorer`.
- Für die Umsetzung zu klären und hier festzuhalten: wie die startende Session erkannt wird (Start aus Minimap, `claude --bg` aus einer Session) und wo sie gespeichert wird; wo die Benutzereinstellung für die Breite liegt (es gibt noch keinen Store für Einstellungen unter `stores/`); ob Strg+F mit der Suche im Terminal kollidiert.
- Das Ticket ist groß; bei der Umsetzung ggf. teilen: (a) Umschalter, Baum aus Ticket-Daten, Öffnen, Suche; (b) Beziehung „gestartet aus“ und Ketten; (c) verstellbare Breite.
