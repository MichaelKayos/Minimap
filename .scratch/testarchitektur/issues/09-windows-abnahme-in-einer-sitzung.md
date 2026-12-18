# 09: Windows-Abnahme in einer Sitzung

**Früher:** `testing/04`, davor `technik/35`

**What to build:** Ein Mensch an einem Windows-Rechner mit echtem `claude` und deutscher Tastatur arbeitet alle offenen Prüfungen von Hand in einer Sitzung ab und hakt sie in den Tickets ab, aus denen sie kommen.

**Type:** review

**Status:** ready-for-human — Luis, an einem Windows-Rechner

## Warum ein Sammel-Ticket

Die Prüfungen standen verteilt in zwölf Tickets. Jede braucht einen Menschen an der Tastatur, die meisten das Paket und echtes `claude`. In einer Sitzung geht das am schnellsten. Jedes Kriterium unten ist das offene Kriterium seines Tickets, wo nötig auf dieses System eingegrenzt oder um den Weg ergänzt; dort wird es abgehakt und das Ergebnis unter „Comments“ eingetragen.

## Vorbereitung

1. `npm run build:win`, dann `dist\win-unpacked\Minimap.exe` per Doppelklick im Explorer starten (nicht aus einer Shell von Claude Code, die setzt `NO_COLOR`).
2. Ein Ordner mit zwei, drei Sessions; deutsche Tastatur; ein zweiter Bildschirm für die Skalierung.

## Abnahmekriterien

### Paket und Aussehen

- [ ] [prozesse-und-zusammenbau/08](../../prozesse-und-zusammenbau/issues/08-paket-schlanker-und-vollstaendig.md): `npm run build:win` grün, die App startet aus dem Explorer und zeigt eine Session mit echtem `claude`
- [ ] [terminal/03](../../terminal/issues/03-terminal-farben-unter-windows.md): Eine Session sieht in Minimap unter Windows so aus wie in Windows Terminal (auf Maschine 2)

### Tastatur, Zwischenablage, Ziehen

- [ ] [terminal/07](../../terminal/issues/07-einfuegen-kopieren-umschalt-enter.md): Deutsche Tastatur: `@ { } [ ] \ | ~ €` und `´` + Buchstabe kommen richtig an
- [ ] [terminal/16](../../terminal/issues/16-tastatur-und-umgebung-der-rest.md): Mit echtem `claude`: Bild aus dem Snipping Tool mit Strg+V und Alt+V eingefügt, Ergebnis unter „Comments“
- [ ] [app-rahmen/17](../../app-rahmen/issues/17-mit-der-tastatur-durch-die-app.md): Mit echtem `claude`: Datei aus dem Windows-Explorer aufs Terminal gezogen ergibt den Pfad in der Eingabe

### Anzeige

- [ ] [terminal/11](../../terminal/issues/11-schrift-und-kacheln.md): Die vier Prüfungen sind gelaufen, mit Screenshots beschrieben und dem Befund unter „Comments“ (125 % und 150 % über die Anzeigeeinstellungen von Windows, zwei Bildschirme mit verschiedener Skalierung)
- [ ] [terminal/11](../../terminal/issues/11-schrift-und-kacheln.md): Kacheln sind bei 125 % und 150 % lesbar scharf
- [ ] [app-rahmen/19](../../app-rahmen/issues/19-texte-gestaltungs-werte-barrierefreiheit.md): Kontrastmodus von Windows eingeschaltet: Statuspunkte sichtbar, Screenshot unter `../quality/assets/feinschliff/`

### Abläufe

- [ ] [sessions/34](../../sessions/issues/34-merken-wenn-eine-session-dich-braucht.md): Mit echtem `claude`: Session eine Rückfrage stellen lassen, anderes Programm vorn. Knopf in der Taskleiste blinkt, Symbol trägt den Punkt, beides endet beim Wechsel zu Minimap. Dazu entschieden: Geht der Punkt schon beim Wechsel zu Minimap oder erst, wenn keine Session mehr wartet?
- [ ] [app-rahmen/14](../../app-rahmen/issues/14-waechter-und-abnahme.md): Abnahme unter Windows dokumentiert unter „Comments“
- [ ] [workflow-board/09](../../workflow-board/issues/09-integrierte-abloeufe-pruefen.md): Auf Windows sind Explorer-Drop, Tastaturbedienung, schmale Fenster und das bestehende Session-Raster manuell geprüft
- [ ] [terminal/12](../../terminal/issues/12-abnahme-auf-beiden-systemen.md): Windows: alle sieben Punkte geprüft, Auffälligkeiten als neue Tickets angelegt
- [ ] [git/02](../../git/issues/02-branch-live.md): Unter Windows geprüft (mindestens der E2E-Fall „zeigt den Git-Branch in der Statusleiste und folgt einem Wechsel“; das kann auch ein Agent)

- [ ] Jedes Ergebnis steht unter „Comments“ des Tickets, aus dem das Kriterium kommt, und ist dort abgehakt; Auffälligkeiten sind neue Tickets im passenden Bereich

## Comments
