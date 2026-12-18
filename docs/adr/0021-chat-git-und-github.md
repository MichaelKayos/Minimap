# Aus der Änderungsprüfung committen und auf GitHub veröffentlichen

Erweitert [ADR 0020](0020-chat-aenderungen-und-git-index.md) für [Ticket 23](../../.scratch/native-agent-sessions/issues/23-chat-git.md). Wer Änderungen im nativen Chat prüft, kann den geprüften Index übernehmen, einen bestimmten Commit übertragen, einen Pull Request erstellen oder Rückmeldungen abrufen. Unabhängig vom Anbieter ist das je eine eigene Nutzeraktion.

## Entscheidung

Der Port `NativePublish` gehört zum vorhandenen `NativeIndex`. Die Plattform startet Git ohne Shell. Eine Abfrage bindet Branch, Commit, vollständigen Indexvergleich, Ziel und Vergleichsbasis an eine Versionskennung. Der Vergleich benutzt den gemeinsamen Vorfahren von HEAD und dem lokalen Stand des gewählten Branches, bevorzugt origin. Er führt keinen Fetch aus. Für das Schreiben gelten die Fensterkontrolle, die Reservierung des gebundenen Ordners, ein ruhender Auftrag und ein erneuter Vergleich.

- Commit benötigt eine getrennte Bestätigung. Git erzeugt mit `write-tree` einen unveränderlichen Baum. Minimap vergleicht seine Objekt-IDs, Dateimodi und Pfade mit dem bestätigten Index. Nach `commit-tree` prüft es Branch und Index erneut. `update-ref` darf nur den angegebenen Branch mit dem erwarteten Eltern-Commit fortschreiben. Änderungen an Arbeitsdateien werden nicht vorgemerkt. Ein abgebrochener Versuch kann unerreichbare Git-Objekte hinterlassen.
- Signaturpflicht, eigene Hooks, laufende Zusammenführungen und nicht sicher prüfbare Konfigurationen erfordern das Terminal. Minimap startet keine Hooks. Die Aktion ändert weder die Konfiguration noch die Branch-Schutzregeln.
- Push verwendet nur den geprüften Commit und denselben Branch an einem eindeutigen GitHub-Ziel von origin. Keine erzwungene Aktualisierung, kein zusätzlicher Tag, keine Submodule, kein Wechsel des Upstreams.
- Die GitHub-CLI wird separat aus festen Installationsorten mit der Anmeldung der Person gestartet. Ziel ist github.com. GitHub-Operationen verwenden nur die aus dem geprüften Repository abgeleitete Adresse. Der Pull Request benötigt den bereits veröffentlichten Commit, einen anderen Basisbranch und eine eigene Bestätigung. Es gibt keinen automatischen Push und keine automatische Wiederholung.
- Checks, Commitstatus und Reviews sind fremde Daten. Sie erscheinen als Text mit begrenzter Länge. Nur gewählte Einträge gelangen als Zitate in den bearbeitbaren Entwurf. Es erfolgt kein automatischer Versand.

## Grenzen

Die Funktion verlangt eine Arbeitskopie mit einem lokalen Branch und mindestens einem Commit. Die Übersicht zeigt bis zu 200 geänderte Dateien seit der Vergleichsbasis und bis zu 50 Ergebnisse pro GitHub-Abfrage. Fehlende oder gekürzte Ergebnisse sind gekennzeichnet. Bei nicht bestätigten Netzwerkaktionen zuerst das entfernte Ergebnis prüfen.
