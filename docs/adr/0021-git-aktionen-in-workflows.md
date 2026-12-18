# Lokale Git-Aktionen veröffentlichter Workflows

Die Entscheidungen [0016](0016-git-nur-fuer-worktrees.md) und [0017](0017-git-status-in-der-statusleiste.md) begrenzen Git auf Worktrees und Status. [Workflows Q48–49](../../.scratch/workflows/spec.md) erweitern diese Grenze für ausdrücklich freigegebene Läufe.

Jede schreibende Aufgabe arbeitet standardmäßig im eigenen Worktree ihres Laufs. Parallele Zweige und Listeneinträge bekommen getrennte Arbeitskopien. Die Aufgabe erbt die Wahl vom Teilprozess oder vom Workflow. Die lokale Zuordnung dient der Wiederaufnahme. Eine fehlende oder unklare Zuordnung sperrt die weitere Bearbeitung.

Der Git-Port erhält benannte Operationen für vorgemerkte Änderungen, den Stand eines lokalen Branches, die Prüfung lokaler Git-Einstellungen sowie Commit, Merge und Rebase. Der Vergleich verwendet den vorhandenen Diff. Der Adapter übergibt getrennte Argumente. Merge und Rebase erhalten nur volle Commit-Hashes. Es gibt keinen freien Git-Befehl, keinen Push, keinen Fetch und keine Änderung gespeicherter Git-Einstellungen.

Der Benutzer prüft Ziel und Zustand vor jedem Eingriff. Das Programm prüft den Stand und die lokale Freigabe unmittelbar vor der Aktion erneut. Ein Commit übernimmt ausschließlich vorgemerkte Änderungen. Konflikte bleiben zur Klärung im Arbeitsordner. Die Anwendung erzwingt keine Bereinigung und wiederholt keinen unklaren Eingriff automatisch. Aufräumen ist eine eigene bestätigungspflichtige Aufgabe. Der Branch bleibt erhalten. Bei offenen Änderungen, ignorierten Dateien, laufenden Operationen oder fremder Nutzung bleibt der Worktree bestehen.
