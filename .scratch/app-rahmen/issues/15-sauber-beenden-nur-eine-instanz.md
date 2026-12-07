# 15: Sauber beenden, nur eine Instanz

**Früher:** `feinschliff/03`

**What to build:** Die App hinterlässt beim Beenden keinen Prozess, startet nie zweimal und kommt bei einem Fehler im Start nicht ohne Fenster hoch. Befunde B2, A1, A9, U7, L10.

1. **Kein Prozess ohne Fenster** (B2): In `app/compose.ts` nach dem Warten auf die Terminals ein Merker „fertig gewartet“. Der zweite Durchlauf von `will-quit` beendet dann den Helfer und lässt das Ende zu. Der Aufgabe-Weg in `terminals.ts` räumt seinen Eintrag aus `ending`.
2. **Eine Instanz** (A1, Entscheidung F-2): `app.requestSingleInstanceLock()` ganz oben. Ohne Sperre sofort beenden. Bei `second-instance` das vorhandene Fenster nach vorn holen, sonst die Startseite zeigen. Nicht im E2E-Build, der eigene Profile nutzt: prüfen, ob die Sperre dort stört.
3. **Entwurfsdatei eindeutig**: `json-file.ts` schreibt über einen Namen mit PID und Zähler.
4. **Start mit Fehlerweg** (A9): `whenReady().then(...)` bekommt ein `catch`: protokollieren, `dialog.showErrorBox`, `app.exit(1)`.
5. **Rückfrage klarer** (U7, F-3): Der Text ist eine Frage („Minimap beenden? 3 Sessions arbeiten noch.“), der Knopf nennt die Zahl („3 laufende beenden“), der andere sagt, was bleibt („Im Hintergrund weiterlaufen lassen“). Während des Beendens zeigt das Fenster einen Fortschritt. Deutsch und englisch.

**Blocked by:** technik/24

**Status:** resolved

- [x] Unit-Test: `will-quit` nach abgelaufener Wartezeit lässt das Ende zu
- [x] Mit echtem `claude`: App mit drei offenen Terminals beenden, danach kein `electron.exe`, `Minimap.exe`, `OpenConsole.exe` oder `claude.exe attach` mehr (zehnmal)
- [x] Zweiter Start aus dem Explorer holt das offene Fenster nach vorn, kein zweiter Prozess
- [x] Unit-Test: zwei Schreiber auf dieselbe JSON-Datei verlieren keinen Stand und werfen nicht
- [x] Fehler im Start mit Absicht ausgelöst: Meldung erscheint, Prozess endet
- [x] Rückfrage mit neuem Text in beiden Sprachen, Screenshot liegt bei
- [x] E2E grün

## Comments
- 2026-12-04, umgesetzt. `app/quit-drain.ts`: Nach dem Warten auf die Terminals (höchstens 5 s) merkt sich das Beenden „fertig gewartet“; das nächste `will-quit` beendet den Helfer und lässt das Ende zu. Unit-Test mit einem Terminal, das nie endet.
- **Abweichung bei Punkt 1:** Der Aufgabe-Weg in `terminals.ts` räumt seinen Eintrag aus `ending` nicht. Täte er es, würfe `closeTerminal` nach dem Aufgeben nicht mehr „Die Terminalverbindung ließ sich nicht vollständig trennen.“, und `claude stop` liefe, obwohl `attach` vielleicht noch lebt und die Session wieder aufweckt (Test in `terminals.test.ts`). Der Merker in `quit-drain` reicht für B2.
- Eine Instanz: `requestSingleInstanceLock()` ganz am Anfang von `compose`; ohne Sperre `app.exit(0)`. `second-instance` holt das fokussierte oder ein offenes Fenster nach vorn, sonst die Startseite. Die Sperre gilt je Profil: E2E mit eigenem Profil lief grün (59/59, 2/2).
- Zweiter Start geprüft: Paket gestartet, dann über `explorer.exe` noch einmal. Vorher und nachher genau ein Hauptprozess, das Minimap-Fenster lag danach vorn (davor ein Explorer-Fenster).
- Entwurf der JSON-Dateien heißt `<datei>.<pid>.<zähler>.tmp`. Der Test mit zwei Node-Prozessen zu je 200 Schreibvorgängen zeigte unter Windows zusätzlich `EPERM` bei gleichzeitigem `rename` aufs selbe Ziel. `writeJsonFile` wiederholt `rename` darum bis zu 50-mal im Abstand von 5 ms (synchron) und räumt den Entwurf bei Fehler weg. Test dreimal grün.
- Fehler im Start: vorübergehend `throw` nach `initLanguage()` eingebaut, mit `electron-vite build` gebaut, mit eigenem Profil gestartet. Meldung „Minimap konnte nicht starten.“ mit Grund und Pfad des Protokolls erschien, nach OK lief kein Prozess mehr, `main.log` hatte „Start der App“. Danach zurückgenommen und neu gebaut. (Ein Ordner statt `settings.json` löste keinen Fehler aus: Das Lesen der Sprache fängt ihn schon ab.)
- Mit echtem `claude` 2.1.336, paketierte App, drei Sessions in `D:\Projects\test`: zehnmal App gestartet, Umgebung geöffnet (je 3 `claude attach` gezählt), alle Fenster geschlossen. Danach jedes Mal 0 `Minimap.exe`, `electron.exe`, `OpenConsole.exe` und `claude attach`.
- Rückfrage: [deutsch](../../technik/assets/feinschliff/03-rueckfrage-de.jpg), [englisch](../../technik/assets/feinschliff/03-rueckfrage-en.jpg), [Fortschritt beim Beenden](../../technik/assets/feinschliff/03-beenden-fortschritt.jpg). Der Fortschritt steht im Fenstertitel („test – Ending 1 session …“) und als Balken in der Taskleiste, nicht als Fläche im Fenster. Im englischen Dialog heißt der Abbrechen-Knopf „Abbrechen“: Windows setzt ihn bei Befehls-Knöpfen selbst, in der Sprache des Systems.
- Unverändert nach F-3: Schließt man das letzte Fenster, endet die App ohne Rückfrage, auch wenn eine Session *läuft* (live geprüft); gezählt wird nur in offenen Fenstern. Die Rückfrage kommt über „Beenden“ im Menü.
- Spracheinstellung des Nutzers nach dem Test wieder auf „Wie das System“ gesetzt; die Session „Probe läuft“ wurde über „1 laufende beenden“ beendet.
