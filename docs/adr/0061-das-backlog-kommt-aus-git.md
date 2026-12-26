# Das Backlog kommt aus Git, GitHub ergänzt es

25. Dezember 2026 · Vorgeschlagen. Plan: [Von der Idee zum Backlog](../../.scratch/remote-control/specs/idee-bis-pr.md), Tickets remote-control/32 bis 34. Ergänzt [ADR 0036](0036-ideen-und-pull-requests-in-markdown.md) und [ADR 0062](0062-uebergabe-an-den-autopiloten-ueber-github.md).

**Ausgangslage.** Der Datensatz eines Pull Requests liegt in seinem Branch. Minimap las ihn nur aus Arbeitskopien; alles andere kannte es von GitHub. Ohne GitHub fehlten deshalb die Pull Requests anderer Rechner. Auf main sagen Datensätze nach dem Merge oft noch „open“.

**Entscheidung.**

- **Jeder Branch zählt, ausgecheckt oder nicht.** Minimap liest die Datensätze aus allen lokalen Branches und aus `origin`, die nicht in main enthalten sind. Zum Branch gehört der Datensatz, der ihn nennt.
- **Vorrang:** die Datei in der Arbeitskopie des Branches, dann der Branch selbst (`origin`, wenn der lokale nur zurückliegt), dann main.
- **Erledigt ist abgeleitet:** Datensatz auf main und Branch oder Kopf-Commit in main enthalten. Gespeichert wird das nicht.
- **Abgleichen holt erst vom Git-Server** (`git fetch --prune origin`, nur `refs/remotes/origin`, ohne Hooks und ohne Zugangsabfrage), dann von GitHub. Beides läuft nur, solange ein Handy das Backlog zeigt oder jemand abgleicht.
- **Was aus einem nicht ausgecheckten Branch stammt, ist nur zu lesen.** Titel und Stufe ändert man in seiner Arbeitskopie.

**Verworfen.**

- **Ein eigener Branch für alle Datensätze:** Er trennt den Datensatz von der Arbeit und läuft beim Mergen auseinander.
- **Alle Branches auschecken:** Das kostet Platz und greift in den Ordner des Nutzers ein.
- **Datensätze nach einem Merge selbst nachführen:** Das wäre ein ungefragter Commit.

**Folgen.**

- Nach einem Squash-Merge fehlt der gemeinsame Commit. Dann muss der Datensatz auf main „erledigt“ sagen, oder GitHub.
- Die Übergabe an den Autopiloten auf einem anderen Rechner braucht weiter GitHub (Label und Anspruch).
- Es zählt nur der Git-Server `origin`.

Nachtrag vom 25. Dezember 2026, mit [ADR 0058](0058-pull-requests-ueber-eine-plattform.md): „GitHub“ oben gilt für das Holen im Hintergrund, die Tickets am Commit und die Übergabe; das gibt es für Azure DevOps nicht. Abgleichen am Rechner holt auch dort erst vom Git-Server, dann von der Plattform. Über den Namen des Branches verbindet Minimap einen Datensatz nur mit GitHub, nie mit Azure DevOps.
