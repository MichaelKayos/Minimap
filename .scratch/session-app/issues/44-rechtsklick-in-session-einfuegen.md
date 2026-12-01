# 44: Rechtsklick: In Session einfügen

**What to build:** Im Rechtsklick-Menü einer Datei oder eines Ordners im Explorer steht zusätzlich „In Session einfügen“. Es fügt denselben Text ein wie das Ziehen aufs Terminal, ohne abzuschicken, und gibt dem Terminal die Tastatur. So geht das Einfügen auch ohne Ziehen. Drag & Drop bleibt unverändert erhalten, das Menü ist nur ein zusätzlicher Weg.

**Blocked by:** 43 (Ordner aufs Terminal ziehen)

**Status:** ready-for-agent

- [ ] Das Menü einer Datei und das eines Ordners zeigt „In Session einfügen“, die übrigen Einträge bleiben
- [ ] Klick fügt `@relativer/pfad ` in die Eingabe der Session im Vollbild ein, ohne abzuschicken; bei geteilter Ansicht in die aktive Hälfte, deren Session bedienbar ist
- [ ] Ziehen und Menü teilen sich Schreibweise, Anführungszeichen und Namensfilter, damit beide nie auseinanderlaufen
- [ ] Der Eintrag ist ausgegraut, wenn es kein bedienbares Terminal gibt: im Raster, bei einer Datei-Vorschau im Vollbild, bei einer Session in der Leseansicht, solange `claude attach` noch nicht läuft und wenn die aktive Hälfte eine Datei zeigt
- [ ] Der Eintrag ist ausgegraut bei Namen, die sich auch nicht ziehen lassen, und bei Verweisen nach außen oder ohne Ziel
- [ ] Ist das Terminal beim Klick nicht mehr bedienbar (Menü war lange offen), fügt die App nichts ein und zeigt keinen Fehler im Terminal
- [ ] Ziehen aufs Terminal funktioniert unverändert (Tickets 36, 40, 43)
- [ ] Spezifikation Abschnitte 8.3 und 8.4 nennen den neuen Eintrag und seine Regeln
- [ ] E2E-Test: Rechtsklick auf Datei und auf Ordner fügt im Vollbild ein; in geteilter Ansicht landet der Text nur in der aktiven Hälfte; im Raster und bei Datei-Vorschau ist der Eintrag ausgegraut
