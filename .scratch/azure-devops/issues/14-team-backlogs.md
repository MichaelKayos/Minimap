---
stage: verify
---

# 14: Zwischen den Backlogs der Teams umschalten

**What to build:** Auf der Seite „Azure DevOps“ wechselt ein Umschalter zwischen dem ganzen Projekt und den Backlogs seiner Teams.

**Type:** task

**Blocked by:** 05

**Status:** ready-for-agent

Plan: [Azure DevOps lesen](../specs/azure-devops-lesen.md) · Entscheidungen 38 bis 41

**Anforderungen:** A7, A10, A13

## Abnahmekriterien

- [x] Der Umschalter nennt „Alle Teams“ und jedes Team des Projekts; mit nur einem Team fehlt er.
  - Prüfung: standard · Kein, ein und mehrere Teams · manual
  - Beleg: test · AzureBacklog.test.ts, ohne, mit einem und mit drei Teams · 32e4eb3e1
- [x] Ein Team zeigt genau die offenen Work Items aus seinen Bereichen und seiner Backlog-Iteration, Unterbereiche nur, wenn das Team sie einschließt.
  - Prüfung: critical · Vergleich mit dem Backlog in Azure DevOps bei zwei Teams mit überlappenden Bereichen · manual
  - Beleg: test · team-scope.node.test.ts; dazu am Testprojekt mit drei Teams je Team dieselben Nummern wie eine Abfrage beim Dienst, mit überlappendem Bereich, Unterbereich und eigener Iteration · 32e4eb3e1
- [x] Übergeordnete Work Items eines anderen Teams bleiben als Kontext sichtbar und sind als solche benannt.
  - Prüfung: standard · Epic bei Team A, Story bei Team B · manual
  - Beleg: test · backlog-tree.node.test.ts und AzureBacklog.test.ts, „Nicht im Team“ · 32e4eb3e1
- [x] Umschalten löst keinen Aufruf von az aus und ist per Tastatur bedienbar; die Wahl bleibt je Ordner auf diesem Rechner erhalten.
  - Prüfung: standard · Kein az-Aufruf beim Wechsel, Wahl nach Neustart · manual
  - Beleg: test · Journey backlog-aus-azure-devops-abrufen.e2e.mjs zählt keinen Aufruf beim Wechsel; natives Auswahlfeld (`select`) für die Tastatur; Neustart in folder-records.test.ts und in der Dev-App mit demselben Profil · 32e4eb3e1
- [x] Suche, Filter nach Typ und Status und die Zahl der offenen Work Items gelten für das gewählte Team.
  - Prüfung: standard · Zahl je Team · manual
  - Beleg: test · AzureBacklog.test.ts und azure-backlog-list.test.ts, auch nach „Filter zurücksetzen“ · 32e4eb3e1
- [x] Lassen sich die Teams nicht lesen oder wurde ein gewähltes Team gelöscht, bleibt „Alle Teams“ nutzbar, und der Grund steht als Wort da.
  - Prüfung: standard · Test je Fall · manual
  - Beleg: test · teams.test.ts und AzureBacklog.test.ts je Grund · 32e4eb3e1

## Comments

2026-12-25 · Vom Nutzer gefordert: mehrere Teams und Backlogs, mit einem Umschalter in der Backlog-Ansicht.

2026-12-25 · Am Testprojekt gelesen: `_apis/projects/<projekt>/teams` nennt die Teams, `<team>/_apis/work/teamsettings/teamfieldvalues` die Bereiche (`value`, `includeChildren`), `<team>/_apis/work/teamsettings` die Backlog-Iteration. Bereich und Iteration stehen schon in jeder Datei des Backlogs. Ein Projekt kann die Teams statt über den Bereich über ein eigenes Feld trennen (`field`); dann steht das Team als „nicht lesbar“ da.

2026-12-25 · Vom Nutzer entschieden: „Abrufen“ holt weiter das ganze Projekt, Auswahlliste neben Typ und Status, Teil dieses Pull Requests, Testdaten im Testprojekt erlaubt. Dort gibt es jetzt drei Teams mit elf offenen Work Items.

2026-12-25 · Gebaut in `60d0702e5`. Vom Nutzer bestätigt: Entscheidungen 39 bis 41 (alle Arten von Work Items, höchstens 50 Teams, nur auf diesem Rechner gemerkt). Die Liste der Teams kommt aus `az devops team list`; `invoke` nennt die Teams aller Projekte. Ein Projekt mit eigenem Feld statt Bereichen ist nur im Test geprüft.

2026-12-25 · `Entwurf grün` für `32e4eb3e1` mit eingearbeitetem `main` (Lauf 51775426541), E2E unter Linux: 255 Fälle bestanden, darunter die Journey mit dem Umschalter. In der Dev-App unter Windows angesehen: Breiten von 700 bis 280 px, Englisch und die Wahl nach einem Neustart. Verglichen wurde je Team mit einer eigenen Abfrage beim Dienst, nicht mit der Backlog-Seite von Azure DevOps, denn die blendet Arten aus (Entscheidung 39).

2026-12-25 · `Entwurf grün` auch für `868cecd4d` mit neuerem `main` (Lauf 51781269228, zweiter Versuch). Im ersten scheiterte `ticket-pruefen.e2e.mjs` › „gibt erst nach bestätigtem Schreiben zurück und startet höchstens eine neue Nacharbeit“: `TimeoutError: locator.click: Timeout 30000ms exceeded`, wartend auf die Schaltfläche „Ohne Start“. Einzeln wiederholt grün; Ursache nicht untersucht.
