# 65: Minimaps Datenordner bleibt für alle außer dem Besitzer zu

**What to build:** Eine Funktion im Kern entscheidet, ob ein Pfad in Minimaps Datenordner liegt. Jeder Dateibefehl und jedes Lesewerkzeug, das Minimap einem anderen Aufrufer als dem Besitzer gibt, geht durch sie, ebenso jeder Weg, auf dem Minimap einem Agenten ohne Werkzeugaufruf Dateien gibt; ein Regeltest lässt jeden scheitern, der es nicht tut.

**Type:** task

**Blocked by:** –

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 3 · Entscheidungen 84, 86, 267, 278, 283

**Anforderungen:** A3, A11

Der Datenordner ist der Ordner, den `appFiles.file()` nennt (`userData`). Darin liegen auch Schlüssel und Tokens im Klartext ([Liste](../../architecture/research/einordnung/d-profildateien.md#geheimnisse-im-klartext)). Er ist für Agenten erreichbar, wenn die Umgebung über ihm liegt (etwa der Benutzerordner), in ihm liegt oder einen Verweis hinein enthält.

**Die Regel**

- Sie gilt für jeden Pfad, den ein Aufrufer nennt oder der beim Lesen einer Umgebung herauskommt. Was Minimaps Dienste über ihre Ports selbst im Datenordner lesen oder speichern (Einstellungen, Sessions, Vorschläge), ist kein solcher Weg.
- Gesperrt ist der Datenordner selbst und alles darin, auch jede Sicherung (`.corrupt-…`, `session-backup-*`). Es zählt das aufgelöste Ziel. Bei Git zählt der Pfad im Repository, bezogen auf den Hauptordner, auch für einen früheren Stand und eine gelöschte Datei.
- Drei Ausnahmen, eine geschlossene Liste:
  - der Besitzer (Art `owner`: das Fenster samt vertrauten Erweiterungen, E86);
  - der Sandbox-Ordner (`SandboxPlace.root`, `src/main/sandbox/place.ts`) mit den Sandboxes und ihren Worktrees. Er liegt nur unter macOS und mit eigenem `--user-data-dir` im Datenordner; die Ausnahme hängt am Pfad, nicht an der Umgebung, damit sich die Systeme gleich verhalten;
  - nur für den Werkzeugsatz `extensions` der Ordner der einen Erweiterung, die er baut (`extensions/<id>`). Öffnet der Nutzer diesen Ordner selbst als Projekt, wird er dadurch nicht zur Ausnahme: Für Agenten bleibt er über alle übrigen Wege zu (E283); entwickelt wird in einem eigenen Ordner außerhalb. Den Ordner für den Werkzeugsatz setzt die App, kein Werkzeug nimmt einen Pfad ([Erweiterungs-API](../../../docs/erweiterungs-api.md), „Grenzen“).
- Ein gesperrter Pfad ist für den Aufrufer einer außerhalb seines Ordners. Darum gibt es keinen neuen Grund: `outside` im Datei-Port und an den Werkzeugen, an einer Operation der Grund, mit dem sie einen Pfad nach außen schon abweist (heute `outside-scope`).
- Legt Minimap einem Agenten von sich aus etwas in Worktree, Auftrag oder Systemprompt, ruft niemand ein Werkzeug. Dann zählt der Empfänger: Die Funktion antwortet wie für einen Agenten, auch wenn der Mensch den Start im Fenster auslöst oder ein Klick das Schreiben bestätigt, dessen Ziel ein Agent nennt. Die Frage steht in der Funktion, die kopiert oder liest, nicht bei ihren Aufrufern. Die Datei, die der Mensch im Fenster selbst für seine Nachricht auswählt, bleibt seine Handlung und geht wie vorher.
- Gefragt wird sonst nur, ob der Aufrufer `owner` ist. Diese Art bringt erst [43](43-das-fenster-ruft-operationen-durch-das-tor-art-owner.md); bis dahin ist jeder Aufrufer des Tors gesperrt, und das Fenster geht nicht durchs Tor. Wer von beiden später gebaut wird, lässt `owner` durch.

**Wege, die es heute gibt** (am Code gelesen, 25. Dezember 2026)

| Weg | Stelle |
| --- | --- |
| `read_file`, `list_dir`, `find_files`, `grep`, `view_image` | `folderTools` in `src/main/local-agent/folder-tools.ts`, im Prozess über `turn-tools.ts` |
| `edit_file`, `write_file`, `search` | `src/main/local-agent/write-tools.ts`, `read-tools.ts`; im Chat lokaler Modelle über `ownTools` |
| dieselben Ordnerwerkzeuge im MCP-Server `folder` (Codex) | `src/main/app/mcp-server-mode.ts`, `src/main/adapters/folder-tools/server-run.ts` |
| `open.file`, `open.ticket`, `open.view` mit Ticket, `view.highlight` | `fileIn` in `src/main/agent-api/show/handlers.ts` |
| `files.read` und `files.update` der API v1 aus dem Haupt-Teil einer Nutzer-Erweiterung | `readFile`, `updateFile` in `src/main/ipc/routes/extension-api.ts` |
| Werkzeugsatz `extensions`: schreibt, prüft und baut in `extensions/<id>` des Datenordners oder `.minimap/extensions/<id>` der Umgebung | `src/main/adapters/extension-tools/folder.ts`; dritte Ausnahme |
| Produktmodell für `ecs.*`, an festem Ort in der Umgebung | `src/main/agent-api/ecs/handlers.ts` (`ecsModel`) |
| Dateikopien für eine Interaktionsseite | `src/main/adapters/node-files/interaction-file-copies.ts` |
| Pfade in `view.show` und `view.capture`, dazu das Bild | `src/main/agent-api/view/`; kein Dateiweg, eigenes Kriterium |

**Wege ohne Werkzeugaufruf** (am Code gelesen, 25. Dezember 2026)

| Weg | Stelle | Einordnung |
| --- | --- | --- |
| Ignorierte Dateien nach `.worktreeinclude` in einen neuen Worktree | `copyIncluded` in `src/main/git/prepare-worktree.ts`; gerufen vom Autopilot (`prepared` in `src/main/autopilot/start-ticket.ts`), vom Start im Dialog (`src/main/sessions/new-session.ts`), vom Worktree eines Chats (auch vom Handy) und von „Erneut vorbereiten“ (`src/main/git/prepare-again.ts`) | durch die Regel |
| Ticket und `spec.md` in den Worktree | `copyTicket` in `src/main/git/new-worktree.ts`; `intoWorktree` in `src/main/autopilot/start-files.ts`; `src/main/pull-requests/package-tickets.ts` | durch die Regel |
| `AGENTS.md` im Systemprompt lokaler Modelle | `agentsFile` in `src/main/adapters/ollama/prompt.ts` | durch die Regel |
| Projekt-Skills im Auftrag | `src/main/adapters/claude-native/project-skills.ts`; weist Verweise schon ab, nicht aber eine Umgebung im Datenordner | durch die Regel |
| Agentenprofile, deren Rolle in den Auftrag der Inbox kommt, dazu Chats und Journal eines Agenten als Verlauf | `src/main/agent-profiles/read.ts`, `src/main/agent-inbox/`, `src/main/agents/journal.ts`; wie bei den Skills | durch die Regel |
| Workflow-Schritte: Prompts aus `.minimap/workflows/*.bpmn` | `src/main/workflows/files.ts`; wie bei den Skills | durch die Regel |
| Session-Vorlagen des Projekts (`.minimap/templates/`), Titel aus Ticket und `spec.md`, Einträge der Pull Requests im Prompt | `src/main/workflow/templates.ts`, `featureOf` in `start-files.ts`, `src/main/pull-requests/files.ts`; folgen einem Verweis innerhalb der Umgebung | durch die Regel |
| `DESIGN.md`, Personas, frühere Fassungen und Prototypen in Aufträgen des Studios | `src/main/studio/`, `src/main/studio-assistants/`, `src/main/interaction-frame/studio-exchange.ts` | durch die Regel |
| Auftrag, Quellen und Diff einer unabhängigen Review; Diff für einen Commit-Vorschlag | `src/main/sessions/independent-review.ts`, `src/main/workflow/assignment.ts`, `src/main/independent-review/review-material.ts`; für den Commit git/09 | durch die Regel |
| Übernahme einer Antwort in ein Projektdokument: Der Agent nennt das Ziel, der Mensch bestätigt den Diff | `textOf` und `adopt` in `src/main/interaction-frame/document-adoption.ts` | durch die Regel, `unauthorized` wie bei einem Ziel außerhalb |
| Persönliche Session-Vorlagen, eigene Texte der Prompts, Verlauf für „In neuem Chat fortsetzen“, Wissensquellen, Dateien für `--mcp-config` | Dienste des Kerns über ihre Ports | kein Weg im Sinn der Regel: Minimaps eigener Bestand, keine Datei der Umgebung |
| Befehle aus `.minimap/worktree.json` und Skripte der Vorschau | Prozesse des Benutzerkontos nach Zustimmung | nicht abgedeckt, siehe unten |

Die Server `studio`, `work-contexts` und die Inbox reichen Aufrufe an Dienste des Kerns weiter; welche ihrer Werkzeuge Dateien der Umgebung anfassen, ist nicht einzeln gelesen, der Regeltest ordnet jedes ein. Der MCP-Server `folder` ist ein eigener Prozess mit eigenem Profil (`serverStart` in `src/main/adapters/studio-tool/host.ts`): Fragt er selbst nach `userData`, bekommt er den falschen Ordner. Den richtigen muss ihm der Kern mitgeben, wie heute den Arbeitsordner (`MINIMAP_TURN_FOLDER`).

**Wer die Regel danach ruft:** dateien/93, 94, 96, 97, git/08, 09, 12, 15, 16, 18, sessions/73, 81, 82, 86, 88, agent-inbox/63, agent-harness/11, app-whiteboards/08, 09, whiteboards/12, 13, releases/14, 15, azure-devops/17, 18 und erweiterungen/57, dazu jede andere Operation mit Dateien, auch ohne eigenes Kriterium in ihrem Ticket, etwa design-studio/34: Ohne Zeile ist der Regeltest rot. 54 wartet auf dieses Ticket und mit ihm die Gruppen; sessions/73 und agent-harness/11, die nicht an 54 hängen, nennen es selbst als Blocker. Die Zeilen stehen im Regeltest, nicht im Katalog; geteilt ist darum nur das Rezept, mit 34, 38 und 54.

## Abnahmekriterien

- [ ] Eine Funktion im Kern beantwortet die Frage für einen Pfad und einen Aufrufer. Es zählt das aufgelöste Ziel, auch hinter einem Verweis; gibt es das Ziel noch nicht, sein tiefster vorhandener Ordner. Groß und Klein, Kurznamen und die Schreibung von Umlauten vergleicht sie wie das Dateisystem. Lässt sich nicht feststellen, wohin ein Pfad führt, gilt er als gesperrt. Dieselbe Funktion sagt ohne Aufrufer, ob ein Ziel zu den persönlichen Whiteboards gehört (`whiteboards/`, `whiteboards-personal.json`, `whiteboard-views.json`, samt Sicherungen); die Whiteboards brauchen das auch für den Besitzer.
  - Prüfung: critical · Unit-Test: der Datenordner selbst, eine Datei, eine Sicherung, ein noch fehlendes Ziel, ein Verweis und eine Kette von Verweisen, ein Nachbar mit gleichem Namensanfang, ein Pfad eines früheren Stands in Git; die Frage nach den persönlichen Whiteboards je Datei; Plattformtest unter Windows und macOS mit anderer Schreibweise · manual
- [ ] Die Funktion antwortet gleich, ob die Umgebung über dem Datenordner liegt, in ihm liegt oder daneben mit einem Verweis hinein. Offen bleiben nur die drei Ausnahmen; aus einer Sandbox führt ein Verweis in den übrigen Datenordner nicht hinaus. Ist `extensions/<id>` selbst die Umgebung, bleibt sie für jeden Aufrufer außer `owner` zu (E283); der Nutzer arbeitet im Fenster darin weiter.
  - Prüfung: critical · Test je Lage der Umgebung und je Art von Aufrufer; Test mit einer Sandbox und einem ihrer Worktrees im Datenordner: Lesen, Schreiben und Suchen gehen, ein Verweis zu `whiteboards/` nicht; Test: Der Werkzeugsatz `extensions` legt eine Erweiterung in `extensions/<id>` an und baut sie, `read_file` und ein Ordner daneben bleiben zu; Test mit `extensions/<id>` als Umgebung: Lesen, Schreiben, Listen und Suchen sind je Art von Aufrufer außer `owner` abgewiesen, `owner` darf · manual
- [ ] Lesen, Schreiben, Anlegen, Löschen, Verschieben und Kopieren eines gesperrten Pfads antworten mit dem Grund für einen Pfad außerhalb des Ordners, gleich ob es dort etwas gibt, und ändern nichts. Dasselbe gilt für eine Handlung an einem Ordner darüber, die den Datenordner mit träfe, etwa Löschen oder Kopieren.
  - Prüfung: critical · Test je Handlung; Test: vorhandene und fehlende Datei ergeben dieselbe Antwort; Vergleich der Dateien im Datenordner vorher und nachher, ohne das, was Minimaps Dienste selbst speichern · manual
- [ ] Listen, Suchen und Ströme nennen aus dem Datenordner keinen Namen, keinen Pfad, keinen Treffer und keine Zahl, auch nicht den Namen des Datenordners. Ein Verweis hinein erscheint wie ein Verweis nach außen. Liegt der Sandbox-Ordner darin, erscheinen die Dateien unter ihm mit ihrem Pfad.
  - Prüfung: critical · Test je Art der Antwort mit einem eindeutigen Namen und Inhalt im Datenordner, der nirgends vorkommt; Test: Die Angabe „abgebrochen nach …“ zählt gesperrte Treffer nicht mit · manual
- [ ] Alle Wege der Tabelle „Wege, die es heute gibt“ gehen durch die Funktion, bis auf `view.show` und `view.capture`, die ihre eigene Regel haben. Der Fenster-Teil einer vertrauten Erweiterung liest weiter wie der Besitzer, ihr Haupt-Teil nicht (E86).
  - Prüfung: critical · Test je Werkzeug und Operation, im Prozess und über den MCP-Server `folder` als echter Prozess; Test der API v1 je Teil einer Erweiterung · manual
- [ ] Jeder Weg der Tabelle „Wege ohne Werkzeugaufruf“ mit „durch die Regel“ geht durch die Funktion, gleich wer ihn auslöst: Fenster, Handy, Autopilot, Workflow oder Agent. `copyIncluded` lässt gesperrte Dateien weg, kopiert die übrigen und nennt keine gesperrte, auch nicht unter den gescheiterten. Fehlt dadurch ein Text, der sonst nur dazukommt (`AGENTS.md`, ein Skill), verhält sich der Start wie ohne die Datei; ist sie der Auftrag selbst (etwa ein Workflow-Schritt), startet nichts, mit dem Grund, den es für eine unlesbare Datei schon gibt. Für Ticket und `spec.md` gilt das nächste Kriterium. Die Übernahme in ein Dokument zeigt für ein gesperrtes Ziel keinen Diff und schreibt nichts.
  - Prüfung: critical · Test je Weg mit der gemeinsamen Probe: Umgebung über dem Datenordner, darin und mit Verweis, soweit der Weg dorthin reicht; je Aufrufer von `copyIncluded` ein Test, darunter ein Start des Autopiloten ohne Fenster; Test: Ein Worktree einer Sandbox im Datenordner bekommt seine Dateien · manual
- [ ] Ein gesperrtes Ticket kommt auf keinem Weg in einen Worktree. Was dann geschieht, bleibt je Weg wie heute bei einem Ticket, das sich nicht lesen oder kopieren lässt; einen neuen Grund gibt es nicht:
  - Autopilot: Es startet nichts. Trifft die Regel schon das Lesen des Tickets, ist der Grund `ticket-unreadable`, und es entsteht kein Worktree; trifft sie erst eine Kopie (`copyTicket`, `intoWorktree`), ist er `ticket-copy-failed`. Eine gesperrte `spec.md` zählt als nicht vorhanden.
  - Start im Dialog und jeder andere Aufrufer von `createWorktree` ohne Autopilot: Der Worktree entsteht, das Ticket fehlt darin, und der Start geht weiter (worktree-management/25). Der Dialog zeigt den vorhandenen Hinweis „Nicht kopiert: …“; er geht an den Menschen und nennt nur den Pfad, den dieser gewählt hat.
  - Tickets eines Pull Requests (`package-tickets.ts`): Kopiert wird nichts, der Grund ist `stale` wie bei einer unlesbaren Quelle.
  - Prüfung: critical · Test je Weg: Grund oder Hinweis, kein Inhalt aus dem Datenordner im Worktree und im Auftrag; Test am Dialog: Der Start läuft bis zur Session; bestehende Tests zu worktree-management/25 laufen unverändert · manual
- [ ] Ein Regeltest hält die Liste dieser Wege geschlossen: Er findet die Stellen am Code (Aufrufer der Kopien in einen Worktree und die Stellen, an denen Dateitext in einen Auftrag oder Systemprompt kommt) und verlangt je Stelle eine Zeile „durch die Regel“, „Auswahl des Menschen“ oder „eigener Bestand“. Eine neue Stelle ohne Zeile macht ihn rot. Wie er die Stellen erkennt und was er nicht erkennt, steht im Kopf des Tests.
  - Prüfung: critical · Gegenprobe: ein neuer Aufrufer einer Kopie und eine neue Stelle, die Dateitext in einen Auftrag setzt, je ohne Zeile · manual
- [ ] Der MCP-Server `folder` bekommt Datenordner und Sandbox-Ordner der laufenden App vom Kern. Fehlt eine der Angaben oder ist sie nicht lesbar, endet er vor der ersten Antwort, wie heute ohne Arbeitsordner.
  - Prüfung: critical · Test mit dem Server als eigenem Prozess mit eigenem Profil: gesperrt ist der Datenordner der App, nicht sein eigener; Test ohne die Angabe · manual
- [ ] Ein Regeltest führt jede Operation des Katalogs, jedes Werkzeug jedes MCP-Servers und der Schleife lokaler Modelle und jede Methode der API v1 mit genau einer Angabe: „keine Dateien“, „durch die Regel“ oder „eigene Regel“ (nur `view.show` und `view.capture`). Die Namen liest er aus Katalog, Werkzeuglisten und Vertrag, nicht aus einer zweiten Liste; fehlt eine Angabe, scheitert er. Hat ein Eintrag mehrere Arten oder Bereiche (`scope`), braucht jede ihre Zeile. Dateien berührt, wer sie liest, schreibt, auflistet, sucht, kopiert oder ihren Namen nennt.
  - Prüfung: critical · Der Regeltest mit je einer Gegenprobe: neuer Eintrag ohne Angabe, neue Art ohne Zeile, „eigene Regel“ an einem dritten Eintrag · manual
- [ ] Die Angabe allein genügt nicht, jede Zeile wird ausgeführt. „Keine Dateien“ läuft mit einer gültigen Eingabe bis zu seiner Antwort und scheitert, sobald er einen Port für Dateien, Suche oder Git ruft. „Durch die Regel“ läuft durch die gemeinsame Probe.
  - Prüfung: critical · Gegenprobe: falsche Angabe „keine Dateien“; eine Eingabe, die schon am Schema scheitert; ein Weg an der Funktion vorbei · manual
- [ ] Die Probe ist für alle dieselbe: Sie legt im Datenordner Dateien mit eindeutigem Namen und Inhalt ab und ruft den Eintrag mit jeder Art von Aufrufer außer `owner`, gegen eine Umgebung über dem Datenordner, eine darin und eine mit Verweis. Sie scheitert, wenn Name oder Inhalt in der Antwort steht oder sich eine dieser Dateien ändert, eine neue daneben oder eine Kopie anderswo entsteht. Dieselbe Eingabe muss an einer gleichen Datei neben dem Datenordner wirken, sonst scheitert die Probe auch: Eine Eingabe, die nichts trifft, belegt nichts. Eine neue Art von Aufrufer ohne Probe lässt der Typ nicht zu.
  - Prüfung: critical · Test der Probe selbst: je ein undichter Eintrag mit Inhalt, Name, Änderung und Kopie; ein Eintrag, dessen Eingabe nichts trifft · manual
- [ ] `view.show` und `view.capture` haben eine eigene Regel, weil sie zeigen, was der Mensch geöffnet hat, und keinen Pfad entgegennehmen: Zeigt eine Fläche des Fensters eine gesperrte Datei oder ihren Diff, nennen `subject`, `panes` und `text` keinen Namen und keinen Pfad, nur die Art der Fläche. `view.capture` gibt davon kein Bild: Es lehnt mit einem eigenen geschlossenen Grund ab, oder die Fläche fehlt im Bild und steht in `partial`. Das gilt für jede Fläche, die Namen, Vorschau oder Inhalt daraus zeigt (Explorer, Suche, Vorschau, Diff, geteilte Ansicht), und auch, wenn sie erst während der Aufnahme erscheint. Ohne eine solche Fläche antworten beide wie vorher.
  - Prüfung: critical · Test je Operation mit Datei, Diff und geteilter Ansicht, mit `view`, `see` und `control`; Test: Wechsel zwischen Anfrage und Aufnahme ergibt kein Bild davon; Sichtprüfung des Bildes in der laufenden App · manual
- [ ] Der Besitzer und Minimaps eigene Dienste arbeiten wie vorher, außer auf den Wegen ohne Werkzeugaufruf, wo der Empfänger zählt: Explorer, Vorschau und Suche des Fensters zeigen den Datenordner weiter, und der Kern schreibt seine Daten über seine Ports.
  - Prüfung: standard · Bestehende Tests laufen unverändert; Test: Die Funktion lässt den Besitzer durch, mit dem Benutzerordner als Umgebung und mit dem Datenordner selbst; Test: Eine Datei, die der Mensch im Fenster für seine Nachricht auswählt, geht wie vorher mit · manual
- [ ] `docs/architecture.md` nennt die Regel im Abschnitt „Richtung → Werkzeug“; `docs/howto/neue-operation-der-agenten-api.md` sagt, was eine Operation mit Dateien tun muss.
  - Prüfung: standard · Dokumente im Diff; Regeltest der Dokumente · manual

## Nicht abgedeckt

- Was ein vom Nutzer zugelassener Befehl aus `.minimap/worktree.json` oder ein Skript der Vorschau liest: Er läuft als eigener Prozess im Benutzerkonto.
- Ein Agent mit eigenem Terminal oder eigenen Lesewerkzeugen liest, was das Benutzerkonto lesen darf. Das kann Minimap nicht verhindern (E278). Hat er es gelesen, steht es im Verlauf seiner Session, und wer den Verlauf lesen darf, sieht es dort.
- Gesperrt ist der Datenordner der laufenden App. Der einer zweiten Minimap mit anderem Profil (etwa der Entwicklungs-App) ist für sie ein gewöhnlicher Ordner.
- Was jemand außerhalb von Minimap aus dem Datenordner herauskopiert oder in Git eingecheckt und in einem Worktree ausgecheckt hat, ist am neuen Ort eine gewöhnliche Datei. Dasselbe gilt für einen harten Link.

## Comments

- 2026-12-25: Angelegt nach E278 und dem Rat des Reviews (PLAN79-7 bis 12): eine Sperre an einer Stelle mit Regeltest statt eines Schutzes je Ticket. Schritt 3, ohne Blocker, damit es vor 54 und den Gruppen fertig ist.
- 2026-12-25 (Auslegung, keine neue Entscheidung): „Projekte, die absichtlich darin liegen, wie Sandboxes“ sind hier der Sandbox-Ordner und `extensions/<id>` für den Werkzeugsatz `extensions`, der dort heute schon arbeitet. Öffnet der Nutzer `extensions/<id>` selbst als Umgebung, arbeitet er darin weiter; Agenten kommen über die übrigen Werkzeuge von Minimap nicht hinein. Der Nutzer hat das am selben Tag bestätigt (E283).
- 2026-12-25 (Auslegung): Eine Datei für eine Interaktionsseite gibt der Nutzer einzeln frei. Die Seite gehört aber dem Agenten; eine Datei im Datenordner lässt sich darum nicht freigeben.
- 2026-12-25 (Gegenüberstellung): Was die Kriterien je Ticket vorher verlangten und was jetzt gilt.

| Ticket | Vorher | Nachher |
| --- | --- | --- |
| alle | geschützt: `whiteboards/`, `whiteboards-personal.json`, `whiteboard-views.json` samt Sicherungen (E267) | geschützt: der ganze Datenordner (E278); die Whiteboards liegen darin |
| dateien/93 | Grund wie außerhalb, auch hinter einem Verweis; vier Einträge ohne Namen und Pfad | derselbe Grund, dieselben vier Einträge, Probe je Operation |
| dateien/94 | nichts geschrieben; Löschen eines Ordners darüber abgewiesen; Fassungen geben nichts daraus | bleibt, Probe je Operation; dazu Kopieren und Verschieben |
| dateien/96 | baut die Funktion; drei Dienste ohne Namen, Pfad, Treffer | ruft die Regel an den drei Diensten; Entwürfe `<datei>.<pid>.<n>.tmp` sind mit erfasst (PLAN79-12) |
| dateien/97 | Ergebnis, Momentaufnahme und Änderung; Verweis, der im Strom entsteht | bleibt, Probe je Operation und Strom |
| git/08, 09, 12 | keine Namen, kein Patch, früherer Stand; Grund statt Wirkung; nichts ans Modell | bleibt, Probe je Art |
| git/15, 16 | kein Kriterium (PLAN79-9) | keine Art überschreibt oder löscht dort etwas |
| sessions/73 | kein Kriterium | der neue Worktree bekommt über `.worktreeinclude` nichts daraus |
| git/18 | kein Kriterium (PLAN79-9) | Vorbereiten kopiert nichts daraus; Aufräumen löscht nichts daraus |
| sessions/81 | kein Name in `native.folderFiles` | bleibt |
| sessions/82, 86, 88 | kein Kriterium (PLAN79-8) | Lesen, Übergeben und Vormerken abgewiesen |
| agent-inbox/63 | Kopie abgewiesen mit `outside` | bleibt |
| agent-harness/11 | Verweis abgewiesen, nichts zugestellt | bleibt |
| app-whiteboards/08, 09 | bei einer Umgebung über dem Profil alles darin gesperrt, bei einer darin nur die persönlichen Whiteboards; Sandbox offen | eine Regel für beide Lagen, Sandbox offen; auch der Besitzer erreicht hier wie vorher kein persönliches Whiteboard (PLAN79-11) |
| whiteboards/12, 13 | jeder Weg zu einem Pfad mit `scope: project`; `view.capture` ohne persönlichen Bereich | Pfade über die Regel, Sandbox offen, für den Besitzer wie vorher kein persönliches Whiteboard; `view.capture` bleibt, `view.show` kommt dazu (PLAN79-10) |
| erweiterungen/57 | eigene Antwort des Hosts „liegt im Profil“, Sandbox gesperrt | der Host reicht die Antwort der Regel durch, Sandbox offen (PLAN79-7) |
- 2026-12-25 (Einordnung von #284): releases/14 und 15 rufen die Regel auch: Ihr Ordner `<Basisordner>/releases/plan/` kann über den Basisordner oder einen Verweis im Datenordner liegen. Die Kriterien bleiben.
- 2026-12-25 (Einordnung von #336): azure-devops/17 und 18 rufen die Regel auch: `.minimap/azure-devops/` kann ein Verweis in den Datenordner sein. Die private Datei, über die `az` Text bekommt, liegt unter `azure-devops/` im Datenordner und ist damit zu. Die Kriterien bleiben.
- 2026-12-25 (EIN284-1): Die Wege ohne Werkzeugaufruf fehlten. Der Autopilot ruft die Vorbereitung eines Worktrees direkt; git/18, sessions/73 und der Regeltest der Operationen und Werkzeuge sahen das nicht. Neu sind die Regel zum Empfänger, die zweite Tabelle und zwei Kriterien. Die Frage gehört in `copyIncluded`, damit sie für jeden Aufrufer gilt. Das ist strenger als vorher: Auch ein Worktree, den der Mensch im Fenster anlegt, bekommt nichts aus dem Datenordner. Gesucht wurde nach allen Lesern und Kopien der Umgebungsdateien unter `src/main/`; bei Studio und Inbox sind die einzelnen Stellen nicht alle bis in den Auftrag verfolgt, das tut der Regeltest.
- 2026-12-25 (Nachprüfung EIN284-1): „Startet nichts“ passte nicht auf den Start im Dialog: Er geht bei einem nicht kopierten Ticket absichtlich weiter und zeigt nur einen Hinweis (`reportTicket` in `src/main/sessions/new-session.ts`, worktree-management/25). Das Verhalten je Weg steht jetzt in einem eigenen Kriterium. Gelockert ist damit nichts an der Sperre: Kopiert wird nirgends. Das Kriterium zu den Werkzeugen nennt seine Tabelle jetzt beim Namen, weil „oben“ seit der zweiten Tabelle auf die falsche zeigte.
- 2026-12-25 (Entscheidung des Nutzers, `erweiterung-als-projekt`): E283: Der Ordner einer installierten Erweiterung bleibt für Agenten gesperrt, auch als geöffnetes Projekt, weil sonst ein Agent Code ändern könnte, der danach mit den Rechten des Nutzers läuft. Das Kriterium zu den Lagen der Umgebung nennt den Fall jetzt mit eigenem Test; verlangt war er schon („in ihm liegt“). Die Ausnahme für den Werkzeugsatz `extensions` bleibt (Auslegung): Die Frage galt dem geöffneten Projekt, und nach einer Änderung am Code fragt Minimap neu nach dem Vertrauen (erweiterungen/97).
