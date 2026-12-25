# Workflows im Projekt

Der mitgelieferte Ablauf dieses Repos von der Idee bis zur Wirkung: [Wertstrom](wertstrom.md).

Im Reiter **Work** öffnet **Workflows** die Bibliothek. Der Eintrag **Feature Backlog** bleibt der Weg zu Tickets und ihren Spalten. Eine Workflow-Definition beschreibt den Ablauf. Ein Lauf ist eine einzelne Ausführung einer veröffentlichten Fassung.

## Einen ersten Ablauf prüfen

1. **Neuer Workflow** wählen, einen Namen vergeben und mit der leeren Fläche beginnen.
2. **Start** einsetzen. Mit **Element anfügen** eine Promptaufgabe, eine Aufgabe für einen Menschen und **Ende** verbinden.
3. Im Inspektor eine Anweisung eintragen und die Bestätigung als Abschluss wählen. Bei der menschlichen Aufgabe die Entscheidung und bei Bedarf Eingabefelder festlegen.
4. **Prüfen** öffnet die Befunde. Ein Klick führt zum betroffenen Element. Gemeldet werden auch Schritte, die sicher blockieren: Zusammenführungen, an denen nie alle Wege ankommen, Aufträge mit `/` oder `!` am Anfang und Rechte, die eine Session nicht bekommt. Einen unvollständigen Entwurf kann man zwischenspeichern.
5. **Speichern**, dann **Simulieren** wählen. Mit **Schritt** zur Entscheidung gehen und **Überarbeiten** ausprobieren. Die Simulation nutzt Testdaten. Dafür werden keine Agenten gestartet.
6. Zum Entwurf zurückkehren. Erst **Veröffentlichen** legt eine feste Fassung an. **Lauf starten** zeigt Eingaben und benötigte Rechte, auch die der aufgerufenen Workflows. Nur nach Prüfung **Freigeben und starten** wählen. Eine Veröffentlichung allein startet keine Arbeit.

Die Definitionen liegen unter `.minimap/workflows/`. Ein externer Versionswechsel kann eine erneute Freigabe erfordern. Bei einem Konflikt beide Fassungen vergleichen, bevor der externe Stand übernommen wird. Ein früherer Stand lässt sich als Entwurf öffnen.

### Per Befehl prüfen und veröffentlichen

`npm run workflows -- pruefen [name…]` prüft im Repo die Entwürfe unter `.minimap/workflows/`, ohne Namen alle nicht archivierten. Der Befehl nutzt den Code der App: Modellprüfung, Startplan (Ziele und Rechte je Schritt) und gebundene Fassungen. Je Befund nennt er Datei, Schritt und Regel. Er schreibt nichts.

`npm run workflows -- veroeffentlichen <name…> --fassung <fassung>` prüft zuerst alle genannten Entwürfe und legt dann je eine feste Fassung an. Bei einem Fehler oder einer schon vergebenen Fassung schreibt er nichts. Ruft ein Entwurf eine neue Fassung eines anderen auf, den anderen zuerst in einem eigenen Aufruf veröffentlichen. Exit 0 ohne Fehler, 1 bei Fehlern, 2 bei falschem Aufruf. Ob ein Anbieter bereit ist, prüft erst die App beim Start.

## Den Anbieter eines Auftrags wählen

Jede Promptaufgabe kann ihren Anbieter nennen (Inspektor, **Anbieter**). Zur Wahl steht, was im Register angemeldet ist und in dieser Umgebung starten kann, als Terminal oder als Chat. Ohne Angabe nimmt Minimap den Anbieter, mit dem die Umgebung neue Sessions startet, sonst den ersten, der starten kann. Ein Kurzname von Claude Code als Modell (`opus`, `sonnet` …) ohne Anbieter meint weiter Claude Code.

- Modell und Aufwand nennt der Anbieter. Nennt eine Aufgabe einen eigenen Anbieter, erbt sie beides nicht vom Workflow.
- Der Startplan zeigt den Anbieter je Recht. Eine Freigabe gilt nur für ihn.
- Kann der Anbieter nicht starten, fehlt ihm das Modell oder bietet er das verlangte Recht nicht an, scheitert der Schritt, ohne eine Session zurückzulassen.
- **Grenzen:** Ein direktes Terminal steht nur zur Wahl, wenn Minimap seine Sessions wiederfindet; das Terminal von Codex gehört heute nicht dazu, sein Chat schon. Ein Skill geht als Name im Auftrag mit. Wer Skills nicht selbst lädt, etwa ein kleines lokales Modell, kennt seinen Inhalt nicht.

## Einen Lauf beaufsichtigen

- Eine Rückfrage ist ein Wartezustand. Ergebnis und Folgen prüfen, Antwort wählen und den Nachweis eintragen. Verlauf und Bericht zeigen Wahl, Werte, Grund und Zeitpunkt. Der Grund bleibt also im Laufjournal auf diesem Rechner; ein Text mit einem Geheimnis des Laufs wird abgewiesen.
- Hat ein Prompt erklärte Ausgaben, bittet Minimap den Agenten, sie am Ende seiner Antwort in einem Block `minimap-values` zu nennen (Prompttext `workflow.outputs`). Beim Annehmen stehen passende Werte als „Vorschlag des Agenten“ in den Feldern. In den Lauf gelangt nur, was ein Mensch bestätigt. Fehlt er, gilt ein `json`-Block; kleine Modelle benennen ihn oft so. Fehlen beide oder passt ein Typ nicht, bleibt das Feld leer.
- Eine Dateiaufgabe kann eine angenommene Entscheidung als Zeile an eine Markdown-Tabelle anhängen: im Inspektor Gate, Überschrift und Tabellenzeile wählen. Fehlt die Tabelle oder passt die Zahl der Spalten nicht, scheitert der Schritt.
- Ein aufrufender Lauf wartet auf seinen Teillauf auch nach einem Neustart der App. Ohne Frist wartet er unbegrenzt.
- **Kennzahlen** in der Bibliothek zeigt je Schritt den Median von Arbeit und Warten, wiederholte Läufe und Kosten, ab fünf Läufen. Der Export enthält nur Zahlen und Schrittarten.
- **Pause** hält neue Arbeit zurück. **Stoppen** erhält erledigte Arbeit. **Abbrechen** kann eine ausdrücklich konfigurierte Rücknahme anbieten. Sie benötigt eine eigene Bestätigung und einen geklärten Ausgang der vorherigen Arbeit.
- Bei unklarem Ausgang zuerst die tatsächliche Wirkung prüfen. Das ist besonders wichtig bei Befehlen, Dateien und externen Diensten. Ein Prüfpunkt stellt den Laufstand wieder her, aber keine geänderten Dateien oder versendeten Anfragen. Stoppen und Abbrechen gelten auch für noch offene aufgerufene Teilprozesse. Abgezweigte oder neu gestartete Läufe bleiben eigenständig.
- **Neu starten** beginnt einen eigenen Lauf. **Abzweigen** übernimmt einen geeigneten Prüfpunkt. Die Berichte stehen als JSON und Markdown zur Verfügung.

## Ereignisse der Läufe

Läufe melden ihre Übergänge als Ereignisse des Kerns (architecture/128, Katalog in [ereignisse.md](ereignisse.md)). Erweiterungen, die CLI und andere Workflows hören darauf, statt das Laufjournal abzufragen. Die Nutzlast nennt nur Kennungen und Wörter: Lauf, Workflow, Aufgabe (Knoten), nie Eingaben, Antworten oder Geheimnisse.

- `workflow.run-started`: Umgebung, Workflow, Lauf, Auslöser (`manual`, `event`, `schedule`, `completion`) und bei Bedarf `source`, der auslösende Lauf (Aufrufer, Ursprung eines Neustarts oder einer Abzweigung, der beendete Lauf eines Abschluss-Auslösers). Aufrufe, Neustarts, Abzweigungen und Wiederholungen einer Prüfung zählen als `manual`.
- `workflow.run-waiting`: worauf der Lauf wartet: `human` (Rückfrage, Pause, unklarer Ausgang, angehaltene Aufgabe), `event` oder `timer` (Warteknoten), `limit` mit `limit: 'steps'` oder `'budget'`, `interceptor` (ein Eingreifer fiel aus: „Prüfung ausgefallen“). `agent`: Minimap prüft die Bedingungen eines Promptschritts und wartet auf das Ergebnis des Agenten. Eine Wartephase meldet sich einmal; ein Wechsel des Grunds meldet sie neu.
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

**Daten des Ereignisses als Eingaben** (workflows/72): Ein Startauslöser ordnet in `inputs` Startfeldern Felder der Nutzlast zu, etwa `{ kind: 'event', event: 'pull-requests.merged', inputs: { pr: 'number' } }`; der Prompt nimmt den Wert als `{{start.pr}}`. Die Typen müssen gleich sein, umgerechnet wird nichts: Die Nummer eines Pull Requests ist eine Kennung und passt nur in ein Textfeld. Eine Pflichteingabe ohne Vorgabe braucht ein Nutzlastfeld, das nie fehlt; ein vertrauliches Startfeld nimmt keine Zuordnung. „Prüfen“ meldet jede andere Zuordnung (`triggerInputs`, `src/shared/workflows/trigger-inputs.ts`). Bei `ext.<id>.*` kennt nur die Erweiterung die Felder; dort prüft erst der Start den Wert. Fehlt beim Start ein nötiger Wert oder passt er nicht, startet kein Lauf, und die Aktivierung steht „Ausgesetzt“ mit `event-inputs`. Eine Pflichteingabe, die weder Vorgabe noch Zuordnung hat, verhindert die Aktivierung.

Die Kurzformen bleiben und werden beim Lesen abgebildet (`wakesOf` in `src/shared/workflows/trigger-events.ts`). Ein Ereignis weckt, die Prüfung entscheidet wie bisher: Ticket wird bereit, Datei mit neuem Stempel, Feature mit neuer `spec.md`, neuer HEAD.

| Kurzform | Ereignis | Filter | danach |
| --- | --- | --- | --- |
| `file` | `files.changed` | Ordner der Datei, auch `folder: ''` (alles neu lesen) | Stempel der Datei vergleichen |
| `feature` | `files.changed` | Ordner des Features, auch `folder: ''` | `spec.md` da, vorher nicht |
| `ticket` | `ticket.created`, `ticket.moved`, `ticket.changed` | `ticket` ist der Pfad | Status `ready-for-agent`, vorher nicht |
| `git` | `git.head-moved`, `git.branch-changed` | `checkout: ''` (Hauptordner) | HEAD anders als der Stempel |
| `completion` | `workflow.run-ended` | `outcome: 'completed'` | neuer abgeschlossener Lauf des genannten Workflows im Laufjournal |

- **Ein Ticket, ein Lauf** (workflows/28): Der Auslöser `ticket` reserviert sein Ticket vor dem Start über denselben Port wie der Autopilot (`TicketClaims`), so startet nie beides. Danach hält der Lauf das Ticket, bis er endet und keine seiner Aufgaben mehr läuft, wartet oder unklar ist; Testläufe halten nichts. Hält schon jemand das Ticket (ein anderer Lauf, der Autopilot, eine lebende Session), startet kein Lauf: Die Aktivierung zeigt „Aktiv – Lauf nicht gestartet, Ticket schon in Arbeit“, das Ereignis ist verbraucht, und erst das nächste „bereit“ startet wieder. Ist noch nicht bekannt, ob jemand daran arbeitet (Status der Sessions fehlt), wartet das Ereignis: „Aktiv – Lauf wartet, bis der Status der Sessions bekannt ist“; die nächste Liste der Sessions oder das nächste Öffnen prüft erneut. „Wiederholen“ und „Neu starten“ holen das Ticket zuerst zurück, wenn der Lauf es nicht mehr hält. Auslöser `kind: 'event'` reservieren nichts, auch nicht auf `ticket.*`.
  - **Anderer Rechner:** Liegt der Branch des Tickets auf dem Remote, ohne lokalen Worktree und nicht gemergt, gilt es wie beim Autopilot als beansprucht ([ADR 0029](adr/0029-der-autopilot-holt-und-spult-vor.md)): „Aktiv – Lauf nicht gestartet, Ticket auf anderem Rechner“, das Ereignis ist verbraucht. Grenze: Der Auslöser liest nur, was der Autopilot dieses Fensters zuletzt holte; er holt und pusht selbst nichts. Ist der Autopilot hier aus, läuft er ohne Fenster oder hat er noch nie geholt, ist nichts bekannt, und der Lauf startet. Zwei Rechner im selben Augenblick können dasselbe Ticket weiterhin beide nehmen.
  - **Autopilot ohne Fenster** ([ADR 0030](adr/0030-minimap-ohne-fenster.md)): Hält ein anderer Prozess die Sperre des Ordners und würde sein Autopilot das Ticket abholen (markiertes Feature, Auslöserspalte, nicht angehalten, kein gemerkter Fehlstart), könnte er es gerade starten. Das Ereignis wartet dann: „Aktiv – Lauf wartet kurz, Autopilot ohne Fenster könnte das Ticket gerade starten“. Steht sein Start im Verlauf, gilt das Ticket als in Arbeit. Sonst startet der Workflow nach etwa einer Minute, bei einem neuen Worktree des Tickets spätestens 20 Minuten, nachdem Minimap ihn zuerst sah, und ist damit nie dauerhaft blockiert. Grenze: Beginnt der andere Prozess erst nach dieser Frist oder in den zwei Sekunden, bis das Fenster seine Sperre bemerkt, können beide starten.
- **Kein Abfragen an der Uhr:** Der Takt von 5 s prüft nur noch Zeitpläne und Zeitgeber. Kein `stat`, kein `git` ohne Ereignis.
- **Öffnen der Umgebung:** Jedes Öffnen (auch das erste Fenster nach dem Start der App) vergleicht jede Aktivierung einmal mit ihrem Stempel: Was geschah, während die App zu war oder kein Fenster die Umgebung zeigte, steht in keinem Ereignis. Eine Aktivierung `kind: 'event'` liest stattdessen über ihren Cursor nach (`events.since`); kennt das Journal ihn nicht mehr, fehlt ein Stück, und sie startet für das, was es noch hält (`src/main/workflows/triggers/replay.ts`). Damit das selten geschieht, rückt der Cursor auch ohne Treffer vor, höchstens einmal je Stunde. Ein nachgelesenes Ereignis und der Vergleich für dieselbe Änderung starten einen Lauf (Schlüssel aus dem neuen Stempel). Warteknoten ebenso.
- **Zyklen:** Wie bisher prüft die Aktivierung, ob ein Workflow sich über andere Aktivierungen selbst auslösen kann (`cycles.ts`). Ereignisse der Läufe tragen ihren Lauf: Endet ein Lauf, dessen Herkunftskette den Workflow enthält, startet er nicht noch einmal. Git-Ereignisse kennen ihren Schreiber nicht; der Auslöser gleicht den neuen HEAD mit dem Laufjournal ab (`<Knoten>.head` einer Git-Aufgabe Commit, Merge oder Rebase). Darum lässt sich ein Workflow, der selbst committet, auf `git` aktivieren, und sein eigener Commit startet ihn nicht erneut; ein späterer fremder Commit hat einen anderen Hash und startet. Tickets und Dateien prüft weiter die Aktivierung: Eine Aufgabe, die die beobachtete Datei schreibt, oder ein Agent im selben Workflow verhindert sie. Bei Ereignissen von Pull Requests verhindert ein Agent die Aktivierung nicht: Ob er selbst das Label setzte, sagt GitHub nicht, weil er denselben Login hat. Dort begrenzt die Zahl der Starts einen Kreis (siehe [Unbeaufsichtigter Lauf an einem Pull Request](#unbeaufsichtigter-lauf-an-einem-pull-request)).
- **Pfade außerhalb des Wächters:** Der Wächter der Umgebung sieht nichts unter `.minimap/`, `.claude/`, `.git/`, `node_modules/` und nichts tiefer als 7 Ebenen. Ein Auslöser `file` oder `feature` auf so einen Pfad ist ein Befund der Prüfung; eine gespeicherte Aktivierung damit steht „ausgesetzt · Pfad nicht beobachtet“.
- **Offen:** Ereignisse `ext.<id>.*` kommen nur, solange die Erweiterung läuft und vertraut ist; einen eigenen Zustand „braucht X“ zeigt die Aktivierung dafür noch nicht.

## Abschluss durch geprüfte Bedingungen

Ein Promptschritt endet mit deiner Bestätigung oder mit **Geprüfte Bedingungen** (workflows/73): einer Liste, die ganz gelten muss, und einer Frist in Minuten. Minimap prüft sie selbst auf GitHub, nie am Text des Agenten; weder Agent noch Erweiterung können den Schritt als erfüllt melden.

```json
{ "kind": "facts", "pull": "{{start.pr}}", "minutes": 240, "conditions": [{ "kind": "checks-passed" }, { "kind": "label", "label": "done" }] }
```

| Bedingung | gilt, wenn |
| --- | --- |
| `checks-passed` | die CI auf dem aktuellen Commit des Pull Requests grün ist; ohne CI gilt sie nicht |
| `draft` | er ein Entwurf ist (`true`) oder keiner (`false`) |
| `label` | er das Label trägt; mit `"fresh": true` nur, wenn es seit dem Beginn des Schritts gesetzt wurde und sein Kopf der Commit ist, der beim Senden im Worktree lag |
| `review` | das jüngste Review mit Urteil auf seinem aktuellen Commit `approved` oder `changes` ist |
| `opened` | nach dem Beginn des Schritts ein Pull Request von `branch` entstand; mit `"draft": true` nur als Entwurf |

- **Welcher Pull Request:** `pull` ist genau ein Verweis auf einen Wert des Laufs mit der Nummer. `opened` braucht keinen; `branch` nennt den Branch, auch mit Verweisen. Nach dem Merge zählt, was an seinem gemergten Kopf gilt. Ein ohne Merge geschlossener Pull Request oder einer aus einem Fork erfüllt nichts. Ohne gültige Nummer oder gültigen Branch sendet Minimap den Auftrag nicht.
- **Ein frisches Label** (`fresh`) schließt ein altes Ergebnis aus: Den Zeitpunkt nennt GitHub. Ist der Commit im Worktree nicht lesbar, sendet Minimap den Auftrag nicht. `fresh` und `draft` bei `opened` stehen in der Definition; das Formular zeigt sie, stellt sie aber nicht ein.
- **Solange die Session arbeitet,** wartet der Schritt, auch wenn die Bedingungen schon gelten: Ein weiterer Commit kann sie noch ändern.
- **Ruht oder endet sie** zwei Minuten lang, liest Minimap einmal frisch. Gilt alles, ist der Schritt fertig. Fehlt nur das Ende der CI auf dem aktuellen Commit, wartet er weiter bis zur Frist. Sonst, auch wenn GitHub nicht lesbar ist, steht der Lauf auf „braucht dich“.
- **Lässt sich nicht sagen, ob sie arbeitet,** endet der Schritt nur mit erfüllten Bedingungen oder mit der Frist.
- **Mit der Frist** liest Minimap noch einmal: Gilt alles, ist der Schritt fertig, sonst braucht er dich. Sie zählt ab dem Beginn des Schritts, auch über einen Neustart der App; der Auftrag geht dabei nicht noch einmal raus.
- **„Braucht dich“** ist dieselbe Entscheidung wie bei einer Bestätigung: abschließen, ablehnen und wiederholen oder den Lauf beenden. Während Minimap prüft, lässt sich der Lauf nur anhalten, stoppen oder abbrechen.
- **GitHub** liest Minimap dafür im selben Takt wie für die Auslöser ([ADR 0050](adr/0050-github-regelmaessig-lesen-nur-fuer-autopiloten.md)). Ist die Erweiterung Pull Requests aus, gilt keine Bedingung als erfüllt.
- **„Prüfen“** meldet unvollständige oder unpassende Angaben als `factsCompletion`: fehlende Frist, leere Liste, unbekannter Verweis, gemischt mit einer Bestätigung, Ausgaben oder Formularfelder am selben Schritt.

## Anhalten durch Minimap

Minimap kann den Lauf eines Autopiloten mitten in der Arbeit anhalten und später ohne Klick in derselben Session fortsetzen (workflows/84, [ADR 0052](adr/0052-ein-rechner-beansprucht-einen-pull-request.md)). Der Code liegt in `src/main/workflows/halts/`; der Laufmonitor bietet ihn als `halts.halt(runId, reason, page)`, `halts.resume(runId, page)` und `halts.list()`.

- **Der Halt steht im Laufjournal:** Der Prüfpunkt der Pause nennt Grund, Abschnitt (`ending`, `halted`, `waking`) und die Sessions. So übersteht er einen Neustart der App. Eine Pause von Hand hat keinen Halt; Minimap setzt sie nie fort.
- **Anhalten:** Läuft noch ein Befehl oder ist der Start einer Session noch unterwegs, wartet Minimap erst dessen Ergebnis ab (`halting`). Dann pausiert es den Lauf mit seinem Aufrufer und den aufgerufenen Läufen und beendet zuletzt die Sessions mit `claude stop`. Der Worktree bleibt, wie er ist. Lässt sich nicht sagen, ob eine Session noch läuft, bleibt der Halt bei `ending` und fragt alle 30 Sekunden wieder, höchstens zehnmal; erst danach gilt das Beenden als gescheitert. Nach einem Start der App räumt Minimap erst auf, wenn die Anbieter geprüft sind.
- **Nicht angehalten** wird, was nicht von selbst gestartet wurde, nur auf einen Menschen wartet, von Hand pausiert ist oder in einer Session arbeitet, die der Nutzer übernommen hat (`taken-over`): im eigenen Terminal, mit einem Text in der Eingabe oder unter neuer ID.
- **Fortsetzen** startet `claude --bg --resume <id>` mit dem Prompttext `workflow.resume`: Der Agent prüft zuerst den Worktree und arbeitet dann weiter. Die Session behält ihre gespeicherten Rechte. Eigene Zusatzargumente am Weg `claude.background` gäben ihr andere; dann startet nichts (`flag-locked`). Kann gerade nichts starten, bleibt der Halt (`later`), und der Abstand bis zum nächsten Versuch wächst von 30 Sekunden auf fünf Minuten; „Fortsetzen“ von Hand wartet ihn nicht ab. `waking` steht erst im Journal, wenn alles geprüft und der Ordner gehalten ist, unmittelbar vor dem Start.
- **Nie zweimal:** Läuft die Session schon, startet Minimap nichts. Ein ungewisser Start bleibt ungewiss, auch nach einem Ende der App mitten im Wecken.
- **Braucht dich:** Scheitert das Beenden oder Wecken, steht der Lauf auf „braucht dich“ mit einem der Gründe `halt-failed`, `resume-failed`, `resume-uncertain`, `session-in-use`, `flag-locked`, `workspace-trust` oder einem Grund des Kontos.
- **Fristen** geprüfter Bedingungen, von Zeitgebern und Aufrufen verschieben sich um die Dauer des Halts. Ein frisches Label zählt weiter ab dem Beginn des Schritts.
- **Gleichzeitig:** Ein angehaltener Lauf behält seinen Platz, außer gegenüber der Fastlane, und meldet kein `workflow.run-waiting`.

## Autopiloten

Der Reiter **Autopiloten** zeigt oben den Ticket-Autopiloten mit seinem Schalter; die Zeile öffnet seine Einstellungen. Darunter steht jeder Workflow, dessen neueste veröffentlichte Fassung einen anderen Auslöser als „von Hand“ hat: Auslöser, Zustand, laufender oder letzter Lauf, Schalter. Der Zustand kommt aus der lokalen Aktivierung und den Läufen, einen eigenen Bestand gibt es nicht.

- **Einrichten:** **Eigener Workflow** nimmt die Schritte eines veröffentlichten Workflows, dazu Name, Ereignis mit Filter und Eingaben. **Einschalten** legt daraus einen eigenen Workflow an, veröffentlicht und aktiviert ihn. Mitgelieferte [Vorlagen](#vorlagen-für-pull-requests) sind mit „Einrichten“ und „Einschalten“ an.
- **Rechte:** Der Dialog zeigt vor dem Klick, was der Autopilot ohne Rückfrage darf. Braucht die veröffentlichte Fassung etwas anderes, schaltet er nicht ein, sondern zeigt die neuen Rechte. Zu einer Session steht je Fähigkeit eine Zeile. Gesperrt sind nur `gh pr merge` und das MCP-Werkzeug zum Mergen (`UNATTENDED_DENIED` in `src/shared/cli-calls/claude-runs.ts`); andere Wege zum Merge sind es nicht. Auch der Schalter einer Zeile führt beim Einschalten über den Dialog; Ausschalten wirkt sofort.
- **Braucht dich:** Hält ein Lauf an, nennt die Zeile den Grund seines letzten Prüfpunkts (`blockedBy`), und **Lauf öffnen** zeigt ihn im Laufmonitor.
- **Entfernen** schaltet aus und archiviert; Fassungen und Läufe bleiben. Der Name ist danach frei, auch für Vorschläge von Agenten: Ein neuer Autopilot heißt genauso und bekommt die nächste freie Datei (`Name 2.bpmn`, `freeFile`).
- **Fertig, wenn:** Hat der Workflow geprüfte Bedingungen, nennt der Dialog sie.
- **Ändern:** **Speichern** veröffentlicht die nächste Fassung und schaltet sie ein. Enthält der Entwurf unveröffentlichte Änderungen, ändert der Dialog nichts. Andere Auslöser als Ereignisse ändert der Editor.
- **Ausgesetzt:** Eine neuere veröffentlichte Fassung oder andere Rechte setzen die Aktivierung aus (`version`, `rights`), bis ein Mensch im Dialog zustimmt. Eine ältere Fassung lässt sich nicht aktivieren. Ebenso, wenn der Workflow nicht mehr dir zugewiesen ist (`unassigned`), seine Fassung oder eine aufgerufene fehlt (`missing`) oder der Anbieter eines Agentenschritts nicht bereit ist (`provider`). Ausgesetzt ist sie nie ohne Grund (`PAUSE_REASONS` in `src/shared/contract/workflow-runs.ts`).
- **Ältere Aktivierungen:** Vor workflows/74 fragten automatisch gestartete Agentenschritte vor dem Schreiben. Eine Aktivierung von damals mit einem Agentenschritt, auch in einem aufgerufenen Workflow und auch ein Zeitplan, setzt darum einmal mit `rights` aus, bis ein Mensch sie neu einschaltet. Ohne Agentenschritt läuft sie weiter.
- **Wieder einschalten** behält, was schon wartete, auch nach einer Pause; nur Ausschalten verwirft es. Für `loop` zählen danach nur Läufe seit dem Einschalten.
- **Zeitpläne:** Mit „Begrenzt nachholen“ oder von Hand zugesagte Termine starten nacheinander, auch wenn inzwischen der nächste Termin kommt. Von den übrigen wartet nur der jüngste.
- **Vorübergehend:** Solange Minimap die Anbieter noch prüft, etwa nach dem Start, eine Datei oder Ablage gerade nicht lesbar ist oder das Fenster des Projekts fehlt, setzt nichts aus. Das Ereignis bleibt, und der nächste Takt versucht es wieder (`src/main/workflows/triggers/verify.ts`).
- **Gleichzeitig:** So viele Läufe dieses Autopiloten arbeiten höchstens zugleich, 1 bis 10, ohne Angabe einer. Die Zahl steht in der Aktivierung, nicht in der Fassung. Ein Lauf, der nur noch auf einen Menschen wartet, zählt nicht mit, denn er arbeitet nicht (`src/main/workflows/triggers/idle.ts`); arbeitet seine Session noch, zählt er, ebenso, solange Minimap den Stand der Sessions nicht lesen kann, etwa kurz nach dem Start. Am selben Pull Request schreibt trotzdem nur einer. Das gilt für jeden Auslöser, auch für Zeitpläne. Wie viele Ereignisse warten, nennt die Zeile (`queued` der Aktivierung, `workflow-runs.triggers`).
- **Starts am Tag:** An Pull Requests startet ein Autopilot in 24 Stunden höchstens so oft, 1 bis 100, ohne Angabe 20 (`startsPerDay` der Aktivierung). Danach setzt er mit `loop` aus. Dreimal am selben Pull Request bleibt fest.
- **Vorhandene aufnehmen:** Ist der Schalter beim Einschalten an, kommen die offenen Pull Requests, die schon passen, einmal in den Stapel, als wäre ihr Ereignis gerade gekommen, mit demselben Filter und denselben Prüfungen (`triggers/existing-pulls.ts`). Den Schalter gibt es nur, wo der Stand reicht: `label-added`, `opened`, `ready-for-review` und `checks-finished`. Die Aktivierung merkt sich `existing`, bis GitHub gelesen ist; danach nimmt weder ein Neustart noch Speichern sie noch einmal auf.
- **GitHub:** Solange ein eingeschalteter Autopilot auf Pull Requests hört, steht oben, wann Minimap GitHub zuletzt las oder warum es scheiterte (`pull-requests.watch-changed`), mit einem Knopf zum Abgleichen. Den Abstand setzt „Minuten zwischen Abfragen“ (Einstellungen › Erweiterungen › Pull Requests, 1 bis 60, ohne Angabe 5), ohne Neustart.

### Vorschläge von Agenten

Ein Agent kann einen Autopiloten über die [Agenten-API](howto/neue-operation-der-agenten-api.md) vorschlagen (`src/shared/agent-api/operations/propose-an-autopilot.ts`). Einschalten kann ihn nur ein Mensch; eine Operation dafür gibt es nicht.

| Operation | Stufe | Was sie tut |
| --- | --- | --- |
| `autopilots.events` | Ansicht | Ereignisse der laufenden Erweiterungen mit Satz, Feldern und möglichen Werten |
| `autopilots.list` | Sehen | Autopiloten, Vorlagen, veröffentlichte Workflows und offene Vorschläge der Umgebung |
| `autopilots.propose` | Steuern | legt einen Vorschlag aus Vorlage oder Workflow an; mit `proposal` ersetzt sie einen eigenen |
| `autopilots.withdraw` | Steuern | zieht einen eigenen zurück |

- **Ansicht:** Der Vorschlag steht oben in der Liste als „Vorschlag von …“ mit dem Namen, unter dem Minimap den Agenten kennt. **Prüfen** öffnet denselben Dialog wie beim Einrichten von Hand, mit den echten Rechten. **Einschalten** richtet genau das Gezeigte ein, **Verwerfen** entfernt den Vorschlag.
- **Änderung bei offenem Dialog:** Ändert der Agent den Vorschlag oder zieht ihn zurück, sagt der Dialog es und schaltet nicht mehr ein, bis man ihn neu öffnet.
- **Ablage:** `userData/workflow-proposals.json`, nicht `.minimap/workflows/`: Im Projekt stünde er in Git und bei jedem im Team und ließe sich unter fremdem Namen von Hand hineinschreiben. Er nennt nur Quelle, Auslöser, Name, „Gleichzeitig“, „Starts am Tag“ und „Vorhandene aufnehmen“, nie Schritte oder Rechte.
- **Prüfung:** dieselben Regeln wie im Dialog und beim Einschalten (`src/main/workflows/proposals/check.ts`). Jeder Grund steht in der Beschreibung der Operation. Vorgeschlagen werden nur Auslöser auf Ereignisse des Kerns und seiner Erweiterungen, keine Zeitpläne und keine `ext.*`.
- **Grenzen:** höchstens 10 offene je Umgebung, je 8.000 Zeichen. Ändern und zurückziehen kann nur derselbe Agent; alle Sessions von Minimap gelten dabei als einer.

### Vorlagen für Pull Requests

Die Erweiterung Pull Requests bringt drei Vorlagen mit (`src/shared/plugins/pull-requests/autopilots.ts`, Slot `autopilotTemplates`); ist sie aus, fehlen sie. Jede ist ein Agentenschritt mit neuer Session und höchstens dem Profil `workspace`:

| Vorlage | Startet bei | Fertig, wenn | Frist |
| --- | --- | --- | --- |
| **Umsetzen** | Label `ready-for-dev` | CI grün, kein Entwurf | 8 Stunden |
| **Review** | bereit zum Review | Label `done` frisch gesetzt, kein Entwurf, CI grün | 4 Stunden |
| **Retro** | gemergt | neuer Entwurf von `retro/pr-<Nummer>` | 2 Stunden |

- **Kette:** Die drei hängen nur über GitHub zusammen. „Umsetzen“ nimmt den Entwurfsstatus weg, „Review“ wartet, bis dessen Lauf fertig ist. Nach einem Befund kommentiert „Review“, setzt den Pull Request auf Entwurf zurück und „braucht dich“. „Review“ prüft jede Regel einer `DEFINITION_OF_DONE.md` einzeln; liegt der Branch hinter seiner Basis, ist das immer ein Befund. Das prüft der Agent mit Git: Der Stand, den Minimap von GitHub liest, sagt nicht, ob ein Branch zurückliegt. Den Merge macht ein Mensch, auch sofort nach `done`: „Review“ wird dann trotzdem fertig, und „Retro“ startet, ohne darauf zu warten, denn sie arbeitet in einem eigenen Worktree.
- **Auftrag:** Er steht vollständig im Prompt (Einstellungen, Prompttexte, „Autopiloten“) und bekommt nur Nummer und Branch, nie Text aus dem Pull Request. Ein geänderter Prompttext gilt für Autopiloten, die danach eingerichtet werden.
- **Anbieter:** Die Vorlage nimmt den ersten Anbieter, der ohne Klick starten kann, und zeigt ihn unter den Rechten. Gibt es keinen, nennt der Dialog den Grund.
- **Voraussetzungen im Projekt:** eine CI und die Labels `ready-for-dev` und `done`. Ohne `ready-for-dev` startet „Umsetzen“ nie; ohne CI oder `done` „braucht dich“ der Lauf. Der Branch des Pull Requests darf nicht im Haupt-Checkout ausgecheckt sein, sonst hält der Lauf an, bevor der Agent startet.

### Unbeaufsichtigter Lauf an einem Pull Request

Startet ein Ereignis eines Pull Requests einen Lauf, arbeiten seine Schritte in dessen Worktree (`src/main/workflows/git/pull-workspace.ts`), auch solche, die nur lesen.

Vor dem ersten Schritt holt Minimap den Branch des Pull Requests von `origin`, nur diesen, und vergleicht ihn mit dem lokalen (`pull-tip.ts`, [ADR 0029](adr/0029-der-autopilot-holt-und-spult-vor.md)):

| Lokaler Branch | Was geschieht |
| --- | --- |
| gleich oder voraus | weiter |
| fehlt | Er entsteht vom geholten Stand. |
| liegt zurück, nirgends ausgecheckt | Minimap spult ihn vor. |
| liegt zurück in einem sauberen Worktree, den Minimap für einen Lauf oder den Ticket-Autopiloten anlegte | ebenso; arbeitet dort gerade jemand, „braucht dich“ der Lauf (`checkout-busy`) |
| liegt zurück in einem anderen Worktree | Nichts wird angefasst oder gesendet; der Lauf „braucht dich“ (`branch-behind`). |
| auseinandergelaufen | ebenso (`branch-diverged`) |
| nicht zu holen, etwa offline, abgemeldet oder auf GitHub gelöscht | ebenso (`fetch-failed`); „Wiederholen“ holt erneut |

| Worktree des Branches | Was geschieht |
| --- | --- |
| vorhanden und sauber | Der Lauf nimmt ihn. |
| fehlt | Minimap legt ihn an. |
| vorhanden mit Änderungen von anderen | Nichts wird angefasst oder gesendet; der Lauf „braucht dich“. |
| vorhanden, und darin steht noch die ruhende Session eines früheren Laufs | Der Lauf nimmt ihn (siehe unten). |
| nur im Haupt-Checkout ausgecheckt | ebenso |
| fehlt, und der geöffnete Ordner ist selbst ein Worktree | ebenso (`linked-checkout`): Autopiloten brauchen den Hauptordner des Repos. |
| Ordner nicht lesbar | ebenso |

Eine Session bleibt nach dem Ende ihres Schritts gelistet; Minimap beendet sie nicht. Sie belegt den Ordner für einen späteren Lauf nicht mehr, wenn das Laufjournal belegt, dass ein Lauf sie startete und ihr Schritt abgeschlossen ist, sie frei ist und seitdem in ihr niemand sprach (`src/main/workflows/settled-sessions.ts`). Es zählt die Zeit des letzten Beitrags, nicht die der Datei: Claude Code fasst eine ruhende Session nach drei Minuten von selbst zusammen. Jede andere Session belegt ihn: eine arbeitende, eine wartende, eine mit unbekanntem Stand und eine, in die danach jemand schrieb.

**Nach dem Merge** (`pull-requests.merged`) gilt ein anderer Weg (`merged-workspace.ts`), denn der Branch ist oft schon gelöscht: Minimap holt nur den Zielbranch von `origin` und legt für den Lauf einen neuen Branch und Worktree von dessen geholtem Stand an. Der lokale Zielbranch bleibt, wie er ist. Gibt es den neuen Branch schon, lokal oder auf `origin`, „braucht dich“ der Lauf (`branch-exists`); lässt sich nichts holen, ebenso (`fetch-failed`).

Ab dem ersten Schritt gehört der Ordner zum Lauf: Was seine Session dort liegen lässt, hält weder den nächsten Schritt noch das Fortsetzen auf. Minimap holt dann nichts mehr. Kein Lauf räumt diesen Worktree weg.

**Mehrere Rechner** (`triggers/pull-claim.ts`, `src/main/pull-requests/claims.ts`, [ADR 0052](adr/0052-ein-rechner-beansprucht-einen-pull-request.md)): Ein Lauf startet nur, wenn dieser Rechner den Pull Request beansprucht.

- **Anspruch:** Wenn sonst alles den Start erlaubt, legt Minimap auf GitHub die Referenz `refs/minimap/claims/pr-<Nummer>` an, mit Kennung und Name des Rechners und dem Zeitpunkt. GitHub legt sie nur einmal an, auch wenn alle Rechner dasselbe Konto nutzen. Von selbst schreibt Minimap sonst nichts auf GitHub; das Label `fastlane` setzt und entfernt es nur auf einen Klick.
- **Fremder Anspruch:** Das Ereignis wartet, ohne spätere aufzuhalten oder einen Platz unter „Gleichzeitig“ zu belegen; nach dem Merge verfällt es. Eine Markierung, die sich nicht lesen lässt, zählt als fremd. Kein Rechner übernimmt sie von selbst.
- **Kein Anspruch zu bekommen**, etwa offline, abgemeldet, an der Anfragegrenze oder ohne Schreibrecht: Nichts startet, und die Zeile des Autopiloten nennt den Grund (`claim` der Aktivierung). Der nächste Versuch kommt nach dem nächsten Lesen von GitHub.
- **Freigeben:** Die Übersicht des Pull Requests und der Stapel der Ansicht „Autopiloten“ nennen den Rechner und seit wann. „Freigeben“ löscht nach einer Rückfrage genau diesen Anspruch, auch einen fremden. Ein laufender Lauf arbeitet weiter. Einen eigenen kann auch dieser Rechner wieder nehmen, wenn für den Pull Request noch etwas wartet.
- **Name:** derselbe wie in den Kosten, zu ändern dort oder am Stapel. Schon gesetzte Ansprüche behalten auf GitHub den alten. Den eigenen Anspruch erkennt Minimap an der Kennung, darum bleibt er nach einem neuen Namen der eigene.
- **Aufräumen:** Höchstens einmal am Tag, solange ein Autopilot auf Pull Requests hört, löscht Minimap eigene Ansprüche auf Pull Requests, die über 30 Tage geschlossen sind.
- **Von Hand** gestartete, wiederholte und abgezweigte Läufe brauchen keinen Anspruch.

**Stapel** (`triggers/stack.ts`, `src/shared/workflows/autopilots/stack.ts`, `src/main/pull-requests/places.ts`): Was bei den Autopiloten wartet, startet in dieser Reihenfolge, über alle Autopiloten der Umgebung:

1. **Fastlane**, 2. **Priorität** (Label `P0` bis `P3` oder `priority:P0` bis `priority:P3`; bei zweien die höhere, ohne Label nach `P3`), 3. **Alter** (wer am längsten wartet).

- **Labels:** Es zählt der zuletzt gelesene Stand, nicht der beim Ereignis. Was gerade nicht starten kann, hält Spätere nicht auf.
- **Pull Requests zugleich** (Einstellungen › Erweiterungen › Pull Requests, ohne Angabe 3): So viele beansprucht dieser Rechner höchstens, über alle offenen Umgebungen, in denen ein Autopilot auf Pull Requests hört. Es zählen eigene Ansprüche auf offene Pull Requests ohne das Label `done`, dasselbe Repository einmal. An der Grenze setzt Minimap keinen neuen Anspruch: Der Pull Request wartet, bleibt für andere Rechner frei, und die Zeile sagt „kein Platz frei“. Ein schon beanspruchter macht weiter, die Fastlane geht darüber hinaus.
- **Mehrere Umgebungen:** Ein Platz ist vergeben, sobald ein Autopilot danach greift, und wieder frei, wenn der Anspruch scheitert. Einen freien Platz bekommt der Vorderste, der in einer der Umgebungen wartet. Bevor jede ihre Pull Requests und Ansprüche einmal gelesen hat, nimmt Minimap nichts Neues, auch nicht in den übrigen: Was es dort schon hält, ist noch unbekannt. Gelingt das in einer Umgebung 10 Minuten lang nicht, gerechnet ab dem Zeitpunkt, seit dem dort etwas zuhört, geht es in den übrigen weiter: Sie zählt nichts, bis sie gelesen ist, und so lange startet in ihr selbst nichts. Eine Umgebung ohne Repository auf GitHub hält nichts auf.

- **Zwei Fastlanes** ordnet nur das Alter, nicht die Priorität.

**Der Stapel in der Ansicht „Autopiloten“** (workflows/90) steht unter den Autopiloten, solange einer auf Pull Requests hört oder es Einträge gibt. Er zeigt alle offenen Ordner des Rechners:

- **Je Pull Request eine Zeile** mit Zustand („braucht dich“, „läuft“, „angehalten“, „wartet“), Autopilot und Schalter „Fastlane“, dazu Features mit Fastlane. Arbeitet mehreres daran, zählt der erste dieser Zustände. Zuerst steht die Fastlane, dann Begonnenes, dann Wartendes in seiner Reihenfolge, zuletzt Beanspruchtes, an dem nichts läuft; es „wartet“ und nennt den letzten Lauf.
- **Auf anderen Rechnern** stehen fremde Ansprüche mit Rechner und Zeitpunkt.
- **Zeilen anderer Ordner** nennen ihn und sind nur zu lesen. Freigeben und Fastlane gehen im Fenster ihres Ordners. Titel zeigt nur der eigene Ordner, denn das regelmäßige Lesen holt keine.
- **Fastlane** setzt oder entfernt das Label auch an einem Pull Request ohne Datensatz im Projekt; danach liest Minimap GitHub sofort neu.
- **„Angehalten“** heißt ein Lauf, den Minimap für eine Fastlane anhält, hier wie bei den Autopiloten, in Laufliste, Laufmonitor und bei den Tickets, mit „bis PR 352 fertig ist“. Von Hand pausiert heißt weiter „Pausiert“.

Woher es kommt: Die Arbeit liefert der Kern (`workflow-runs.stack`, `src/main/workflows/fastlane/works.ts`), Ansprüche und Label die Erweiterung Pull Requests (`pull-requests.claims`); die Oberfläche fügt beides zusammen (`src/renderer/src/pull-requests/stack.ts`). Ohne die Erweiterung fehlt der Abschnitt.

**Fastlane** (`src/main/workflows/fastlane/`, workflows/88): Arbeitet ein Autopilot an einem Pull Request mit dem Label `fastlane`, ruhen die Läufe aller übrigen Autopiloten des Rechners, in jeder offenen Umgebung, und nur an diesem Pull Request startet noch etwas, auch seine Review. Ein Autopilot, der auf ein Ticket oder die `spec.md` eines als Fastlane markierten Features auslöst, zählt ebenso, auch ein Lauf an einem Pull Request, dessen Datensatz unter `## Tickets` ein Ticket eines solchen Features nennt; nennt er mehrere Features, genügt eines. Ein Feature aus einem Ereignis wie `ticket.moved` erkennt Minimap nicht. Was angehalten wird und was nicht, steht unter [Anhalten durch Minimap](#anhalten-durch-minimap).

- **Aus dem Stand, nicht aus Ereignissen:** In jedem Takt leitet Minimap aus Laufjournal, Stapel und gelesenem GitHub ab, wer hält, und gleicht nur die Differenz aus. Ein verpasstes Ereignis oder ein Neustart ändert darum nichts.
- **Es wartet**, was nicht zur Fastlane gehört. Es geht nicht verloren, zählt nicht für „Starts am Tag“, und was währenddessen dazukommt, setzt keinen Autopiloten aus (`held`). Ein Lauf an etwas anderem nimmt der Fastlane keinen Platz unter „Gleichzeitig“.
- **Es geht weiter**, wenn der Pull Request `done` trägt, gemergt oder geschlossen ist oder das Label verliert; bei einem Feature, wenn alle Tickets in der Prüfspalte stehen oder erledigt sind. Setzt jemand `fastlane` erst nach `done`, hat der Pull Request wieder Vorrang, bis `done` neu gesetzt ist; ohne die Zeiten von GitHub zählt `done`.
- **Pull Request und Feature:** Der Datensatz gilt aus dem Worktree des Branches, sonst aus dem geöffneten Ordner, gelesen im selben Durchgang wie GitHub (`src/main/pull-requests/record-features.ts`). Trägt der Pull Request `done`, zählt er nicht mehr zum Feature. Der Schalter an seiner Zeile bleibt der des Labels; das Feature steht im Stapel als eigene Zeile.
- **Wartet die Fastlane auf einen Menschen**, geht die übrige Arbeit ebenfalls weiter: Einer ihrer Läufe braucht dich und keiner arbeitet, oder ihr letzter Lauf endete ohne Ergebnis. Arbeitet wieder einer, halten die übrigen erneut an.
- **Zwischen zwei Läufen**, etwa nach „Umsetzen“ und vor „Review“, bleibt der Halt mindestens zwei Minuten und bis ein danach begonnenes Lesen von GitHub nichts Neues bringt. Läuft die CI, bleibt er bis zu zwei Stunden; wartet etwas an der Fastlane, bis zu 30 Minuten.
- **GitHub nicht lesbar:** Das allein beginnt und beendet keinen Halt; es gelten die zuletzt gelesenen Labels. Nach dem Ende des letzten Laufs bleibt er höchstens 30 Minuten.
- **Nach einem Neustart** wartet Angehaltenes eine Minute, ob sich seine Fastlane zeigt. Bis GitHub gelesen ist, bleibt es angehalten, solange ein Lauf arbeitet, und nichts Neues hält an. Ist ihre Umgebung zu, geht es weiter, und es hält wieder an, wenn sie öffnet und dort ein Lauf arbeitet.
- **Zwei Fastlanes** kommen nacheinander, die ältere zuerst. Die zweite startet erst, wenn die erste abgenommen ist oder auf einen Menschen wartet, und vor der übrigen Arbeit. Lässt sich ihr angehaltener Lauf 30 Minuten lang nicht wecken, geht die übrige Arbeit vor.
- **Setzt du einen angehaltenen Lauf selbst fort,** arbeitet er bis zum Ende dieses Halts weiter, mit seinem Aufrufer und den aufgerufenen Läufen.

**Fastlane und Ticket-Autopilot** (workflows/89): Beide Seiten halten füreinander an. Ein Ticket ist Arbeit an seinem Feature und, wenn es an einen Pull Request gebunden ist, auch an dem.

- **Für eine Fastlane ruhen** die Sessions, die der Ticket-Autopilot für andere Tickets von selbst gestartet hat, in jeder offenen Umgebung, und er startet nichts Neues an anderem. Danach arbeiten sie in derselben Session weiter (`src/main/autopilot/ticket-halt.ts`, über dieselben Aufrufe wie bei den Läufen). Nicht angehalten wird, was wartet, was du übernommen hast und was „Erneut starten“ begann.
- **Der Halt steht am Lauf** in `autopilot-runs.json` (`halt`: `ending`, `halted`, `waking`, `woken`), immer vor dem Schritt. Das Ticket gilt solange als in Arbeit: nicht hängengeblieben, kein Fehlstart, kein zweiter Start, die Zeitgrenze zählt nicht, der Worktree bleibt.
- **Tickets eines Features mit Fastlane kommen zuerst.** Was für sie anhält, nimmt ihnen keinen Platz. Solange eines arbeitet, ruht die übrige Arbeit des Rechners.
- **Es geht weiter**, wenn alle Tickets des Features in der Prüfspalte stehen, die Marke fällt oder keines ohne einen Menschen weiterkommt. Kann noch eines starten, bleibt der Halt bis zu 30 Minuten, sonst zwei Minuten nach dem letzten.
- **Scheitert das Wecken**, steht das Ticket unter „Hängengeblieben“ mit dem Grund und startet nur mit „Erneut starten“. Ist das Limit des Kontos erreicht oder braucht das Konto dich, bleibt es bis danach angehalten. Ein ungewisses Wecken wiederholt Minimap nie.
- **Schaltest du den Ticket-Autopiloten aus**, setzt Minimap Angehaltenes trotzdem fort: Ausschalten beendet auch sonst keine Arbeit. Ist die Umgebung zu, ruht es, bis du sie wieder öffnest.
- **Öffnest du eine angehaltene Session selbst**, gehört sie dir; Minimap hält sie nicht mehr an und weckt sie nicht.
- **Einen Pull Request mit Fastlane** erkennt der Ticket-Autopilot an seinen Tickets nur, wenn Minimap GitHub für diese Umgebung liest, also ein Autopilot auf Pull Requests hört.
- **`minimap autopilot`** kennt keine Fastlane: Es hält nichts an und weckt nichts.

**Ein Repository in zwei Umgebungen:** Beide sehen den Anspruch des Rechners als eigenen. Darum bearbeitet einen Pull Request nur die Umgebung, in der zuerst ein Lauf begann. In der anderen wartet er, und was derselbe Autopilot dort schon übernommen hat, verfällt. Schließt die erste, ist die andere frei.

**Wann ein Ereignis startet** (`triggers/admission.ts`):

- **Es wartet**, solange die erlaubte Zahl von Läufen arbeitet, am selben Pull Request noch ein Lauf schreibt (auch der eines anderen Autopiloten), ein anderer Rechner ihn beansprucht, auf diesem kein Platz frei ist, eine Fastlane dran ist, das Fenster des Projekts fehlt oder lädt oder sich Zuweisung und eigener Login nicht lesen lassen (auch ein Stand, der älter als 10 Minuten und als zwei Abfragen ist). Es steht mit dem Cursor in der Aktivierung, übersteht einen Neustart und startet höchstens einmal. Je Pull Request wartet nur das jüngste, seit dem ersten. Warten mehr als 100, setzt der Autopilot aus (`backlog`); offene Pull Requests zählen dabei nicht, denn jeder wartet nur einmal und verfällt, wenn er schließt. Ausschalten verwirft, was wartet.
- **Es verfällt**, wenn der Pull Request jemand anderem zugewiesen ist, auch neben dir, aus einem Fork kommt, inzwischen geschlossen ist oder das Label nicht mehr trägt, auf das der Autopilot mit `label-added` hört: Wer `ready-for-dev` wegnimmt, zieht den Pull Request zurück. Nach `merged` zählt „geschlossen“ nicht. Das gilt auch für einen Autopiloten, der nur liest. Nimmt der andere seine Zuweisung zurück, startet erst das nächste Ereignis.
- **Ein Branchname mit Zeichen, die eine Shell auswertet** (`$`, Backtick, `;`, `|`, Klammern, Anführungszeichen …), kommt in keinen Auftrag (`src/shared/workflows/event-text.ts`), ebenso ein Label und jeder Wert eines eigenen Ereignisses einer Erweiterung (`ext.*`); darin sind Leerzeichen erlaubt. Pfade der eigenen Umgebung (Tickets, Ordner) prüft Minimap nicht. Der Schritt hält vor dem Senden mit `branch-name` oder `event-text` an, der Lauf „braucht dich“, und andere Pull Requests laufen weiter. Das gilt auch, wenn ein Mensch den Lauf neu startet oder abzweigt.
- **Ein eigener Pull Request startet nichts** (`own-pull.ts`): Passt sein Branch auf eine Bedingung `opened` desselben Workflows, löst er diesen Autopiloten nie aus, bei keinem Ereignis, gleich wer ihn wann mergt.
- **Ein Merge geht nicht verloren:** Lässt sich die Zuweisung eines gemergten Pull Requests noch nicht lesen, wartet das Ereignis, und Minimap liest genau diesen Pull Request weiter mit ([ADR 0050](adr/0050-github-regelmaessig-lesen-nur-fuer-autopiloten.md)).
- **Der Autopilot setzt aus**, wenn ein Wert des Ereignisses wie ein Geheimnis aussieht (`sensitive`, dieselbe Prüfung wie beim Start von Hand) oder er zu oft lief (`loop`): am selben Pull Request dreimal oder insgesamt so oft, wie „Starts am Tag“ erlaubt, in 24 Stunden.

Ein Lauf, der nur liest, zählt nicht als Schreiber. Verschwindet das Fenster erst nach dem Start des Laufs, aber vor dem Senden, auch während Minimap den Worktree vorbereitet, hält der Schritt an (`window`) und geht weiter, wenn es wieder da ist. Kann der Auftrag schon draußen sein, gilt der Schritt als ungewiss, und ein Mensch gleicht ab.

**Rechte der Session.** Ein Lauf, den eine Aktivierung startete, bekommt den Start ohne Klick des Ticket-Autopiloten: Profil `workspace` oder `read-only`, nie `full` und nie `bypassPermissions`. Ihr Terminal kommt nicht nach vorn; hin führen die Sessionliste und der Lauf. Ein von Hand gestarteter, wiederholter oder abgezweigter Lauf fragt weiter vor jedem Schreiben. Wartet die Session bei geprüften Bedingungen zwei Minuten auf eine Antwort, „braucht dich“ der Lauf. Sperrt der Start ein Flag aus den eigenen Argumenten des Nutzers, etwa `--dangerously-skip-permissions`, startet nichts, und der Lauf nennt das als Grund (`flag-locked`), ebenso, wenn Claude Code dem Ordner noch nicht vertraut (`workspace-trust`): Das bestätigt nur ein Mensch, danach geht „Wiederholen“. Setzt das Repo in seinen eigenen Git-Einstellungen Hooks (`core.hooksPath`), Filter oder andere Programme, hält der Lauf vor dem Anlegen des Worktrees an (`git-config`, ADR 0021). Einschalten lässt sich ein Autopilot nur, wenn jeder Agentenschritt eine neue Session bei einem Anbieter startet, der unbeaufsichtigt starten und dabei Werkzeuge verweigern kann (`unattended` am Anbieter); heute ist das Claude Code im Terminal.

**Mergen.** Der Start verweigert `gh pr merge` und das Merge-Werkzeug von GitHub-Servern über MCP (`--disallowedTools`, nur für diese Session; keine Konfigurationsdatei ändert sich). Das ist kein vollständiger Schutz: `gh api`, ein direkter Push auf den Zielbranch oder ein anders geschriebener Aufruf fallen nicht darunter. Wer sicher sein will, schützt den Zielbranch auf GitHub.

**Ausschalten** startet nichts Neues. Laufende Sessions arbeiten weiter, und Minimap prüft ihre Bedingungen bis zum Ende.

## Grenzen und lokale Freigaben

Automatische Auslöser werden je Projekt und Fassung lokal aktiviert. Minimap muss das Projekt geöffnet haben. Verpasste Zeitpunkte behandelt die gewählte Nachholregel. Ein persönlicher Auslöser kann auf mehreren Rechnern unabhängig laufen. Für einmalige Zuständigkeit die Zuweisung verwenden. Eine rechnerübergreifende Reservierung ist noch offen.

Für neue interaktive Sessions kann Minimap die Startoptionen festlegen. Bei vorhandenen Sessions kann der aktuelle Anbieter die wirksamen Rechte nicht sicher nachweisen. Die Promptvorlage lässt sich manuell übergeben. In eine laufende Session im Terminal stellt Minimap heute nur bei Claude Code zu, weil es nur dort die Eingabe erkennt ([Rezept](howto/eingabe-eines-anbieters.md)): Im Inspektor sind Terminal-Sessions anderer Anbieter gesperrt, und zeigt ein Workflow trotzdem auf eine, scheitert der Schritt ohne Versand und nennt im Lauf den Grund. Chats sind davon nicht betroffen. Für die Zustellung an eine bestehende Session muss die Aufgabe selbst ausdrücklich Vollzugriff verlangen. Eine geerbte Einstellung genügt nicht. Vor jedem Versand in einer vorhandenen Session müssen Ziel, Ordner und tatsächliche Anweisung erneut bestätigt werden. Bei fehlender oder mehrdeutiger Zuordnung bleibt der Versand gesperrt. Die Integration verwalteter Agenten wartet auf Agent Inbox V2.

Ein tatsächlicher Einzeltest einer Dienstaufgabe kann eine Wirkung auslösen. Vorher Eingaben, Ziel und Freigabe prüfen. Ein Kostenlimit kann Arbeit mit unbekanntem Verbrauch blockieren. Geheimnisse ausschließlich über die lokale Eingabe hinterlegen. Vor dem Teilen auch Freitext, Dateinamen und Berichte durchsehen.

Die Vorlage **Autopilot** ist ein Ausgangspunkt für einen eigenen Prozess. Die Umstellung des automatischen Ticketwächters ist separat geplant. Für externen Versand müssen Ziel und Daten bestätigt werden. Ein Pull-Request-Entwurf setzt einen bereits veröffentlichten Quellzweig voraus.

[Austausch und Dokumentation](workflows-austausch.md) · [Entscheidungen](../.scratch/workflows/spec.md) · [Lieferplan](../.scratch/workflows/specs/umsetzung.md)
