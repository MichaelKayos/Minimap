# Workflows im Projekt

Der mitgelieferte Ablauf dieses Repos von der Idee bis zur Wirkung: [Wertstrom](wertstrom.md).

Im Reiter **Work** öffnet **Workflows** die Bibliothek. Der Eintrag **Feature Backlog** bleibt der Weg zu Tickets und ihren Spalten. Eine Workflow-Definition beschreibt den Ablauf. Ein Lauf ist eine einzelne Ausführung einer veröffentlichten Fassung.

## Einen ersten Ablauf prüfen

1. **Neuer Workflow** wählen, einen Namen vergeben und mit der leeren Fläche beginnen.
2. **Start** einsetzen. Mit **Element anfügen** eine Promptaufgabe, eine Aufgabe für einen Menschen und **Ende** verbinden.
3. Im Inspektor eine Anweisung eintragen und die Bestätigung als Abschluss wählen. Bei der menschlichen Aufgabe die Entscheidung und bei Bedarf Eingabefelder festlegen.
4. **Prüfen** öffnet die Befunde. Ein Klick führt zum betroffenen Element. Einen unvollständigen Entwurf kann man zwischenspeichern.
5. **Speichern**, dann **Simulieren** wählen. Mit **Schritt** zur Entscheidung gehen und **Überarbeiten** ausprobieren. Die Simulation nutzt Testdaten. Dafür werden keine Agenten gestartet.
6. Zum Entwurf zurückkehren. Erst **Veröffentlichen** legt eine feste Fassung an. **Lauf starten** zeigt Eingaben und benötigte Rechte. Nur nach Prüfung **Freigeben und starten** wählen. Eine Veröffentlichung allein startet keine Arbeit.

Die Definitionen liegen unter `.minimap/workflows/`. Ein externer Versionswechsel kann eine erneute Freigabe erfordern. Bei einem Konflikt beide Fassungen vergleichen, bevor der externe Stand übernommen wird. Ein früherer Stand lässt sich als Entwurf öffnen.

## Einen Lauf beaufsichtigen

- Eine Rückfrage ist ein Wartezustand. Ergebnis und Folgen prüfen, Antwort wählen und den Nachweis eintragen. Im Verlauf bleibt die Entscheidung nachvollziehbar.
- **Pause** hält neue Arbeit zurück. **Stoppen** erhält erledigte Arbeit. **Abbrechen** kann eine ausdrücklich konfigurierte Rücknahme anbieten. Sie benötigt eine eigene Bestätigung und einen geklärten Ausgang der vorherigen Arbeit.
- Bei unklarem Ausgang zuerst die tatsächliche Wirkung prüfen. Das ist besonders wichtig bei Befehlen, Dateien und externen Diensten. Ein Prüfpunkt stellt den Laufstand wieder her, aber keine geänderten Dateien oder versendeten Anfragen. Stoppen und Abbrechen gelten auch für noch offene aufgerufene Teilprozesse. Abgezweigte oder neu gestartete Läufe bleiben eigenständig.
- **Neu starten** beginnt einen eigenen Lauf. **Abzweigen** übernimmt einen geeigneten Prüfpunkt. Die Berichte stehen als JSON und Markdown zur Verfügung.

## Ereignisse der Läufe

Läufe melden ihre Übergänge als Ereignisse des Kerns (architecture/128, Katalog in [ereignisse.md](ereignisse.md)). Erweiterungen, die CLI und andere Workflows hören darauf, statt das Laufjournal abzufragen. Die Nutzlast nennt nur Kennungen und Wörter: Lauf, Workflow, Aufgabe (Knoten), nie Eingaben, Antworten oder Geheimnisse.

- `workflow.run-started`: Umgebung, Workflow, Lauf, Auslöser (`manual`, `event`, `schedule`, `completion`) und bei Bedarf `source`, der auslösende Lauf (Aufrufer, Ursprung eines Neustarts oder einer Abzweigung, der beendete Lauf eines Abschluss-Auslösers). Aufrufe, Neustarts, Abzweigungen und Wiederholungen einer Prüfung zählen als `manual`.
- `workflow.run-waiting`: worauf der Lauf wartet: `human` (Rückfrage, Pause, unklarer Ausgang, angehaltene Aufgabe), `event` oder `timer` (Warteknoten), `limit` mit `limit: 'steps'` oder `'budget'`, `interceptor` (ein Eingreifer fiel aus: „Prüfung ausgefallen“). `agent` ist vorgesehen und wird noch nicht gemeldet. Eine Wartephase meldet sich einmal; ein Wechsel des Grunds meldet sie neu.
- `workflow.run-resumed`: Der Lauf arbeitet wieder, nach Warten oder nach einem Ende, das sich fortsetzen lässt (Wiederholung nach `failed`, Abgleich nach `unknown`).
- `workflow.run-ended`: `completed`, `failed`, `stopped`, `cancelled`, `unknown` oder `rejected` (ein Eingreifer lehnte den Lauf vor dem Beginn ab, mit `by` und `reason`); nach einem Halt an einer Grenze mit `limit`. Stoppen und Abbrechen melden das Ende auch für jeden aufgerufenen Teilprozess, der dadurch endet.
- `workflow.task-started`: direkt bevor eine Aufgabe ausgeführt wird, mit der Art des Knotens. Die Fortsetzung nach einer Antwort ist kein neuer Start.
- `workflow.task-ended`: je Auftrag `completed`, `failed`, `skipped` (eine Prüfung vor der Ausführung hielt ihn an), `unknown` (Ausgang unklar; ein späterer Abgleich meldet `completed` oder `failed`). `rejected` (ein Eingreifer lehnte die Aufgabe ab, mit `by` und `reason`; der Lauf wartet auf eine Person). Gateways, Start, Ende und Flüsse melden nichts; eine Aufgabe mit Liste meldet jeden Eintrag.
- `workflow.activation-changed`: eine Aktivierung ist `active`, `paused` oder `off`. Wartet ein Zeitplan auf die Entscheidung zum Nachholen, gilt sie als `paused`.

Jedes Ereignis eines Laufs folgt dem Prüfpunkt, den es meldet, in derselben Reihenfolge. Ein Neustart der App meldet einen Lauf, dessen Arbeit beim Beenden noch lief, einmal mit `run-ended` und `outcome: 'unknown'`; danach nichts doppelt. Klärt ein späterer Abgleich den Ausgang, oder endet ein gescheiterter Lauf mit Stoppen oder Abbrechen, kommt `run-ended` noch einmal mit dem neuen Ausgang, ohne `run-resumed` dazwischen. Simulationen und Einzeltests einer Dienstaufgabe melden nichts.

## Eingriffe vor Lauf und Aufgabe

Vor jedem Lauf und jeder Aufgabe fragt der Kern die Eingreifer: Kern-Erweiterungen, dann Nutzer-Erweiterungen (architecture/136). Sie erlauben, ändern erklärte Felder (Eingaben, Prompt, Commit-Nachricht, Grenzen nur enger) oder lehnen mit einem erklärten Grund ab. Antwortet einer nicht in 5 s, wirft er oder antwortet er ungültig, hält der Lauf an („Prüfung ausgefallen“); im Laufmonitor geht es mit „Erneut prüfen“ oder „<Eingreifer> überspringen“ weiter. Neustart und Abzweigung gehen durch dieselbe Prüfung. Das Laufjournal und der Laufbericht nennen je Prüfpunkt die Eingriffe mit Ergebnis und geänderten Feldern. Prüfungen einzelner Aufgaben und Simulationen fragen keine Eingreifer. Referenz: [erweiterungs-api.md](erweiterungs-api.md#eingriffe-in-workflows-architecture136).

## Auslöser hören auf Ereignisse

Ein Startauslöser oder Warteknoten nennt ein Ereignis aus dem [Katalog](ereignisse.md) (architecture/129): im Inspektor **Ereignis**, dann den Namen und je Feld der Nutzlast ein Wort als Filter. Gespeichert ist das `{ kind: 'event', event: 'ticket.moved', where: { to: 'done' } }`; ein Filter, der nicht zur Nutzlast passt, ist ungültig. Ein Lauf startet einmal je passendem Ereignis, Schlüssel ist die `id` des Ereignisses. Trägt die Nutzlast eine Umgebung, gilt nur die eigene. Läufe dieses Auslösers melden `trigger: 'event'`.

Die Kurzformen bleiben und werden beim Lesen abgebildet (`wakesOf` in `src/shared/workflows/trigger-events.ts`). Ein Ereignis weckt, die Prüfung entscheidet wie bisher: Ticket wird bereit, Datei mit neuem Stempel, Feature mit neuer `spec.md`, neuer HEAD.

| Kurzform | Ereignis | Filter | danach |
| --- | --- | --- | --- |
| `file` | `files.changed` | Ordner der Datei, auch `folder: ''` (alles neu lesen) | Stempel der Datei vergleichen |
| `feature` | `files.changed` | Ordner des Features, auch `folder: ''` | `spec.md` da, vorher nicht |
| `ticket` | `ticket.created`, `ticket.moved`, `ticket.changed` | `ticket` ist der Pfad | Status `ready-for-agent`, vorher nicht |
| `git` | `git.head-moved`, `git.branch-changed` | `checkout: ''` (Hauptordner) | HEAD anders als der Stempel |
| `completion` | `workflow.run-ended` | `outcome: 'completed'` | neuer abgeschlossener Lauf des genannten Workflows im Laufjournal |

- **Kein Abfragen an der Uhr:** Der Takt von 5 s prüft nur noch Zeitpläne und Zeitgeber. Kein `stat`, kein `git` ohne Ereignis.
- **Öffnen der Umgebung:** Jedes Öffnen (auch das erste Fenster nach dem Start der App) vergleicht jede Aktivierung einmal mit ihrem Stempel: Was geschah, während die App zu war oder kein Fenster die Umgebung zeigte, steht in keinem Ereignis. Eine Aktivierung `kind: 'event'` liest stattdessen über ihren Cursor nach (`events.since`); ist er abgelaufen, startet nichts nach, und sie hört ab dem neuesten weiter. Ein nachgelesenes Ereignis und der Vergleich für dieselbe Änderung starten einen Lauf (Schlüssel aus dem neuen Stempel). Warteknoten ebenso.
- **Zyklen:** Wie bisher prüft die Aktivierung, ob ein Workflow sich über andere Aktivierungen selbst auslösen kann (`cycles.ts`). Ereignisse der Läufe tragen ihren Lauf: Endet ein Lauf, dessen Herkunftskette den Workflow enthält, startet er nicht noch einmal. Git-Ereignisse kennen ihren Schreiber nicht; der Auslöser gleicht den neuen HEAD mit dem Laufjournal ab (`<Knoten>.head` einer Git-Aufgabe Commit, Merge oder Rebase). Darum lässt sich ein Workflow, der selbst committet, auf `git` aktivieren, und sein eigener Commit startet ihn nicht erneut; ein späterer fremder Commit hat einen anderen Hash und startet. Tickets und Dateien prüft weiter die Aktivierung: Eine Aufgabe, die die beobachtete Datei schreibt, oder ein Agent im selben Workflow verhindert sie.
- **Pfade außerhalb des Wächters:** Der Wächter der Umgebung sieht nichts unter `.minimap/`, `.claude/`, `.git/`, `node_modules/` und nichts tiefer als 7 Ebenen. Ein Auslöser `file` oder `feature` auf so einen Pfad ist ein Befund der Prüfung; eine gespeicherte Aktivierung damit steht „Ausgesetzt – Pfad außerhalb des Wächters“.
- **Offen:** Ereignisse `ext.<id>.*` kommen nur, solange die Erweiterung läuft und vertraut ist; einen eigenen Zustand „braucht X“ zeigt die Aktivierung dafür noch nicht.

## Grenzen und lokale Freigaben

Automatische Auslöser werden je Projekt und Fassung lokal aktiviert. Minimap muss das Projekt geöffnet haben. Verpasste Zeitpunkte behandelt die gewählte Nachholregel. Ein persönlicher Auslöser kann auf mehreren Rechnern unabhängig laufen. Für einmalige Zuständigkeit die Zuweisung verwenden. Eine rechnerübergreifende Reservierung ist noch offen.

Für neue interaktive Sessions kann Minimap die Startoptionen festlegen. Bei vorhandenen Sessions kann der aktuelle Anbieter die wirksamen Rechte nicht sicher nachweisen. Die Promptvorlage lässt sich manuell übergeben. Für die Zustellung an eine bestehende Session muss die Aufgabe selbst ausdrücklich Vollzugriff verlangen. Eine geerbte Einstellung genügt nicht. Vor jedem Versand in einer vorhandenen Session müssen Ziel, Ordner und tatsächliche Anweisung erneut bestätigt werden. Bei fehlender oder mehrdeutiger Zuordnung bleibt der Versand gesperrt. Die Integration verwalteter Agenten wartet auf Agent Inbox V2.

Ein tatsächlicher Einzeltest einer Dienstaufgabe kann eine Wirkung auslösen. Vorher Eingaben, Ziel und Freigabe prüfen. Ein Kostenlimit kann Arbeit mit unbekanntem Verbrauch blockieren. Geheimnisse ausschließlich über die lokale Eingabe hinterlegen. Vor dem Teilen auch Freitext, Dateinamen und Berichte durchsehen.

Die Vorlage **Autopilot** ist ein Ausgangspunkt für einen eigenen Prozess. Die Umstellung des automatischen Ticketwächters ist separat geplant. Für externen Versand müssen Ziel und Daten bestätigt werden. Ein Pull-Request-Entwurf setzt einen bereits veröffentlichten Quellzweig voraus.

[Austausch und Dokumentation](workflows-austausch.md) · [Entscheidungen](../.scratch/workflows/spec.md) · [Lieferplan](../.scratch/workflows/specs/umsetzung.md)
