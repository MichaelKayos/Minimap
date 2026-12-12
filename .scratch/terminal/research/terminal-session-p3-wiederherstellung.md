# P3 · Bestehende Wiederherstellung und Beendigung

Gemeinsamer Ausgangspunkt ist Minimap `eb6241d9`. Dieser Plan verfeinert die [Gesamtrecherche](terminal-session-integration-review.md). Produktvorgabe: Aussehen und Bedienung bleiben der heutige Maßstab. Layout, Styling, Texte, Menüs, Befehle, Tastenkürzel und standardmäßige Lebensdauer bleiben unverändert. Technische Korrekturen dürfen fehlerhafte Ausführung, veraltete Eingaben oder Datenverlust verhindern. Die Umsetzung erfolgt in den vorhandenen Integrationspfaden und nutzt bestehende Ergebnisse und Meldungen. Die jetzige Wiederherstellung ist der Vertrag: absichtlicher Reload kann eine laufende Shell wieder verbinden. Fensterende, Prozessverlust und kalter Neustart haben andere Ergebnisse.

## Geltender Vertrag und Testmatrix

| Ereignis | Erwartetes Verhalten und Beleg |
| --- | --- |
| Feld schließen oder Ansicht wechseln | Dieselbe Shell läuft im Fenster weiter und bleibt über die vorhandenen Ansichten erreichbar. Kein neuer Besitzer und kein neuer Spawn. |
| Absichtlicher Fenster-Reload | Dieselbe Shell und PTY, wenn Host und Main leben und der neue Scope rechtzeitig verbindet. Bei gesteuerter Uhr 59 s und 61 s getrennt prüfen. Die bestehende gemerkte Anordnung wird wie bisher angeboten. |
| Renderer-Absturz | Der Fensterbereich endet. Der Pfad wird nicht als absichtlicher Reload klassifiziert. Ein späterer Reload übernimmt nur die tatsächlich noch berechtigten Einträge. |
| Fenster schließen und normaler Quit | Bestehende Rückfrage und bestehende Beendigung. Die eigene Shell und ihr Prozessbaum folgen dem bestehenden Vertrag. Andere Shells und der Claude-Hintergrunddienst bleiben wie vorgesehen behandelt. |
| Erzwungener App-Quit, Hostverlust, Update oder Rechner-Neustart | Den letzten gültigen Layoutstand nach den vorhandenen Regeln lesen. Kalte Layoutdaten sind keine Erlaubnis zum Wiederstart einer früheren Shell. Kein Anbinden anhand einer gespeicherten PID. |

[Fenster-Scope](../../../src/main/page/window-scope.ts), [Reload-Vertrag](../issues/48-shell-neuladen-ueberstehen.md), [Quit-Drain](../../../src/main/app/quit-drain.ts), [Prozessbaum-ADR](../../../docs/adr/0018-der-prozessbaum-eines-terminals-endet-ganz.md), [Electron-Lebensdauer](https://www.electronjs.org/docs/latest/api/app)

## P3.1 · Layoutspeicher robust laden und schreiben

1. **Bestehendes Format und Ergebnis behalten.** Das vorhandene Layoutschema und normale Auflösung beibehalten. Eine gespeicherte Shell-Referenz ist nur zusammen mit einer bestätigten Shell im passenden Fenster gültig. Früher freigewordene Nummern und alte Layoutrevisionen dürfen keine neue Shell zuordnen. Das derzeitige Anbieten der geparkten Anordnung bleibt gleich. [Layout-Schema](../../../src/shared/contract/stored-layout.ts), [Layout-Auflösung](../../../src/renderer/src/frame/layout-memory.ts), [Shell-Wiederverbindung](../../../src/renderer/src/stores/shells.ts#L95)
2. **Unvollständige und fehlgeschlagene Ladevorgänge schützen.** Main- und Renderer-Ergebnisse unterscheiden intern fehlend, ungültig, noch nicht vollständig geladen und erfolgreich. Eine ausstehende oder fehlgeschlagene Wiederherstellung darf ein gültiges Layout nicht mit einem leeren Stand ersetzen. Zurückgewiesene Schreibvorgänge gelten nicht als bereits gespeichert. Bestehende Nutzeranzeige und Dateiform beibehalten. [Renderer-Layoutspeicher](../../../src/renderer/src/stores/layout-memory.ts), [Main-Layoutspeicher](../../../src/main/windows/layout-store.ts)
3. **Write, Quit und Rückfall prüfen.** AppData schützt bereits beim Schreiben eine neuere äußere Dateiversion und ersetzt über temporäre Datei und Rename. Gleichzeitige Fenster, gescheiterte Dateioperation, verspätete Revision und spätes Dispose testen. Die letzte gültige Fassung bleibt lesbar. Ein fehlgeschlagener Speichervorgang verzögert Quit nur innerhalb der bestehenden Grenzen. Ein pauschaler Stromverlust-Schutz gehört nicht zur gegenwärtigen Zusage. [AppData](../../../src/main/adapters/app-data/index.ts), [JSON-Schreiber](../../../src/main/adapters/app-data/json-file.ts)

## Architektur und Codequalität der Wiederherstellung

| Naht | Zuständigkeit | Nachweis |
| --- | --- | --- |
| `WindowScope` und Terminal-Lifecycle | Ein Scope liefert genau den Abschlussgrund für die Seite. Absichtlicher Reload darf laufende Shells entsprechend dem geltenden Vertrag übergeben. Crash, Fensterende und Quit behalten ihre bestehenden Wege. | Bei gleicher WebContents-ID unterscheiden Tests alten und neuen Scope. Alte Listener, Resize und Replay-Callbacks ändern die neue Generation nicht. |
| Layout-Auflösung und gespeichertes Schema | Schreiben und Auflösen sind getrennte Schritte. Die Auflösung verbindet nur ein gültiges Layout, den autoritativen Shell-Bestand und eine aktuelle Umgebung. Ausstehend, bestätigt und verworfen bleiben getrennte Ergebnisse. | Unbekannt, noch am Laden, früherer Stand und bestätigtes leeres Layout getrennt testen. Nur letzteres darf nach geltendem Vertrag einen gespeicherten Stand entfernen. |
| AppData und Quit | Main ist der eine Schreiber je geltender Layout-Revision. Der vorhandene atomare Austausch, Fehlerpfad und Drain werden benutzt. Commit-Ergebnis und vorübergehend gültiger Renderer-Zustand werden auseinandergehalten. | Fehlgeschlagenes Ersetzen, nachträglich eintreffende Revision und Scope-Dispose mit Fake-Schreiber abdecken. Der letzte gültige Stand bleibt lesbar. Quit bleibt zeitlich begrenzt. |

[Scope-Tests](../../../tests/unit/main/page/window-scope.test.ts), [Layout-Schema](../../../src/shared/contract/stored-layout.ts), [Layout-Store-Tests](../../../tests/unit/main/windows/layout-store.test.ts), [AppData-Dateitests](../../../tests/unit/main/adapters/app-data/json-file.test.ts)

**Review-Gate:** Keine implizite Migration alter Fenster-Shell-IDs zu dauerhaften IDs. Den aktuellen Dateiversionsschutz und den bestehenden Reload-/Quit-Vertrag in Tests belegen. Atomarer Austausch und garantierte Speicherung bei Stromverlust sind unterschiedliche Zusagen. Durability-Erweiterungen wären erst nach einem belegten Bedarf und einem eigenen Plattformvertrag zu erwägen. [AppData-Adapter](../../../src/main/adapters/app-data/index.ts), [Quit-Drain](../../../src/main/app/quit-drain.ts), [Node FileHandle.sync](https://nodejs.org/api/fs.html#filehandlesync)

## P3.2 · Replay und Ende in nativen Paketen bestätigen

- Bestehenden begrenzten In-Memory-Puffer unter Windows x64, macOS Apple Silicon und Linux-Smoke prüfen. Reload unter Ausgabe, Resize während Wiederverbindung, Scope-Wechsel und realen Prozessverlust getrennt auslösen. Keine neue Ausgabeablage auf Datenträger.
- Erhaltene Shell pro Durchlauf mit PID und Startzeit prüfen. Offenes Feld, ausgeblendetes Feld und anderer Fensterbesitzer müssen unterscheidbar bleiben. Ausgabe und Exit aus einer alten Generation dürfen das neu angebundene Terminal nicht überschreiben.
- Bei normalem und abgebrochenem Quit, Fensterwechsel, erzwungenem Ende und Windows-Helferverlust verfolgen, ob der vorhandene Schließvertrag eingehalten wird. Das Prozessergebnis und das Layout-Ergebnis getrennt protokollieren. Kein unterstellter Nachweis für Prozesse außerhalb des kontrollierten Besitzbereichs.
- Als UI-Referenz sind Raster, Angebot zur gemerkten Anordnung, Startdialoge, bestehende Rückfragen und Sichtbarkeit der Terminalgruppe identisch. Für dasselbe Szenario werden keine neuen Platzhalter, Meldungen oder Optionen eingeführt. [Reload-E2E](../../../tests/e2e/fake/25-shell-neuladen.e2e.mjs), [Paketabnahme 57](../issues/57-prozessbaum-von-hand-pruefen.md)

### Recherchekontext

Layout-only-Kaltstart mit Shell-Platzhaltern, gespeicherte Historie und ein Daemon für lebende Shells nach Quit sind getrennte Produktideen aus dem Vergleich. Die aktuelle Freigabe endet beim bestätigten Fenster- und Reload-Vertrag oben. [VS Code Wiederherstellung](https://code.visualstudio.com/docs/terminal/advanced#_persistent-sessions), [Herdr Session State](https://herdr.dev/tui/docs/session-state/), [Orca Session Restore](https://orca.dev/docs/model/session-restore)
