# 03: Sauber beenden, nur eine Instanz

**What to build:** Die App hinterlässt beim Beenden keinen Prozess, startet nie zweimal und kommt bei einem Fehler im Start nicht ohne Fenster hoch. Befunde B2, A1, A9, U7, L10.

1. **Kein Prozess ohne Fenster** (B2): In `app/compose.ts` nach dem Warten auf die Terminals ein Merker „fertig gewartet“. Der zweite Durchlauf von `will-quit` beendet dann den Helfer und lässt das Ende zu. Der Aufgabe-Weg in `terminals.ts` räumt seinen Eintrag aus `ending`.
2. **Eine Instanz** (A1, Entscheidung F-2): `app.requestSingleInstanceLock()` ganz oben. Ohne Sperre sofort beenden. Bei `second-instance` das vorhandene Fenster nach vorn holen, sonst die Startseite zeigen. Nicht im E2E-Build, der eigene Profile nutzt: prüfen, ob die Sperre dort stört.
3. **Entwurfsdatei eindeutig**: `json-file.ts` schreibt über einen Namen mit PID und Zähler.
4. **Start mit Fehlerweg** (A9): `whenReady().then(...)` bekommt ein `catch`: protokollieren, `dialog.showErrorBox`, `app.exit(1)`.
5. **Rückfrage klarer** (U7, F-3): Der Text ist eine Frage („Minimap beenden? 3 Sessions arbeiten noch.“), der Knopf nennt die Zahl („3 laufende beenden“), der andere sagt, was bleibt („Im Hintergrund weiterlaufen lassen“). Während des Beendens zeigt das Fenster einen Fortschritt. Deutsch und englisch.

**Blocked by:** 01

**Status:** ready-for-agent

- [ ] Unit-Test: `will-quit` nach abgelaufener Wartezeit lässt das Ende zu
- [ ] Mit echtem `claude`: App mit drei offenen Terminals beenden, danach kein `electron.exe`, `Minimap.exe`, `OpenConsole.exe` oder `claude.exe attach` mehr (zehnmal)
- [ ] Zweiter Start aus dem Explorer holt das offene Fenster nach vorn, kein zweiter Prozess
- [ ] Unit-Test: zwei Schreiber auf dieselbe JSON-Datei verlieren keinen Stand und werfen nicht
- [ ] Fehler im Start mit Absicht ausgelöst: Meldung erscheint, Prozess endet
- [ ] Rückfrage mit neuem Text in beiden Sprachen, Screenshot liegt bei
- [ ] E2E grün

## Comments

