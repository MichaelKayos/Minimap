# 08: Rechtsklick: In Session einfügen

**Früher:** `session-app/44`

**What to build:** Im Rechtsklick-Menü einer Datei oder eines Ordners im Explorer steht zusätzlich „In Session einfügen“. Es fügt denselben Text ein wie das Ziehen aufs Terminal, ohne abzuschicken, und gibt dem Terminal die Tastatur. So geht das Einfügen auch ohne Ziehen. Drag & Drop bleibt unverändert erhalten, das Menü ist nur ein zusätzlicher Weg.

**Blocked by:** 07 (Ordner aufs Terminal ziehen)

**Status:** resolved

- [x] Das Menü einer Datei und das eines Ordners zeigt „In Session einfügen“, die übrigen Einträge bleiben
- [x] Klick fügt `@relativer/pfad ` in die Eingabe der Session im Vollbild ein, ohne abzuschicken; bei geteilter Ansicht in die aktive Hälfte, deren Session bedienbar ist
- [x] Ziehen und Menü teilen sich Schreibweise, Anführungszeichen und Namensfilter, damit beide nie auseinanderlaufen
- [x] Der Eintrag ist ausgegraut, wenn es kein bedienbares Terminal gibt: im Raster, bei einer Datei-Vorschau im Vollbild, bei einer Session in der Leseansicht, solange `claude attach` noch nicht läuft und wenn die aktive Hälfte eine Datei zeigt
- [x] Der Eintrag ist ausgegraut bei Namen, die sich auch nicht ziehen lassen, und bei Verweisen nach außen oder ohne Ziel
- [x] Ist das Terminal beim Klick nicht mehr bedienbar (Menü war lange offen), fügt die App nichts ein und zeigt keinen Fehler im Terminal
- [x] Ziehen aufs Terminal funktioniert unverändert (Tickets 36, 40, 43)
- [x] Spezifikation Abschnitte 8.3 und 8.4 nennen den neuen Eintrag und seine Regeln
- [x] E2E-Test: Rechtsklick auf Datei und auf Ordner fügt im Vollbild ein; in geteilter Ansicht landet der Text nur in der aktiven Hälfte; im Raster und bei Datei-Vorschau ist der Eintrag ausgegraut

## Comments

**Beim Bau entschieden** (in der Spezifikation, Abschnitte 8.3 und 8.4):

- Das Menü liefert nur den Pfad zurück. Den Text baut das Fenster und prüft beim Wählen noch einmal, ob es ein bedienbares Terminal gibt. So kann der Hauptprozess nichts ins Terminal schreiben.
- Das Menü ist nach dem Vorbild des Session-Menüs gebaut: Die Oberfläche weiß, was geht, der Hauptprozess zeigt das Menü.
- Ist beim Wählen die Datei oder der Ordner weg, erscheint wie bei den anderen Einträgen die Meldung „Diesen Eintrag gibt es nicht mehr.“ und nichts wird eingefügt. Ein Terminal, das nicht mehr bedienbar ist, bleibt dagegen stumm.

**Geprüft:** Unit-Tests zur Wahl des Ziels (`insert-target`) und `npm run test:e2e` (41 Fälle) mit abgefangenem Menü: Raster ausgegraut, Vollbild fügt Datei und Ordner ein und gibt dem Terminal die Tastatur, Verweis nach außen und gefährlicher Name ausgegraut, Datei-Vorschau ausgegraut, geteilte Ansicht (Datei aktiv: ausgegraut, nach Klick in die Session: fügt nur dort ein), Terminal endet bei offenem Menü: es wird nichts eingefügt.

**Nicht geprüft:**

- Leseansicht und „attach läuft noch nicht“ nicht als E2E-Fall. Sie ergeben sich aus der Wahl des Ziels, die Unit-Tests decken sie nur über fehlende Einträge ab.
- Zwei Sessions in beiden Hälften mit echtem Menü: nur als Unit-Test.
- Keine echte `claude`-Session und nicht die installierte, paketierte App.
