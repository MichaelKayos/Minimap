# 10: macOS-Abnahme in einer Sitzung

**Früher:** `testing/05`, davor `technik/36`

**What to build:** Ein Mensch an einem Mac mit echtem `claude` prüft in einer Sitzung, dass alles seit Version 1 unter macOS läuft und aussieht wie vorher, und hakt es in den Tickets ab, aus denen es kommt.

**Type:** review

**Status:** ready-for-human — Luis, an einem Mac

## Warum ein Sammel-Ticket

Alles nach Version 1 wurde unter Windows gebaut und geprüft; unter macOS belegen es nur Unit-Tests. Die offenen macOS-Punkte standen verteilt in zehn Tickets. Jedes Kriterium unten ist das offene Kriterium seines Tickets, wo nötig auf dieses System eingegrenzt oder um den Weg ergänzt; dort wird es abgehakt und das Ergebnis unter „Comments“ eingetragen.

Läuft CI ([testarchitektur/52](52-ci-bei-push-und-pull-request.md)) auf `macos-15`, sind die automatischen Prüfungen schon damit belegt; dann bleiben die Punkte von Hand.

## Vorbereitung

1. `npm ci`, `npm run check`, `npm run test:e2e` (alle Stufen).
2. `npm run install-app`, Minimap aus dem Finder starten.
3. Ein Ordner mit zwei, drei Sessions.

## Abnahmekriterien

### Automatische Prüfungen

- [ ] [terminal/12](../../terminal/issues/12-abnahme-auf-beiden-systemen.md): macOS: `npm run check` und `npm run test:e2e` grün
- [ ] [terminal/03](../../terminal/issues/03-terminal-farben-unter-windows.md): Das nachgebaute `attach` gibt eine farbige Zeile aus; ein E2E-Fall prüft auf macOS und Windows, dass die Zelle in xterm.js die Farbe trägt, und ist grün
- [ ] [08](08-zweite-e2e-stufe.md): Ein E2E-Fall je System startet eine Session und hängt sich an, ohne dass ein Port ersetzt ist (der Fall unter macOS)

### `claude` finden

- [ ] [architecture/10](../../architecture/issues/10-umgebung-einmal-aufloesen.md): Entscheidung E-2 ist gefallen und steht als ADR unter `docs/adr/`, mit den Messwerten (`time zsh -l -i -c true` mehrmals, CPU-Last mit offener Umgebung, in ADR 0007)
- [ ] [prozesse-und-zusammenbau/11](../../prozesse-und-zusammenbau/issues/11-hauptprozess-robuster.md): Unter macOS: Verhalten beim Auflösen unverändert, Test hält es fest

### Paket

- [ ] [prozesse-und-zusammenbau/09](../../prozesse-und-zusammenbau/issues/09-macos-paket-und-dev-start.md): Inhalt des macOS-Pakets unter „Comments“, `mac.files` falls nötig angepasst
- [ ] [prozesse-und-zusammenbau/09](../../prozesse-und-zusammenbau/issues/09-macos-paket-und-dev-start.md): Entscheidung zu `npm run dev` unter „Comments“, umgesetzt
- [ ] [prozesse-und-zusammenbau/09](../../prozesse-und-zusammenbau/issues/09-macos-paket-und-dev-start.md): Lizenzen im macOS-Paket

### Von Hand

- [ ] [terminal/12](../../terminal/issues/12-abnahme-auf-beiden-systemen.md): macOS: Punkte 4 bis 9 geprüft. Unterschiede zu vorher nur, wo sie oben stehen
- [ ] [sessions/28](../../sessions/issues/28-start-ansicht-aus-einem-guss.md): Die Ansicht gilt auf beiden Systemen: ein Code-Pfad, keine Verzweigung nach Plattform. Unter macOS bleiben PTY, Tastatur und Aussehen des Terminals unverändert
- [ ] [app-rahmen/14](../../app-rahmen/issues/14-waechter-und-abnahme.md): Abnahme unter macOS dokumentiert unter „Comments“
- [ ] [workflow-board/09](../../workflow-board/issues/09-integrierte-abloeufe-pruefen.md): Auf macOS sind Explorer-Drop, Tastaturbedienung, schmale Fenster und das bestehende Session-Raster manuell geprüft
- [ ] [sessions/34](../../sessions/issues/34-merken-wenn-eine-session-dich-braucht.md): Dock-Sprung und Plakette erscheinen, wenn eine Session wartet (dort kein offenes Kriterium, unter „Comments“ als nicht geprüft vermerkt)

- [ ] Jedes Ergebnis steht unter „Comments“ des Tickets, aus dem das Kriterium kommt, und ist dort abgehakt; Auffälligkeiten sind neue Tickets im passenden Bereich

## Comments
