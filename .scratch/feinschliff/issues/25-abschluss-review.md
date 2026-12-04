# 25: Abschluss-Review

**What to build:** Eine Review des fertigen Stands, so gründlich wie die am Anfang, mit einem Bericht, der sagt, was fertig ist, was nicht und was ein Mensch noch prüfen muss. Ergebnis: [abschluss.md](../abschluss.md).

1. **Automatisch:** `npm ci`, `npm run check:full`, E2E dreimal hintereinander. Ergebnis mit Zahlen.
2. **Live mit echtem `claude`** in der paketierten App, aus dem Explorer gestartet, in `D:\Projects\test`. Jeden Punkt aus „Was am Ende wahr sein muss“ ([Plan](../spec.md), Abschnitt 6) einzeln prüfen, dazu der Reihe nach:
   - erster Start mit frischem Profil, Ordner öffnen, leere Umgebung
   - Schnellstart als Kaltstart und mit laufendem Dienst, Start über den Dialog
   - Tippen, Einfügen, Umschalt+Enter, Kopieren, Rechtsklick, Link anklicken
   - Raster mit zehn Sessions, Filter, Vollbild, Teilen, Teiler ziehen, maximieren, Zoom
   - alle Kürzel aus Ticket 13
   - Helfer im Task-Manager beenden
   - Session beenden, fortsetzen, umbenennen
   - Sprache wechseln, App beenden, zweiten Start versuchen
   Von jedem Schritt ein Bild unter `assets/abschluss/`.
3. **Jeden Befund der [Review](../review.md) durchgehen:** L1 bis Q16. Je Befund: behoben (Commit), bewusst gelassen (Grund) oder offen (Ticket). Als Tabelle im Bericht.
4. **Code-Review des Unterschieds** seit Beginn dieses Plans (`git diff <Commit vor Ticket 01>..HEAD`), aus drei Sichten, je von einem eigenen Subagenten ohne Vorwissen aus der Umsetzung: Fehler und Wettläufe, Grenze zu macOS (jede Änderung, die macOS trifft, einzeln benannt), Sicherheit der neuen IPC-Wege. Was sie finden, wird behoben oder steht im Bericht.
5. **Tickets:** Jedes Ticket dieses Plans ist `resolved` oder hat unter „Comments“, was fehlt und warum.
6. **Bericht `abschluss.md`:** Stand in drei Sätzen. Was fertig ist. Was nicht, mit Grund. Was ein Mensch prüfen muss (macOS, deutsche Tastatur, echte 125 % und 150 %, zwei Bildschirme, Rechner ohne Cascadia Mono). Messwerte vorher und nachher. Neue Tickets für alles, was aufgefallen ist und nicht mehr in diesen Plan gehört.

**Blocked by:** 01 bis 24

**Status:** ready-for-agent

- [ ] `npm run check:full` grün, E2E dreimal grün, Ausgabe im Bericht
- [ ] Jeder Punkt aus Abschnitt 6 des Plans ist mit Bild belegt oder als nicht erreicht benannt
- [ ] Tabelle aller Befunde L1 bis Q16 mit Ausgang
- [ ] Die drei Code-Reviews sind gelaufen, ihre Befunde behoben oder im Bericht
- [ ] Kein Ticket dieses Plans steht ohne Erklärung auf `ready-for-agent`
- [ ] `abschluss.md` ist committet und gepusht, alle Test-Sessions sind beendet, kein Prozess der App läuft mehr
- [ ] Kurze Meldung an die Plan-Session mit Verweis auf den Bericht

## Comments

