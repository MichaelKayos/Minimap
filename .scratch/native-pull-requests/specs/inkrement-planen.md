# Ein Inkrement planen

## Entscheidungen

1. Im Feature Backlog ist das Arbeitspaket ein Arbeitsstand mit einer eigenen Arbeitskopie. Der unveröffentlichte PR gehört zum selben Branch und enthält die gewählten Ticketpfade. Beim Erweitern bleibt seine ID erhalten.
2. Paket und PR verweisen auf eine lokale Auswahl. Die Sammelaktion merkt nur die aktuellen Tickets vor. Später hinzugefügte Tickets werden erst durch erneute Auswahl freigegeben. Einzelne Tickets lassen sich unabhängig schalten.
3. Der Schalter des Autopiloten entscheidet über den Start. Ausgeschaltet bleibt die Auswahl gespeichert. Eingeschaltet dürfen geeignete Tickets automatisch starten. Blocker, laufende Arbeit und Ressourcenlimits bleiben wirksam.
4. Der lokale Stack-Rank offener PRs bestimmt die Reihenfolge. Ein blockierter PR lässt die nächste startbare Aufgabe vor. Bei Umordnung bleibt laufende Arbeit unberührt.
5. Ohne aktive Auswahl ist der persönliche Arbeitsstand das Standardziel. Sein Branch heißt `workspaces/<username>`. Vorrang hat der GitHub-Login, ersatzweise gilt der lokale Benutzername. Der persönliche Stand hat einen eigenen unveröffentlichten Draft.
6. Bei Projektstart und vor neuer Arbeit darf die freie, saubere persönliche Arbeitskopie per Fast-Forward auf main vorrücken. Bei eigenen Commits mit abweichender Basis ist eine Entscheidung erforderlich. Kein automatischer Merge, Rebase, Reset oder Push. Der Hauptordner und laufende Sessions bleiben unangetastet.

7. Der Hauptprozess stellt einen gemeinsamen `GitHubClient` bereit. Login, PR-Suche, Veröffentlichung, Änderungen und Review nutzen denselben Port. Der erste Adapter kapselt Aufruf, Fehlerbehandlung und Antwortformate von GitHub CLI. Der lokale Git-Adapter prüft Arbeitskopien und Branches. Lokale Entwürfe brauchen keine Anmeldung.

## Prüfweg

Im Projekt zwei Pakete planen. Ein Paket vormerken, ein Ticket abwählen und ein weiteres hinzufügen. Im zweiten PR ein Ticket vormerken und den PR auf Rang 1 ziehen. Den Autopiloten einschalten. Das erste startbare Ticket kommt aus dem zweiten PR. Mit ausgeschaltetem Autopiloten neu öffnen und die Auswahl erneut prüfen. Eine neue freie Session ohne explizites Ziel verwendet den persönlichen Branch.
