# Releases als Markdown-Dateien im Backlog

20. Dezember 2026 · Beschlossen. Spec: [Releases](../../.scratch/releases/spec.md), Entscheidungen D1 bis D11.

## Anlass

Minimap zeigt Epics, Features und Tickets, aber kein Release: nicht, was hineingehört, wann es erscheinen soll und was es am Ende enthielt. Der Umfang des ersten Releases steht als Tabelle von Hand in `.scratch/release/spec.md`. Pakete, Tags und GitHub-Releases entstehen im Release-Workflow (`.github/workflows/pakete.yml`), der nichts über Tickets weiß.

## Entscheidung

Jedes Release ist eine Markdown-Datei mit Frontmatter unter `<Basisordner>/releases/plan/<version>.md`, in der Vorgabe `.scratch/releases/plan/`. Sie liegt im Repository wie Tickets und Specs.

- **Frontmatter hält das Release.** `schema_version: 1`, `version` (SemVer, gleich dem Dateinamen), `name`, `planned_release_date`, `release_date`, `status` (`planned`, `in-progress`, `released`, `cancelled`), `scope` und nach dem Veröffentlichen `shipped`. Darunter freier Text für Ziel und Hinweise.
- **Umfang nur hier.** `scope` nennt Epics, Features und Tickets (`- epic: <id>`, `- feature: <bereich>`, `- ticket: <bereich>/NN`). Tickets und `spec.md` bekommen kein Feld für Releases.
- **Offen lebendig, veröffentlicht fest.** Solange ein Release offen ist, gehören neue Tickets eines Epics oder Features im Umfang dazu. Beim Veröffentlichen schreibt Minimap die erledigten Tickets als `shipped`; danach liest es nur noch diese Liste.
- **Lesen je Feld, Schreiben mit Diff.** Minimap liest die Frontmatter mit Valibot je Feld; ein ungültiges Feld gilt als nicht gesetzt, eine kaputte Datei erscheint mit ihrem Grund. Es schreibt nur nach einem Diff und nur auf den gelesenen Stand, wie bei `ENVIRONMENT.md` ([ADR 0038](0038-environment-md-beschreibt-und-konfiguriert-die-umgebung.md)).
- **Plan und Nachweis, keine Auslieferung.** Ein Release in Minimap baut, taggt und veröffentlicht nichts.

## Warum nicht ein Feld in den Tickets

- **Ein Ticket kann in mehreren Releases stehen** (D10) und wechselt beim Veröffentlichen das Release (D9). Ein Feld `release:` im Ticket müsste bei jedem Verschieben viele Dateien in vielen Bereichen ändern; eine Release-Datei ändert sich an einer Stelle.
- **Epics und Features lassen sich nicht über Tickets planen.** Wer ein ganzes Epic einplant, will auch die Tickets, die es noch nicht gibt. Ein Feld je Ticket kann das nicht ausdrücken; ein Eintrag `- epic:` im Release schon.
- **Tickets bleiben im Format des Trackers.** Ihre Daten stehen in Zeilen im Text, die Frontmatter gehört dem Board (`stage`, `references`, `sessions` …; `docs/agents/issue-tracker.md`). Ein weiteres Feld dort würde mit dem Board um dieselben Dateien schreiben, und Agenten, die Tickets bearbeiten, müssten es erhalten.
- **Der Nachweis braucht einen festen Ort.** Was ausgeliefert wurde (`shipped`), muss stehen bleiben, auch wenn Tickets später wieder geöffnet, verschoben oder archiviert werden. Im Ticket wäre es mit dem Ticket veränderlich.

## Warum nicht `.minimap/` oder JSON

Releases sind Planung wie Tickets und Specs und gehören in den Basisordner neben sie, nicht zur Konfiguration in `.minimap/`. Markdown mit Frontmatter lässt sich ohne Minimap lesen und von Hand oder durch Agenten ändern, und der Text darunter nimmt Ziel und Hinweise auf. Der Unterordner `plan/` hält die Dateien aus der Sicht des Boards heraus: `releases/` ist ein Bereich mit `spec.md` und `issues/`, die Dateien unter `plan/` sind weder Feature noch Ticket.

## Folgen

- Ein Release ist ohne Minimap lesbar und im Repository versioniert; der Verlauf zeigt, wann sich der Umfang geändert hat.
- Welche Releases ein Ticket enthalten, ergibt sich nur durch Auflösen aller Release-Dateien; die Ansicht im Feature Backlog rechnet es aus.
- Ein Eintrag im Umfang kann ins Leere zeigen, wenn ein Bereich oder Ticket umbenannt wird; er heißt dann „nicht gefunden“ und zählt nicht.
- Ausgeschlossen: Felder für Releases in Tickets oder `spec.md`; Schreiben ohne Diff; Bauen, Taggen oder Veröffentlichen auf GitHub aus Minimap, bis `release-workflow/04` die Anbindung entscheidet.
