# 17: Mit der Tastatur durch die App

**Früher:** `feinschliff/13`

**What to build:** Jede Hauptaktion geht ohne Maus, auch aus einem Terminal heraus, und was nur per Ziehen oder Rechtsklick ging, hat einen zweiten Weg. Befunde U1, U20, U21.

1. **Kürzel im Menü** (U1), so gewählt, dass sie `claude` im Terminal nichts wegnehmen (Strg+Umschalt oder Alt als Zusatz, unter macOS Cmd):
   - Zurück zum Raster
   - Session wechseln … (öffnet den Umschalter mit Fokus in der Liste)
   - Nächste Session, die dich braucht
   - Daneben öffnen …
   - Ordner öffnen … (Strg+O)
   Die Wahl der Tasten steht mit Begründung unter „Comments“. Die Menü-Einträge fangen die Tasten ab, bevor xterm.js sie sieht.
2. **Kürzel sichtbar:** in den Tooltips der Knöpfe und im Menü. Die Karte „Neue Session“ nennt beide Wege: Klick oder Strg+N startet sofort, Alt+Klick oder Strg+Umschalt+N öffnet die Optionen.
3. **Zweiter Weg für Ziehen und Rechtsklick** (U20, U21):
   - Explorer-Kontextmenü: „Daneben öffnen“.
   - Kopfzeile der Datei-Vorschau: Menü mit „Im Standardprogramm öffnen“, „Im Ordner zeigen“, „Pfad kopieren“, „In Session einfügen“.
   - Dateien und Ordner aus dem Windows-Explorer aufs Terminal ziehen fügt den Pfad ein, in Anführungszeichen, wenn er Leerzeichen hat.
4. **Menüpunkte, die nichts tun können, sind aus** (U14): „Neue Session“ und „Datei suchen“ im Fenster der Startseite.
5. **Dateisuche:** Treffer aus `.git` und `node_modules` stehen hinter allen anderen.

**Blocked by:** None (can start immediately)

**Status:** ready-for-human — Luis zieht eine Datei aus dem Windows-Explorer auf ein Terminal mit echtem `claude`

- [x] E2E: Aus dem Vollbild-Terminal führt jedes der fünf Kürzel zum Ziel, und in der PTY kommt dabei nichts an
- [x] Mit echtem `claude`: Die gewählten Tasten stören keine Funktion von Claude Code (Liste der geprüften Tasten unter „Comments“)
- [x] Jeder Knopf mit Kürzel zeigt es im Tooltip, in beiden Sprachen und mit Strg oder Cmd je System
- [x] E2E: „Daneben öffnen“ aus dem Kontextmenü teilt die Ansicht
- [ ] Mit echtem `claude`: Datei aus dem Windows-Explorer aufs Terminal gezogen ergibt den Pfad in der Eingabe
- [x] E2E: Suche nach einem Namen, den es im Projekt und in `node_modules` gibt, zeigt den aus dem Projekt zuerst
- [x] `docs/user-flows.md` hat eine Tabelle aller Kürzel

## Comments

- **Wartet auf Luis:** Eine Datei aus dem Windows-Explorer auf das Terminal einer echten Session ziehen und schauen, ob der Pfad in der Eingabe steht – oder mir Zugriff auf den Explorer geben, dann prüfe ich es. Die Freigabe für den Explorer kam beim Prüfen nicht (keine Antwort).
- Umgesetzt 2026-12-04. Geprüft: `npm run check` (Unit-Tests grün), `npm run test:e2e` (79 + 2), echtes `claude` 2.1.336 in `D:\Projects\test` mit eigenem Build und echten Tastendrücken (Computer-Use). Die beiden dabei gestarteten Sessions mit `claude stop` beendet.
- **Gewählte Tasten** (Werte je System in `src/shared/menu-keys.ts`, Menü „Gehe zu“ und „Datei“):

  | | Windows | macOS |
  |---|---|---|
  | Zurück zum Raster | Ctrl+Shift+G | Cmd+Shift+G |
  | Session wechseln … | Ctrl+Shift+S | Cmd+Shift+S |
  | Nächste Session, die dich braucht | Ctrl+Shift+A | Cmd+Shift+A |
  | Daneben öffnen … | Ctrl+Shift+D | Cmd+Shift+D |
  | Ordner öffnen … | **Ctrl+Shift+O** | Cmd+O |

  Begründung: Im Terminal schickt xterm.js für Strg+Umschalt+Buchstabe dasselbe Steuerzeichen wie für Strg+Buchstabe. Claude Code kann beide also gar nicht unterscheiden; Strg+Buchstabe allein bleibt bei `claude`, damit fehlt ihm nichts. Nicht genommen: C und V (Kopieren, Einfügen), I und R (Entwicklerwerkzeuge, Neu laden über die `role`), N und P (schon belegt). **Abweichung:** Ordner öffnen unter Windows mit Strg+Umschalt+O statt Strg+O, denn Strg+O zeigt in Claude Code das Transcript. Unter macOS Cmd+O wie vorgeschlagen.
- **Abfangen vor xterm.js:** Synthetische Tasten aus dem Test und echte Tasten gehen erst an die Seite. Unter Windows gibt `terminal-keys.ts` für Strg+Umschalt mit G, S, A, D, O und N die neue Aktion `menu` zurück: xterm.js lässt die Taste liegen, ohne `preventDefault`, und Electron gibt sie ans Menü. Unter macOS bleibt der Handler aus; Cmd fasst xterm.js nicht an. Strg+Umschalt+N geht dadurch jetzt auch aus dem Terminal an „Neue Session mit Optionen …“.
- **E2E** (`Mit der Tastatur durch die App (Feinschliff 13)`): echte Tastendrücke über `webContents.sendInputEvent`, also derselbe Weg wie von der Tastatur, erst an die Seite, dann ans Menü. Alle fünf Kürzel aus dem Vollbild-Terminal erreichen ihr Ziel (Raster, Liste offen mit Fokus darin, Popup „Session daneben öffnen“, Ordnerauswahl, Session „Navigation abstimmen“), und die Eingabedatei des nachgebauten `attach` bleibt gleich. Gegenprobe: Strg+O ohne Umschalt kommt als `^O` an. Nur unter Windows; unter macOS erreichen Tasten aus dem Test das Menü nicht, dort prüft `menu-template.test.ts` die Werte. **Nicht auf macOS geprüft.**
- **Mit echtem `claude` geprüft (Windows, echte Tastatur):**
  - Eingabe `abc`, dann Strg+Umschalt+G → Raster; Kachel zeigt weiter `abc`. Strg+Umschalt+S → Liste „Session wechseln“ offen. Strg+Umschalt+D → Popup „Session daneben öffnen“. Strg+Umschalt+A → Hinweis „Keine Session braucht dich gerade.“ (nur eine Session). Strg+Umschalt+O → Ordnerauswahl, abgebrochen. Danach stand in der Eingabe weiter `abc`: Nichts davon kam bei `claude` an.
  - Bei `claude` geblieben und wirksam: Strg+A (Cursor an den Anfang, `X` landete vor `abc`), Strg+O (Transcript auf und wieder zu), Strg+N (keine neue Session in Minimap).
  - Strg+Umschalt+N aus dem Terminal öffnet den Dialog „Neue Session“. Nach Esc steht das Raster vorn (der Dialog liegt über dem Raster, wie vorher); ein Strg+N dort startet eine Session über das Menü – erwartbar, aber beim Prüfen so eine zweite Session gestartet.
  - Nicht geprüft: Strg+G, Strg+S, Strg+D mit `claude` (Strg+G öffnet einen Editor, Strg+D kann die Session beenden); sie gehen unverändert an `claude`, nur die Umschalt-Varianten nicht.
- **Tooltips:** „◀ Raster“ (Vollbild, Vorschau, Beendet, Archiv), Liste „Sessions“, „◫ Daneben“, „Ordner wechseln“, Lupe „Datei suchen“ nennen ihr Kürzel; die Karte „Neue Session“ nennt beide Wege („Klick oder Ctrl+N startet sofort, Alt+Klick oder Ctrl+Shift+N öffnet die Optionen“). E2E prüft Deutsch und Englisch unter Windows; Cmd unter macOS prüfen nur die Unit-Tests (`shortcuts.test.ts`, `menu-keys.test.ts`). Geschrieben wird „Ctrl“ wie im Menü von Electron, auch auf Deutsch.
- **Menüpunkte aus (U14):** Im Fenster der Startseite sind Neue Session, Neue Session mit Optionen, Datei suchen und alles unter „Gehe zu“ aus; „Ordner öffnen …“ bleibt an. Umgeschaltet beim Wechsel des Fensters vorn (`browser-window-focus`). Unit-Test für das Template; im echten Fenster nicht angesehen.
- **Zweiter Weg:** Kontextmenü im Explorer „Daneben öffnen“ (nur Dateien; ist schon geteilt, ersetzt die Datei die zweite Hälfte; zeigt der Hauptbereich nichts, öffnet sie sich dort). Die Vorschau hat in der Kopfzeile „⋯“ mit demselben Menü (dort ohne „Daneben öffnen“). Das Merken, was eingefügt wird, zog dafür vom Explorer in den Store. Ziehen aus dem Windows-Explorer: Pfade in die Eingabe, mit Leerzeichen in Anführungszeichen, getrennt und gefolgt von einem Leerzeichen (Unit-Test); unter macOS unverändert (nichts).
- **Session wechseln im Raster:** Dort gibt es die Liste oben nicht; das Kürzel setzt den Fokus auf die erste sichtbare Kachel.
- **Dateisuche:** `.git` und `node_modules` bekommen einen festen Abschlag; ohne Eingabe stehen sie ebenfalls hinten.
- **Nebenbei:** `stores/terminals.ts` griff 12-mal direkt auf `window.minimap` zu (durch Suppressions erlaubt). Durch die Änderung meldete eslint sie; jetzt über `api`, die Suppressions für `terminals.ts` und `FileExplorer.vue` sind weg.
- Beim ersten vollen E2E-Lauf fielen zwei alte Tests einmal aus („behält die startende Session …“, „zeigt die Farben aus claude attach …“), allein zweimal und im nächsten vollen Lauf grün.

- Gebündelt (6. Dezember 2026): Die Prüfung unter Windows ist Teil der [Windows-Abnahme in einer Sitzung](../../testarchitektur/issues/09-windows-abnahme-in-einer-sitzung.md) und wird hier abgehakt.
