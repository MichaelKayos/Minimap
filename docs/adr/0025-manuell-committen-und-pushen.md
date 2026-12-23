# Manuell committen und pushen

**Ausnahme nach [ADR 0029](0029-der-autopilot-holt-und-spult-vor.md).** Der eingeschaltete Autopilot holt vor dem Abholen eines Tickets und auf Wunsch in einem festen Intervall. Er spult nur einen sauberen Ordner vor.

15. Dezember 2026 · D24–D26 · Ergänzt [ADR 0022](0022-git-leiste-liest-und-schreibt.md). Für Chat und Workflow gilt weiterhin [ADR 0023](0023-bestaetigter-commit.md).

## Entscheidung

Die Leiste übergibt den vorgemerkten Stand, den lokalen Branch, die Eltern-ID oder die Kennung für den Erstcommit und die Identität von Arbeitskopie und Repository. Der Hauptprozess prüft den Stand beim Auftrag und beim Start. Nur ein interaktiver Auftrag läuft als nativer Commit im Git-Terminal. Git selbst wählt Identität, Hooks und Signatur. Keine Schalter zum Abschalten dieser Regeln. Laufende Merge- oder Rebase-Vorgänge bleiben beim eigenen Konfliktweg.

### Index und Rückmeldung

Git konnte in der Vorprüfung fremde Vormerkungen während eines laufenden Hooks mitnehmen. Ein unabhängiger Index konnte dagegen nach einer Hook-Änderung den alten Inhalt als Umkehrung vormerken. Deshalb verwendet die App eine exklusiv angelegte Kopie des Index am gewöhnlichen Sperrpfad. Nur der gestartete Git-Prozess und seine Kinder erhalten diesen Pfad als GIT_INDEX_FILE. Kooperierende Git-Prozesse können währenddessen nicht in den normalen Index schreiben. Bei einer vorhandenen Sperre beginnt kein Commit.

Nach Erfolg wird die Arbeitsfassung nur bei unverändertem ursprünglichem Index und unverändertem Git-Verzeichnis übernommen. Bei gesicherter Ablehnung wird die eigene Sperre entfernt. Bei ungewissem Prozessende oder einer nicht sicher abschließbaren Übernahme bleibt die Sperre zur Klärung stehen. Ein Absturz kann wie ein unterbrochener Git-Aufruf eine Sperre hinterlassen. Keine fremden Sperren automatisch entfernen. Die Sperre kann externe Programme, die Git-Konventionen umgehen, nicht ausschließen.

Der Vergleich nach dem Commit umfasst Branch, Eltern, den vollständigen Änderungsvergleich mit dem vorherigen Stand und den Nachrichtentext. Ein abweichendes Ergebnis bleibt lokal. Minimap öffnet die Details im Verlauf, stoppt den kombinierten Auftrag und verlangt vor dem nächsten Push in diesem Repository eine erneute Entscheidung. Dieser zusätzliche Hinweis gilt im laufenden Hauptprozess. Die App startet nach einem Neustart keine Veröffentlichung selbst.

### Veröffentlichung

Für das Push-Ziel liest die App die Namen über for-each-ref, beim ersten Push die verfügbaren Remotes und für den wirksamen Endpunkt remote get-url. Der Endpunkt geht nur als Prüfsumme über IPC. Die Leiste zeigt ein abweichendes Ziel am Push-Knopf. Der sichtbare Push nennt die volle Quell-ID und die Zielreferenz und übernimmt keine weiteren Refs aus der Push-Konfiguration. Der erste Push richtet anschließend mit branch --set-upstream-to die Verknüpfung ein. So bleibt die Quell-ID fest. Ist nur dieser letzte Schritt gescheitert, meldet die Leiste den bereits erfolgreichen Push.

Bei Zurückweisung darf ls-remote die tatsächliche Remote-Spitze der Zielreferenz allein für die Frage ermitteln. Kein automatischer Fetch. Die Abfrage setzt dieselbe Lese- und Schreibadresse am ausgewählten Remote voraus. Die Zustimmung gehört zu diesem Fenster und dieser Anfrage. Die Wiederholung erhält ausschließlich --force-with-lease mit konkreter Zielreferenz und ausdrücklich erwarteter Objekt-ID. Bei einer weiteren Ablehnung gibt es keine Schleife. Eine per IPC frei gesendete Force-Push-Aktion bleibt verweigert.

Die Prüfung vor der Ausführung ist keine atomare Sperre gegen Änderungen externer Konfiguration. Die Lease schützt die Referenzspitze, nicht die Bezeichnung des Standardbranches. Entscheidungen zu Stash Pop, Drop, Dateientfernung und Remote-Löschung bleiben außerhalb dieser Welle.

## Ergänzung D30–D32

Bei ungesichertem Git-Ergebnis bleibt die Arbeitsfassung erhalten. Auch ein bestätigtes Ende des Wurzelprozesses ohne Git-Exitcode beweist keinen Abschluss der Beteiligten. Eine erkannte neue Spitze öffnet die Details im Verlauf. Die Anwendung setzt den Auftrag nicht automatisch fort.

Der Hauptprozess sammelt abweichende IDs je Repository. Vor dem Push bestimmt er mit `--no-replace-objects merge-base --is-ancestor` die im Zielverlauf enthaltenen Prüfungen und fordert jede einzeln ein. Nur ein erfolgreicher Push erledigt genau diese Prüfungen. Der Zustand ist an den laufenden Hauptprozess gebunden.

Bei abweichenden Namen berücksichtigt die Zielwahl `current`, `upstream` und `simple`. Bei `nothing` ist die Wahl ausdrücklich. Auch beim ersten Push zählen eingebundene Remotes und die passenden Branch-Abbildungen. Die Bestätigung gilt für eine volle Zielreferenz. Bei extern gesetztem Tracking unterbleibt die nachgelagerte Zuordnung. Automatische Mehrfach-Pushs und mitkonfigurierte Löschungen bleiben ausgeschlossen.
