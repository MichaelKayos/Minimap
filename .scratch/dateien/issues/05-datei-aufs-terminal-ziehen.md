# 05: Datei aufs Terminal ziehen

**Früher:** `session-app/36`

**What to build:** Der Nutzer zieht eine Datei aus dem Baum auf das Terminal im Vollbild. Die App fügt den Pfad in die Eingabe der Session ein. [Spezifikation](../../sessions/specs/session-app.md) Abschnitt 8.4.

**Blocked by:** sessions/12 (Session im Vollbild bedienen), 02 (Explorer-Baum)

**Status:** resolved

- [x] Loslassen auf dem Terminal fügt `@relativer/pfad` (relativ zur Umgebung) ein, ohne abzuschicken
- [x] Ziehen auf eine Kachel im Raster tut nichts

## Comments

**Beim Bau entschieden** (in der Spezifikation, Abschnitt 8.4):

- Ordner, Verweise nach außen und Verweise ohne Ziel lassen sich nicht ziehen. Verweise auf Dateien in der Umgebung schon, mit dem Pfad des Verweises.
- Namen mit Steuerzeichen, Zeilentrennern oder Richtungszeichen und Namen ohne Schreibweise bei `claude` lassen sich nicht ziehen.
- Hinter dem Pfad steht ein Leerzeichen, davor keines. Steht in der Eingabe schon Text ohne Leerzeichen am Ende, liest `claude` die Datei nicht von selbst.

**Zu `claude` 2.1.326:** Die Regeln zur Schreibweise stammen aus dem Parser in der installierten Programmdatei. Die erzeugten Texte liefen einmalig durch diesen herausgelösten Parser. Es ging keine Nachricht an eine echte Session.

**Bekannte Grenzen:**

- `claude` löst den Pfad gegen den Ordner der Session auf. Startete sie in einem Unterordner oder anderswo, passt der Pfad relativ zur Umgebung dort nicht.
- Zeigt `claude` gerade eine Rückfrage statt der Eingabe, geht der eingefügte Text an diese. Er enthält kein Enter.

**Geprüft:** `npm run test:e2e` mit zwei neuen Fällen, die mit echtem Ziehen und Loslassen und einem nachgebauten `attach` arbeiten. Nicht geprüft: eine echte Session und die installierte, paketierte App.
