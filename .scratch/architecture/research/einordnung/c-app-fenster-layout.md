# Einordnung des Fenstervertrags: App, Fenster, Layout

Stand: 24.12.2026, Zweig `feature/zielarchitektur-umbau-tickets`. Grundlage: Plan `.scratch/architecture/specs/zielarchitektur.md` (A2, A4, A11, A23, E86, E87, E88, „Zählung des Fenstervertrags je Bereich“). Die Tabelle ist aus dem geladenen Vertrag erzeugt (`src/shared/contract/index.ts`, 816 Einträge: 623 Anfragen, 72 Nachrichten, 121 Ereignisse); kein Eintrag dieses Bereichs fehlt oder steht doppelt.

## Vertragsdateien

`src/shared/contract/app.ts`, `environments.ts`, `recent.ts`, `view.ts`, `clipboard.ts`; Routen unter `src/main/ipc/routes/` (`app.ts`, `environments.ts`, `recent.ts`, `view.ts`, `clipboard.ts`).

**Wie gelesen:** Die Verträge sind Eintrag für Eintrag gelesen. Die Routen sind nur stichprobenweise gelesen: Die fensterprivaten Einträge (Layout, Menü, Dialoge, Fokus, Zwischenablage, Diagnose) sind nach Name und Kommentar des Vertrags eingeordnet.

## Zusammenfassung

Aufrufbare Einträge: **44** (29 Anfragen, 15 Nachrichten); dazu 11 Ereignisse, die keine Zeile bekommen. Die Zahlen decken sich mit der Zählung des Plans.

| Einordnung | Einträge |
| --- | --- |
| lesend | 5 |
| nur Mensch | 3 |
| fensterprivat | 33 |
| offen | 3 |
| **Summe** | **44** |

Die offenen Zeilen sind entschieden; den Ausgang je Zeile nennt der Nachtrag am Ende.

Lesarten: „Stufe“ nennt bei `nur Mensch` „Besitzer“ (das Tor nimmt den Aufruf nur vom Fenster an, gleich mit welcher Stufe, A23); bei `fensterprivat`, `Protokoll` und `entfällt` steht ein Strich, weil keine Operation entsteht. In der Bemerkung steht zuerst, woher die Umgebung kommt: „Umgebung vom Fenster“ (die Route nimmt sie vom rufenden Fenster, als Operation wird sie ein Argument), „Umgebung als Argument, gegen das Fenster geprüft“, „Umgebung als Argument, ein Fenster muss sie zeigen (`not-open`)“, „ohne Umgebung (Profil)“, „ohne Umgebung (Erweiterungs-Host)“, „hängt am rufenden Fenster“ (braucht `needsApp`) oder „Pfad als Argument“ (ein Ordner oder eine Sandbox, kein Fenster nötig). Die Marke `reads` des Vertrags heißt nicht „lesend“: Sie gilt auch für Einträge, die nur das Fenster bedienen.

## Offene Einträge mit Frage und Empfehlung

Offen sind 3 Einträge: `app.recheckClaude`, `app.recheckProviders`, `recent.list`.

- **A1 `app.recheckClaude`, `app.recheckProviders`: lesend oder schreibend?** Beide starten die Prüfung der Anbieter neu und ändern keine gespeicherten Daten; die Regel „startet etwas“ spricht für schreibend, die Wirkung (frischer Lesestand für alle Fenster) für lesend. Empfehlung: eine schreibende Operation im Bereich Anbieter mit `control` (sie startet Prozesse der Anbieter-CLIs); `recheckClaude` geht darin auf, sobald `claudeStatus` Teil von `providersStatus` ist.
- **A2 `recent.list`: lesend oder fensterprivat?** Der Verlauf „zuletzt geöffnet“ je Ordner speist die Suche der Oberfläche; `recent.note` schreibt ihn. Empfehlung: fensterprivat wie `recent.note` (Zustand der Oberfläche, kein Fach).

## Eingeordnet, aber zu bestätigen

Die Regeln entscheiden diese Fälle; die Einordnung dehnt sie aber oder hat eine Folge, die der Nutzer kennen sollte.

- `app.setLanguage`, `environments.forget` und `environments.restore` sind als nur Mensch eingeordnet, weil sie auf das ganze Profil wirken (A11, E87).
- `app.openExternal` ist fensterprivat eingeordnet. Als Operation wäre es ein Weg, im Browser des Nutzers mit seinen Anmeldungen beliebige Adressen zu öffnen.
- `environments.open`, `openBeside`, `choose`, `chooseBeside` und `app.showStartPage` sind fensterprivat (Zustand von Fenstern). Soll ein Agent oder die CLI eine Umgebung in einem Fenster öffnen können, wäre das eine eigene `navigate`-Operation mit `needsApp` neben `view.show`; der Plan verlangt sie nicht.

## Anmerkungen

- `app.claudeStatus` und `app.providersStatus` gehören fachlich zum Bereich Anbieter, `app.pluginFailures` zum Bereich Erweiterungen, `app.language` und `app.setLanguage` zu `settings.get` und `settings.set`. Eigene Operationen dieses Bereichs bleiben nur `environments.recent`, `environments.forget` und `environments.restore`.
- `view.changed` speist die bestehenden Operationen `view.windows`, `view.show`, `view.capture` und bleibt die Meldung des Fensters.
- Die Zählung des Plans führt hier 10 fachlich, 26 fensterprivat und 8 unklar. Nach dieser Einordnung sind es 8 für den Katalog (5 lesend, 3 nur Mensch), 33 fensterprivat und 3 offen.

## Vorschlag zur Teilung in Tickets

Je Gruppe höchstens etwa 15 Operationen. Offene Einträge stehen in keiner Gruppe; die Notiz nennt, wohin sie nach der Entscheidung gehören. Fensterprivate Einträge bleiben im Fenstervertrag und brauchen kein Ticket.

- **AP-1 App-Status und Umgebungen lesen** (lesend; 5 Einträge, 4 Operationen): `app.claudeStatus`, `app.providersStatus`, `app.pluginFailures`, `app.language`, `environments.recent`. Notiz: `app.language` fällt auf `settings.get`; nach A1 dazu das erneute Prüfen der Anbieter
- **AP-2 Nur Mensch: Sprache und Liste der Umgebungen** (nur Mensch; 3 Einträge, 2 Operationen): `app.setLanguage`, `environments.forget`, `environments.restore`. Notiz: `app.setLanguage` fällt auf `settings.set`

## Tabelle

| Kennung | Zweck | Einordnung | Stufe | Antwortform | Bemerkung |
| --- | --- | --- | --- | --- | --- |
| `app.claudeStatus` | Stand der Prüfung von `claude` lesen | lesend | see | Ergebnis + Strom (`app.claude-status-changed`) | ohne Umgebung (Profil). Gehört fachlich zum Bereich Anbieter |
| `app.recheckClaude` | Prüfung von `claude` neu starten | offen | see oder control | Ergebnis | ohne Umgebung (Profil). Startet die Prüfung neu, ändert keine gespeicherten Daten, wirkt aber für alle Fenster. Frage A1 |
| `app.providersStatus` | Status aller KI-Anbieter lesen | lesend | see | Ergebnis + Strom (`app.providers-status-changed`) | ohne Umgebung (Profil). Gehört fachlich zum Bereich Anbieter |
| `app.recheckProviders` | Alle KI-Anbieter neu prüfen | offen | see oder control | Ergebnis | ohne Umgebung (Profil). Wie `recheckClaude`. Frage A1 |
| `app.environment` | Umgebung dieses Fensters nennen | fensterprivat | – | – | hängt am rufenden Fenster. Zustand des Fensters; anderen Aufrufern sagt es `view.windows` |
| `app.showStartPage` | Startseite öffnen oder nach vorn holen | fensterprivat | – | – | hängt am rufenden Fenster. Fenster und Fokus |
| `app.trayAvailable` | Ob ein Symbol im Statusbereich steht | fensterprivat | – | – | ohne Umgebung (Profil). Zustand der App-Hülle, nur für den Knopf „Schließen“ |
| `app.language` | Sprache der App lesen | lesend | see | Ergebnis + Strom (`app.language-changed`) | ohne Umgebung (Profil). Fällt auf `settings.get` (Schlüssel der Sprache); die aufgelöste Sprache (`system` → `de` oder `en`) passt auch in `core.status` |
| `app.setLanguage` | Sprache der App wählen | nur Mensch | Besitzer | Ergebnis | ohne Umgebung (Profil). Nachricht. Fällt auf `settings.set`, Geltung `app` (ganzes Profil) |
| `app.layout` | Gemerkte Tabs der Umgebung lesen | fensterprivat | – | – | Umgebung vom Fenster. Layout |
| `app.missingFiles` | Prüfen, welche gemerkten Dateien fehlen | fensterprivat | – | – | Umgebung vom Fenster. Hilfe beim Wiederherstellen des Layouts; fachlich deckt es die Datei-Operation |
| `app.setLayout` | Tabs der Umgebung merken | fensterprivat | – | – | Umgebung vom Fenster. Layout |
| `app.rightSidebar` | Gemerkte Wahl der rechten Seitenleiste lesen | fensterprivat | – | – | Umgebung vom Fenster. Layout |
| `app.setRightSidebar` | Wahl der rechten Seitenleiste merken | fensterprivat | – | – | Umgebung vom Fenster. Nachricht. Layout |
| `app.workspaceLibrary` | Layout-Vorlagen und gespeicherte Ansichten lesen | fensterprivat | – | – | Umgebung vom Fenster. Layout (Vorlagen im Profil, Ansichten je Umgebung) |
| `app.changeWorkspace` | Layout-Vorlagen und gespeicherte Ansichten ändern | fensterprivat | – | – | Umgebung vom Fenster. Layout |
| `app.runCommand` | Befehl des App-Menüs aus der Suche ausführen | fensterprivat | – | – | hängt am rufenden Fenster. Nachricht. Menü |
| `app.recording` | Ob gerade eine Aufzeichnung läuft | fensterprivat | – | – | ohne Umgebung (Profil). Zustand für einen Menübefehl in der Suche |
| `app.reportError` | Fehler der Oberfläche ins Protokoll melden | fensterprivat | – | – | hängt am rufenden Fenster. Nachricht. Diagnose des Fensters |
| `app.reportStart` | Startzeiten der Oberfläche melden | fensterprivat | – | – | hängt am rufenden Fenster. Nachricht. Diagnose des Fensters |
| `app.checkingLeave` | Fenster meldet: Es prüft die Rückfrage zum Schließen | fensterprivat | – | – | hängt am rufenden Fenster. Nachricht. Dialog (Antwort auf `app.leave-requested`) |
| `app.answerLeave` | Antwort des Fensters auf die Rückfrage zum Schließen | fensterprivat | – | – | hängt am rufenden Fenster. Nachricht. Dialog |
| `app.mayDisablePlugin` | Rückfragen vor dem Abschalten einer Kern-Erweiterung führen | fensterprivat | – | – | hängt am rufenden Fenster. Dialogablauf über alle Fenster. Abgeschaltet wird danach über `settings.set` (`pluginSwitches`, nur Mensch) |
| `app.pluginFailures` | Fehlgeschlagene Kern-Erweiterungen mit Grund lesen | lesend | see | Ergebnis | ohne Umgebung (Profil). Gehört fachlich zum Bereich Erweiterungen |
| `app.answerPluginLeaving` | Antwort: Felder der Erweiterung sind geschlossen | fensterprivat | – | – | hängt am rufenden Fenster. Nachricht. Dialog (Antwort auf `app.plugin-leaving`) |
| `app.openExternal` | Link im Browser des Systems öffnen | fensterprivat | – | – | hängt am rufenden Fenster. Nachricht. Je Fenster begrenzt; für Agenten ein Weg in den Browser des Nutzers mit seinen Anmeldungen, darum keine Operation |
| `app.showMenu` | App-Menü als Popup zeigen | fensterprivat | – | – | hängt am rufenden Fenster. Nachricht. Menü |
| `app.focusWindow` | Fenster nach vorn holen | fensterprivat | – | – | hängt am rufenden Fenster. Nachricht. Fokus |
| `app.quitQuestionShown` | Fenster meldet: Die Rückfrage zum Beenden steht | fensterprivat | – | – | hängt am rufenden Fenster. Nachricht. Dialog |
| `app.answerQuit` | Antwort auf die Rückfrage zum Beenden | fensterprivat | – | – | hängt am rufenden Fenster. Nachricht. Dialog; entscheidet über laufende Sessions und Sandboxes. Ohne Fenster gilt `minimap stop` (E23) |
| `environments.recent` | Zuletzt geöffnete Umgebungen lesen | lesend | see | Ergebnis + Strom (`environments.recent-changed`) | ohne Umgebung (Profil). Die „Liste der Umgebungen“ des Plans: für andere Aufrufer nur ihre Ordner |
| `environments.choose` | Ordnerdialog öffnen, Wahl als Umgebung öffnen | fensterprivat | – | – | hängt am rufenden Fenster. Dialog und Fenster |
| `environments.open` | Umgebung in einem Fenster öffnen oder nach vorn holen | fensterprivat | – | – | Pfad als Argument. Zustand von Fenstern. Ohne Fenster bedient der Kern Ordner nach E80, nicht über diesen Eintrag |
| `environments.openBeside` | Wie `open`, das fragende Fenster bleibt | fensterprivat | – | – | Pfad als Argument. Zustand von Fenstern |
| `environments.chooseBeside` | Wie `choose`, das fragende Fenster bleibt | fensterprivat | – | – | hängt am rufenden Fenster. Dialog und Fenster |
| `environments.forget` | Umgebung aus „Zuletzt geöffnet“ nehmen | nur Mensch | Besitzer | Ergebnis | Pfad als Argument. Wirkt auf das ganze Profil (A11); der Ordner bleibt |
| `environments.restore` | Eben entfernten Eintrag zurückholen | nur Mensch | Besitzer | Ergebnis | Pfad als Argument. Wirkt auf das ganze Profil (A11) |
| `recent.list` | Zuletzt Geöffnetes im Ordner lesen | offen | view | Ergebnis | Umgebung vom Fenster. Verlauf der Oberfläche (Suche), im Profil je Ordner. Frage A2 |
| `recent.note` | Merken, was der Nutzer geöffnet hat | fensterprivat | – | – | Umgebung vom Fenster. Nachricht. Verlauf der Oberfläche |
| `view.changed` | Fenster meldet, was es zeigt | fensterprivat | – | – | hängt am rufenden Fenster. Nachricht. Speist die Operationen `view.*` des Katalogs |
| `clipboard.writeImage` | PNG in die Zwischenablage schreiben | fensterprivat | – | – | hängt am rufenden Fenster. Zwischenablage; nur das Fenster mit dem Fokus |
| `clipboard.readText` | Text aus der Zwischenablage lesen | fensterprivat | – | – | hängt am rufenden Fenster. Zwischenablage; nur das Fenster mit dem Fokus |
| `clipboard.readPaste` | Lesen, was Strg+V im Terminal einfügt | fensterprivat | – | – | hängt am rufenden Fenster. Zwischenablage |
| `clipboard.writeText` | Text in die Zwischenablage schreiben | fensterprivat | – | – | hängt am rufenden Fenster. Zwischenablage |

## Nachtrag: Ausgang der offenen Zeilen

Stand: 24. Dezember 2026. Die Zeilen der Tabelle oben bleiben, wie sie erhoben wurden. Hier steht je offener Zeile, was nach den Entscheidungen des Plans gilt.

Lesart: „Ticket“ nennt das Bauticket. Bei „fensterprivat“ steht dort das Ticket, das die Kennung als fensterprivat nennt, sonst „–“. Die geschlossene Liste aller Einträge, die keine Operation sind, baut app-rahmen/132. app-rahmen/126 nennt 34 Einträge dieses Vertragsbereichs als fensterprivat, ohne Kennungen; nach der Zahl sind das die 33 Zeilen „fensterprivat“ der Zähltabelle und `recent.list`. Die Spalte „Frage“ nennt die Fragen A1 und A2 dieser Datei, nicht Anforderungen des Plans.

| Eintrag | Frage | Ausgang | Entscheidung | Ticket |
| --- | --- | --- | --- | --- |
| `app.recheckClaude` | A1 | fällt auf die Operation aus `app.recheckProviders` | E174 | app-rahmen/131 |
| `app.recheckProviders` | A1 | Operation, schreibend mit `control`. Eine Operation startet die Prüfung aller Anbieter neu; sie verlangt `control`, weil sie die CLIs der Anbieter startet. | E174 | app-rahmen/131 |
| `recent.list` | A2 | fensterprivat (Ansichtsgedächtnis) | E122 | – |
