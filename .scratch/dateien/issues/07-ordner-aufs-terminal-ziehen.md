# 07: Ordner aufs Terminal ziehen

**Früher:** `session-app/43`

**What to build:** Der Nutzer zieht nicht nur Dateien, sondern auch einen Ordner aus dem Baum auf das Terminal im Vollbild. Die App fügt den Pfad des Ordners in die Eingabe der Session ein, ohne abzuschicken, damit `claude` den Ordner lesen kann. Dateien ziehen wie bisher. Zieht man einen Ordner an den Rand des Hauptbereichs, passiert nichts, denn die Vorschau zeigt keine Ordner.

**Blocked by:** None (can start immediately)

**Status:** resolved

- [x] Ein Ordner im Baum lässt sich ziehen; Loslassen auf dem bedienbaren Terminal im Vollbild fügt `@relativer/ordner/pfad` ein, ohne abzuschicken, mit Leerzeichen dahinter und Tastatur im Terminal
- [x] Die Schreibweise des Ordnerpfads stimmt mit dem überein, was `claude` für Ordner liest. Beim Bau gegen den Parser der installierten Programmdatei prüfen (Schrägstrich am Ende ja oder nein) und die Entscheidung im Ticket festhalten
- [x] Die Regeln für Namen aus Ticket 36 gelten auch für Ordner: Namen mit Steuerzeichen, Zeilentrennern, Richtungszeichen oder ohne Schreibweise bei `claude` lassen sich nicht ziehen, der Hinweis zur Zeile sagt das
- [x] Verweise auf Ordner innerhalb der Umgebung lassen sich ziehen, Verweise nach außen oder ohne Ziel nicht (wie bei Dateien)
- [x] Ziehen eines Ordners an den linken oder rechten Rand (Ticket 40) und auf eine Kachel im Raster tut nichts
- [x] Ziehen von Dateien verhält sich unverändert (Tickets 36 und 40)
- [x] Spezifikation Abschnitt 8.4 nennt die Ordner und ihre Regeln
- [x] E2E-Test: Ordner auf das Terminal ziehen fügt den Pfad ein; Ordner an den Rand ziehen teilt nicht; Ordner mit nicht übergebbarem Namen lässt sich nicht ziehen

## Comments

**Beim Bau entschieden** (in der Spezifikation, Abschnitt 8.4):

- Ordner schreibt die App wie Dateien, ohne Schrägstrich am Ende. `claude` 2.1.326 liest einen Ordner über sein aufgelöstes Ziel (Prüfung auf Ordner nach dem Auflösen des Pfads), ein Schrägstrich ist nicht nötig.
- Ein Ordnerzug trägt eine zusätzliche Marke. Sie hält Randzonen und Teilung fern, auch beim Darüberziehen.

**Geprüft:** Unit-Tests zur Schreibweise (Ordner, Verweise innerhalb, außen und ohne Ziel, gefährliche Namen) und `npm run test:e2e` (38 Fälle): Ordner aufs Terminal ziehen fügt `@docs ` ein, am Rand erscheint keine Zone und nichts teilt, ein Ordner mit Zeilenumbruch im Namen lässt sich nicht ziehen.

**Nicht geprüft:** Ein Verweis auf einen Ordner (innerhalb, außen, ohne Ziel) in der echten App; dafür deckt nur der Unit-Test die Regel ab. Auch nicht die Erwähnung in einer echten `claude`-Session, und die Schreibweise stammt aus dem Lesen der installierten Programmdatei, nicht aus einem Lauf.
