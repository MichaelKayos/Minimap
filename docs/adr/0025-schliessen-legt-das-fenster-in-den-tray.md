# Schließen legt das Fenster in den Tray

Entschieden im Grilling vom 15. Dezember 2026 (Q7–Q13, Q17–Q20), zusammen mit [ADR 0024](0024-ein-vertrag-ueber-jede-verbindung-kein-daemon.md). Tickets: [app-rahmen/78–81](../../.scratch/app-rahmen/spec.md). Löst [autopilot-ohne-fenster/01](../../.scratch/autopilot-ohne-fenster/issues/01-autopilot-ohne-fenster.md).

**Ausgangslage.** Der Hauptprozess ist der Kern (ADR 0024); die Fenster sind seine Clients. Heute endet ein Fenster mit dem Schließen, und mit seinem Bereich enden seine Terminals: `claude attach` (die Session läuft in Claude Code weiter) und seine Shells (ADR 0018). Unter Windows und Linux beendet das letzte geschlossene Fenster die App, außer die Inbox stellt im Hintergrund zu (agent-inbox/48: dann bleibt ein Symbol im Statusbereich mit Status, „Öffnen“, Notstopp und „Beenden“, `src/main/adapters/electron/inbox-tray.ts`). Der Autopilot beobachtet nur Ordner, die ein Fenster zeigt.

**Entscheidung.**

- **Schließen verbirgt.** Der Knopf zum Schließen (und Strg+W bzw. Cmd+W für das Fenster) verbirgt das Fenster, statt es zu zerstören (Q8). Seite, Terminals, Shells und Wächter laufen weiter; es gilt nur die Drosselung von Electron für Seiten im Hintergrund, keine eigene Pause (Q18). Jedes Fenster für sich (Q9).
- **Ein Tray für die App.** Solange die App läuft, steht ein Symbol im Statusbereich (Windows, Linux) bzw. in der Menüleiste (macOS). Das Symbol bleibt fest: keine Farben, keine Zähler. Der Tooltip sagt „Minimap“ und den Autopilot als Wort (Q17). Linksklick zeigt das zuletzt benutzte Fenster, Rechtsklick öffnet das Menü:
  - je offenem Ordner ein Eintrag „Zeigen“ (sichtbar oder verborgen);
  - der Autopilot als Wort;
  - die Einträge der Inbox im Hintergrund, wie heute (Status, Notstopp mit Rückfrage);
  - „Beenden“.

  Das heutige Symbol der Inbox geht darin auf; es gibt nur noch einen Tray. Keine Benachrichtigungen aus dem Tray.
- **Ein Weg zum Beenden** mit drei Eingängen: Tray, App-Menü und Cmd+Q (Q10). Er stellt die Fragen von heute (laufende Shells, ungespeicherte Dateien, `createQuit`) und beendet dann Shells und Terminals nach ADR 0018. Sessions laufen in Claude Code weiter.
- **macOS:** Der rote Knopf verbirgt das Fenster ebenso; das Symbol im Dock bleibt, ein Klick darauf zeigt das Fenster (Q11).
- **Linux ohne Tray** (etwa GNOME ohne AppIndicator): Lässt sich kein Symbol anlegen (`new Tray` scheitert oder der Desktop meldet keinen Statusbereich), schließt der Knopf wie heute (Q11). Niemals eine App, die läuft und nicht zu sehen ist.
- **Erstes Schließen:** einmal ein ruhiger Hinweis in der App (nicht als Systemmeldung, kein Ton): Minimap läuft im Tray weiter, Beenden dort. Gemerkt in den Einstellungen (Q12).
- **Einstellung** „Knopf Schließen: in den Tray / beenden“, Vorgabe „in den Tray“, auf der Seite Einstellungen (Q13). Mit „beenden“ gilt das Verhalten von heute.
- **Autopilot:** Ein verborgenes Fenster zeigt seinen Ordner weiter; der Autopilot beobachtet ihn wie bisher (Q19). Ein Ordner ohne Fenster wird nicht beobachtet.
- **Kein Start bei der Anmeldung** (Q20).

**Warum.** Verbergen statt Zerstören hält alles, was ein Fenster besitzt, ohne neue Regeln für Besitz und ohne Wiederverbinden: Das Fenster verbindet sich nicht neu, es war nie weg. Ein Tray mit festem Symbol und Wörtern bleibt ruhig. Ein einziger Weg zum Beenden hält die Fragen und ADR 0018 an einer Stelle. Der Rückfall unter Linux verhindert eine unsichtbare App, die Tokens verbraucht.

**Verworfen.**

- **Fenster zerstören und Shells ohne Fenster halten** (wie beim Neuladen, terminal/48, aber unbegrenzt): neue Regeln für Besitz und Puffer, ohne Gewinn gegenüber dem Verbergen.
- **Nur das letzte Fenster in den Tray:** Wer eines von zwei Fenstern schließt, verlöre dessen Shells.
- **Start bei der Anmeldung, Kern über das Beenden hinaus:** siehe ADR 0024.
- **Eigene Pause verborgener Seiten:** neuer Zustand und Nachholen; erst, wenn eine Messung es verlangt.

**Folgen.**

- `window.on('close')` (`src/main/windows/windows.ts`) fragt nicht mehr nach laufenden Shells, wenn das Fenster nur verborgen wird; die Frage kommt beim Beenden.
- `window-all-closed` und `quitsWhenAllClosed` gelten nur noch mit der Einstellung „beenden“ oder ohne Tray.
- Der Port `InboxTray` wird zum Tray der App; die Inbox liefert ihre Einträge zu.
- Unter Linux gilt der Tray nur als vorhanden, wenn auf dem Session-DBus `org.kde.StatusNotifierWatcher` einen Besitzer hat (app-rahmen/81, `src/main/adapters/platform/status-notifier.ts`, gefragt mit `gdbus`, sonst `dbus-send`, einmal beim Anlegen des Trays). Fehlt das Werkzeug oder ist die Antwort unklar: kein Tray.
- Ein verborgenes Fenster braucht Speicher und etwas Rechenzeit; gemessen wird, bevor etwas dagegen gebaut wird.
