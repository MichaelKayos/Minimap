# Worktrees in der Seitenleiste: wie Werkzeuge sie zeigen (Stand 2026-12-10)

Recherche für Ticket [09](../issues/09-reiter-worktrees.md) (Reiter „Worktrees“). Ergänzt [best-practices-2026-12-09.md](best-practices-2026-12-09.md): Dort geht es um Ort, Vorbereitung und Lebenszyklus, hier nur um die **Liste in der Seitenleiste**. Werkzeuge und Mechanik, die dort schon stehen (Abschnitt 2), werden hier nicht wiederholt.

**Lesart wie dort:**
- **Befund:** mit Quelle belegt.
- **Einschätzung:** unsere eigene Folgerung.
- **Nicht belegt:** Die geprüfte Quelle sagt nichts dazu.
- **Nur Suchtreffer:** Die Aussage stammt aus einer Zusammenfassung der Suche. Die Primärquelle wurde nicht gelesen oder bestätigt sie nicht.
- **Dünn:** Die Quellenlage ist insgesamt schwach.

Fast alle Quellen sind Text-Doku und Changelogs. Screenshots ließen sich nicht auswerten. Wo eine Doku eine Zeile nur andeutet, steht hier „nicht belegt“ statt einer Vermutung.

**Vergleichsbasis:** der Clickdummy [`prototype/worktrees/clickdummy.html`](../prototype/worktrees/clickdummy.html), Funktion `sidebarWorktrees()`, Stand heute. Je Worktree zeigt er:
- einen Kopf mit Zeichen, Name (Mono) und einem immer sichtbaren ⋯;
- eine Zeile „Zustand · Besitzer“;
- eine Zeile mit dem Branch; die Basis steht nur im `title`;
- bis zu drei Sessions als Zeilen mit Punkt; das Statuswort steht nur im `title`;
- danach „+n“;
- den Knopf „Aufräumen“, wenn das Aufräumen erlaubt ist.

Darüber steht „Alle Worktrees n“. Ohne Git steht „Kein Git“. Das Menü ⋯ enthält „Im Explorer öffnen“, „Im Terminal öffnen“, „Zusammenführen …“ und „Aufräumen“. Ist ein Eintrag nicht möglich, ist er abgeschaltet.

---

## 1. Agenten-Werkzeuge

### 1.1 Conductor (macOS)

Zur Liste selbst gibt es keine Doku-Seite. Alles Folgende stammt aus dem Changelog.

- **Aufbau eines Eintrags:**
  - Die Seitenleiste zeigt **immer den Branchnamen** statt manchmal den PR-Titel: „Sidebar now always shows the branch name instead of sometimes showing the PR title“ (0.50.0). [Changelog S. 7](https://www.conductor.build/changelog/page/7)
  - Auch die Doku sagt, den Workspace erkenne man am besten am Branch. [workspaces-and-branches](https://www.conductor.build/docs/concepts/workspaces-and-branches)
  - Zuvor gab es eine Phase mit PR-Titeln als Beschriftung (0.35.0). [Changelog S. 10](https://www.conductor.build/changelog/page/10)
  - **Diff-Zeilenzahlen:** Die Leiste zeigt sie offenbar standardmäßig (indirekt erschlossen aus den beiden Einträgen). 0.45.0 ergänzt die Einstellung „always show colored line diffs in the sidebar“ ([S. 8](https://www.conductor.build/changelog/page/8)). 0.70.0 bringt experimentell „the time of the last message … instead of diff line counts“ ([S. 5](https://www.conductor.build/changelog/page/5)). Das genaue Format „+/−“ ist nicht belegt.
  - Lange Namen werden gekürzt, der volle Wert erscheint beim Darüberfahren: „long names truncate cleanly with the full value on hover“ (0.50.0, [S. 7](https://www.conductor.build/changelog/page/7)).
  - Ein Stift-Zeichen steht bei einem ungesendeten Entwurf (0.73.0, [S. 5](https://www.conductor.build/changelog/page/5)).
- **Status:**
  - GitHub-Status „at a glance“: „merged, failing CI, conflicts, etc.“ (0.44.0). [0.44.0](https://www.conductor.build/changelog/0.44.0-new-sidebar-rebuilt-composer-codex-checkpoints)
  - Eigene Zeichen für Plan-Freigabe und Nutzereingabe, dazu eine Laufanzeige. Workspaces mit gemergtem PR erscheinen **lila** (0.39.0). [S. 8](https://www.conductor.build/changelog/page/8)
  - Offene PRs bekommen ein eigenes Workspace-Zeichen (0.69.0, [S. 5](https://www.conductor.build/changelog/page/5)).
  - 0.85.0 und 0.87.0 testen eine „matrix-style workspace status“-Anzeige mit eigenen Zuständen für „routine runs, attention, errors“. [S. 3](https://www.conductor.build/changelog/page/3)
  - Ein Statuswort neben dem Zeichen ist nicht belegt.
- **Gruppieren und Sortieren:**
  - Gruppen nach Repo mit „Show more“ (0.35.2, 0.36.3). [S. 10](https://www.conductor.build/changelog/page/10)
  - Statusgruppen „backlog, in progress, in review, and done“ (0.35.0). [0.35.0](https://www.conductor.build/changelog/0.35.0-workspace-status)
  - Eingeklappte Statusgruppen zeigen ihre Anzahl (0.39.0, [S. 8](https://www.conductor.build/changelog/page/8)).
  - Sortieren nach „created or updated time“ (0.54.0, [S. 7](https://www.conductor.build/changelog/page/7)).
  - **0.75.0 entfernt den Gruppiermodus wieder:** „Removed the experimental Sidebar chats setting and sidebar grouping mode“. [S. 5](https://www.conductor.build/changelog/page/5)
  - Seitdem gibt es selbst angelegte **Abschnitte** (rechte Maustaste auf den Abschnittskopf, 0.85.0; Emoji und „Move to section“, 0.86.0). [S. 3](https://www.conductor.build/changelog/page/3)
  - Ein Fehler, bei dem die Reihenfolge „jumping unpredictably“ sprang, wurde in 0.45.0 behoben ([S. 8](https://www.conductor.build/changelog/page/8)). Seit 0.73.0 werden Bewegungen animiert ([S. 5](https://www.conductor.build/changelog/page/5)).
- **Aktionen:**
  - Kontextmenü: Umbenennen (0.54.0), PR-Badge kopieren (0.39.0).
  - Beim Darüberfahren erscheint eine Karte mit Metadaten und „next actions“ (0.44.0).
  - Ein Archiv-Knopf sitzt in der Zeile. Belegt ist das nur indirekt über den Fix „shortcut number overlapping the archive button when pressing Command“ (0.39.0, [S. 8](https://www.conductor.build/changelog/page/8)).
  - Mit gedrückter ⌘-Taste erscheinen Nummern für die Schnellwahl (ebenfalls nur indirekt aus diesem Fix erschlossen).
- **Anlegen:**
  - Knopf „New workspace“ mit „…“ daneben, ⌘⇧N. [workflow](https://www.conductor.build/docs/workflow)
  - Der Plus-Knopf in der Leiste wurde in 0.86.1 wiederhergestellt ([S. 3](https://www.conductor.build/changelog/page/3)).
  - Anlegen geht ohne Darüberfahren über ein Repo (0.50.0).
- **Aufräumen:**
  - **Archivieren** statt Löschen. Der Bereich „History“ in der Seitenleiste stellt Workspaces samt Chat wieder her. [workflow](https://www.conductor.build/docs/workflow)
  - Beim Archivieren werden ungespeicherte Änderungen als Commit gesichert (0.49.0).
  - Wird der PR gemergt, archiviert Conductor automatisch und bietet danach „Unarchive“ an.
  - Scheitert das Archivieren, bietet eine Meldung „Delete anyway“ (0.50.0, [S. 7](https://www.conductor.build/changelog/page/7)).
  - Eine Rückfrage vor dem Archivieren ist nicht belegt.
- **Viele Einträge und Tastatur:**
  - Zeile „Search“, die die Befehlspalette öffnet (0.74.0).
  - Filter „Only archived“ (0.86.0).
  - `[`/`]` blenden die Seitenleisten ein und aus (0.28.0). [0.28.0](https://www.conductor.build/changelog/0.28.0-workspaces-page-claude-s-context-interactive-planning-keyboard-nav-and-more)
  - Pfeiltasten innerhalb der Liste sind nicht belegt.

### 1.2 Codex App (OpenAI, Doku jetzt unter learn.chatgpt.com)

- **Aufbau eines Eintrags:** Die Zeilen sind Threads oder Chats, keine Worktrees. Was eine Zeile zeigt, ist nicht belegt. [projects](https://learn.chatgpt.com/docs/projects.md)
- **Status:** **Nur Suchtreffer** (Drittquellen):
  - ein Abzeichen auf dem Chat, wenn eine Freigabe aussteht;
  - ein Spinner für laufende Arbeit;
  - ein blauer Punkt für Ungelesenes.
  - Nutzer wünschen sich einen dauerhaften Zustand „Waiting for approval“ in der Liste. [Forum](https://community.openai.com/t/mark-thread-completed-in-codex-app/1384026)
- **Gruppieren:**
  - Bereiche „Pinned“, „Projects“ und „Recents“. [features](https://learn.chatgpt.com/docs/features)
  - Laut Troubleshooting lässt sich die Liste über ein Filterzeichen neben „Threads“ auf „Chronological“ umstellen. [Troubleshooting](https://developers.openai.com/codex/app/troubleshooting) (**nur Suchtreffer**, Seite nicht gelesen)
  - Ein Fehlerbericht sagt, Worktree-Threads erschienen nicht unter ihrem Projekt, sondern nur chronologisch (**nur Suchtreffer**). [Forum](https://community.openai.com/t/codex-app-does-not-display-worktree-threads/1373261)
- **Aktionen:** Im Menü (…) des Chats steht „Lock chat“, im Menü des Projekts „Archive chats“. [projects](https://learn.chatgpt.com/docs/projects.md)
- **Anlegen:** „Worktree“ wählt man unter dem Eingabefeld eines neuen Chats, also nicht in der Liste. [git-worktrees](https://learn.chatgpt.com/docs/environments/git-worktrees)
- **Aufräumen:**
  - Codex verwaltet seine Worktrees selbst und löscht sie, wenn man den Chat archiviert oder die Grenze von 15 erreicht ist.
  - Vorher legt es einen **Snapshot** an. Wer den Chat wieder öffnet, kann den Worktree wiederherstellen.
  - Angeheftete oder laufende Chats sind geschützt. [git-worktrees](https://learn.chatgpt.com/docs/environments/git-worktrees)
  - Archivierte Chats holt man unter „Settings > Archived chats“ zurück. Nutzer beklagen, dass man aus Versehen archiviert und das Archiv schwer findet (**nur Suchtreffer**, GitHub-Issues).
- **Viele Einträge:** „Search chats“ in der Seitenleiste. [projects](https://learn.chatgpt.com/docs/projects.md)

### 1.3 Grok Build Agents Window (früher Cursor)

cursor.com/docs/configuration/worktrees leitet per 308 auf [docs.grok.com](https://docs.grok.com/build/agents-window/configuration/worktrees) weiter.

- **Aufbau eines Eintrags:** nicht belegt.
- **Gruppieren:**
  - Ein Mitarbeiter im Forum nennt im Menü „Group by“ die Einträge „Updated“ (eine globale Liste nach Aktualität) und „Status“ (aktive Arbeit und solche, die Aufmerksamkeit braucht, stehen oben).
  - „Show“-Filter blenden erledigte oder archivierte Sessions aus.
  - Er räumt ein, das Menüzeichen sei verwirrend.
  - Anlass war die Klage, die Gruppierung nach Repo vergrabe aktive Arbeit unter alten Sessions. [Forum](https://forum.cursor.com/t/agents-window-sidebar-unusable-for-multi-repo-orchestration-no-recent-list-no-multi-chat-view-repo-groups-bury-active-work/166317)
  - Die Einträge „Workspace“ und „Repository“, ein Abschnitt „Needs Attention“ und ein einklappbarer Archivbereich unten: **nur Suchtreffer**.
- **Aktionen:** Laut Forum nur Einzelaktionen (Archive, Pin, Rename), keine Mehrfachauswahl (**nur Suchtreffer**).
- **Aufräumen:**
  - Automatisch, maschinenweit höchstens 25 Worktrees (`cursor.worktreeMaxCount`).
  - Ausgenommen sind Worktrees, die jünger als 10 Minuten sind, in einem anderen Fenster offen sind oder an einem laufenden Agenten hängen.
  - „Cleanup does not read git status.“ [worktrees](https://docs.grok.com/build/agents-window/configuration/worktrees)
  - Das ist das **Gegenbeispiel** zu Minimap.

### 1.4 Claude Desktop, Reiter „Code“

- **Aufbau eines Eintrags:**
  - Der Titel der Session ist belegt.
  - Ein Zeichen für Worktrees in der Leiste ist **nicht belegt**. Den Worktree schaltet man vor dem Start unter dem Eingabefeld ein.
  - Diff-Zahlen („+12 -1“), PR und CI stehen **nicht in der Liste**, sondern in der Karte „Changes“ des Detailbereichs. [desktop](https://code.claude.com/docs/en/desktop.md)
- **Gruppieren und Sortieren:**
  - Das Zeichen „Group and sort“ erscheint, wenn man über eine Überschrift fährt. Standard: nach Ordner gruppiert, neueste zuerst.
  - Im früheren Layout gab es ein immer sichtbares Zeichen „Filter“ mit „Group by“ und „Sort by“.
  - Archivierte Sessions findet man unter „View all“ › „Archived“. [desktop](https://code.claude.com/docs/en/desktop.md)
  - Laut Blog filtert man nach Status, Projekt oder Umgebung. [Blog](https://claude.com/blog/claude-code-desktop-redesign)
  - „Group by → State“ mit den Fächern „Needs input / Working / Completed“: **nur Suchtreffer** (Fehlerbericht auf claudeissues.com, beim Abruf nicht erreichbar).
- **Aktionen:**
  - Beim Darüberfahren erscheint ein Menü mit „Archive“, „Open in“ und „Continue in cloud“.
  - Die rechte Maustaste öffnet „Open in“ › „Split view“ / „New window“.
  - Alt+Klick öffnet die geteilte Ansicht, ⌘/Strg+Klick ein neues Fenster. [desktop](https://code.claude.com/docs/en/desktop.md)
- **Aufräumen:**
  - Archivieren. Gibt es ungespeicherte Änderungen, fragt die App mit „Archive anyway“ nach.
  - Ein Worktree mit Änderungen bleibt etwa 30 Tage liegen, „Unarchive“ holt ihn zurück.
  - Optional „Auto-archive after PR merge or close“. Laufende Sessions archivieren sich nie selbst. [desktop](https://code.claude.com/docs/en/desktop.md)
- **Tastatur:**
  - Strg+Tab und Strg+Umschalt+Tab wechseln die Session.
  - ⌘⇧] und ⌘⇧[ springen zur nächsten oder vorigen.
  - ⌘N legt eine neue an.

### 1.5 Claude Code CLI, `claude agents` (zum Vergleich, die genaueste Doku)

Quelle für den ganzen Abschnitt: [agent-view](https://code.claude.com/docs/en/agent-view).

- **Aufbau einer Zeile:**
  1. Zustandszeichen mit Farbe und Animation.
  2. Name.
  3. Eine Zeile Zusammenfassung der Tätigkeit.
  4. Alter.
  5. Rechts das PR-Label `#1234`, bei mehreren `3 PRs`.
  - Gruppiert man nach Ordner, beginnt die Zusammenfassung mit dem **Zustand als farbigem Wort**, etwa `Needs input · …`.
- **Status:**
  - Farben: gelb = Needs input, grün = Completed, rot = Failed, grau = Stopped; die Arbeit ist animiert.
  - Dazu Wörter in den Gruppenköpfen.
  - Der Tab-Titel zeigt `2 awaiting input`.
  - Die Farbe des PR-Labels steht für dessen Status, bei mehreren PRs für den, der am meisten Aufmerksamkeit braucht.
- **Gruppieren:**
  - Standard nach Zustand: `Pinned`, `Ready for review`, `Needs input`, `Working`, `Completed`.
  - Strg+S schaltet auf Ordner um.
  - Erledigte Sessions, die nicht mehr passen, fallen in eine Zeile **`… N more`**.
- **Worktree:** Es gibt kein eigenes Feld dafür.
- **Tastatur:**

  | Tasten | Wirkung |
  |---|---|
  | ↑/↓, PgUp/PgDn, Home/End | Zeilen wählen, blättern, springen |
  | Alt+↑/↓ | zum vorigen oder nächsten Gruppenkopf |
  | Enter/→ | anhängen; auf einem Gruppenkopf: einklappen |
  | Space | Vorschau |
  | Strg+F | nach Name filtern |
  | Strg+X | anhalten, ein zweites Mal binnen 2 s: löschen |
  | ? | Kurzbefehle anzeigen |

  Strg+X auf einem Gruppenkopf löscht nach einer Rückfrage die ganze Gruppe.

### 1.6 VS Code (Source Control und Agents-Fenster)

- **Source Control, Ansicht „Repositories“:**
  - Seit 1.103 erkennt VS Code Worktrees automatisch (`git.detectWorktrees`) und unterscheidet Repositories, Submodule und Worktrees optisch, samt Eltern-Kind-Bezug.
  - Anlegen, Löschen und Öffnen gehen über die Befehlspalette und die Ansicht. [1.103](https://code.visualstudio.com/updates/v1_103)
  - Seit 1.108 gibt es einen experimentellen Knoten „Worktrees“. Eine **Inline-Aktion** öffnet den Worktree in einem neuen Fenster, das **Kontextmenü** öffnet ihn im aktuellen Fenster oder löscht ihn. [1.108](https://code.visualstudio.com/updates/v1_108)
- **Agents-Fenster, Liste der Sessions:**
  - Sie zeigt „session status, harness, and file changes“. Verschachtelte Chats stehen unter ihrem Elternteil.
  - Im Agents-Fenster ist die Liste standardmäßig nach Workspace gruppiert, im Chat-Bereich nach Zeit.
  - Ein Zustandsfilter schaltet zwischen aktiv und erledigt um.
  - Beim Darüberfahren erscheinen „Archive“ bzw. „Mark as Done“, im Kontextmenü „Restore“ und das endgültige Löschen. [manage-sessions](https://code.visualstudio.com/docs/agents/run/sessions/manage-sessions)
  - Seit 1.108 lassen sich ganze Gruppenabschnitte auf einmal archivieren, auch per Tastatur. [1.108](https://code.visualstudio.com/updates/v1_108)
- **Aufräumen:** Der Befehl „Chat: Open Worktree Cleanup“ führt so durch:
  1. Inaktivitätsfilter wählen.
  2. Auswahl prüfen.
  3. Mit „Clean Up“ bestätigen.

  Er committet Änderungen in den Branch, behält Branch und Verlauf und schützt Worktrees, die andere Sessions nutzen. **Ignorierte Dateien gehen verloren.** [worktrees](https://code.visualstudio.com/docs/agents/run/worktrees)

### 1.7 Zed (Threads Sidebar)

Quelle für den ganzen Abschnitt: [parallel-agents](https://zed.dev/docs/ai/parallel-agents).

- **Aufbau einer Zeile:** Titel, ein Statuszeichen und der Agent. Welche Zeichen oder Wörter das sind, ist nicht belegt. Diff-Zahlen und ein Worktree-Label sind nicht belegt.
- **Gruppieren:** nach Projekt, mit je einem Kopf. Threads in verknüpften Worktrees stehen **unter dem Projekt ihres Haupt-Worktrees**.
- **Aktionen:**
  - Archivieren über ein Zeichen beim Darüberfahren oder mit Umschalt+Rücktaste.
  - „Running threads cannot be moved to history until they finish.“
  - Endgültig löschen per Papierkorb in der „Thread History“: „Deleted threads cannot be recovered.“
- **Anlegen:** `+` beim Darüberfahren über den Projektkopf. Worktree- und Branch-Auswahl stehen in der Titelleiste.
- **Aufräumen:** Kommt der letzte Thread eines Worktrees in die History, sichert Zed den Git-Stand und entfernt den Worktree. Wird der Thread wiederhergestellt, entsteht auch der Worktree neu.
- **Tastatur:**
  - cmd/ctrl-alt-j blendet die Leiste ein und aus, cmd/ctrl-alt-; fokussiert sie.
  - cmd/ctrl-f sucht in der Leiste.
  - Strg+Tab wechselt den Thread.

### 1.8 Paradev (früher Superset)

docs.superset.sh leitet per 308 auf docs.paradev.com weiter.

- **Aufbau eines Eintrags:**
  - Name. Bei lokalen Workspaces auf einem Branch kommt **„↑N“/„↓N“ für voraus und zurück** dazu.
  - Bei PR-Workspaces steht der PR-Zustand da. Beim Darüberfahren zeigt eine Karte Review, CI und Links. [workspaces](https://docs.paradev.com/workspaces)
  - Laufende Agenten und offene Ports stehen in der Zeile. **„Agent chips“ erscheinen erst, wenn mehrere Agenten laufen.** [agent-status](https://docs.paradev.com/agent-status)
- **Status:**
  - Braucht ein Agent Aufmerksamkeit, wird der Workspace markiert.
  - „Clear Status“ setzt eine hängengebliebene Anzeige zurück.
  - Farben und Wörter nennt die Doku nicht. Ein „orange dot“ ist **nur Suchtreffer** (alte Mintlify-Spiegel). [agent-status](https://docs.paradev.com/agent-status)
- **Gruppieren:**
  - „Pinned“ oben, dann „Projects“ mit Workspaces je Projekt, dazu ein Bereich „Sessions“.
  - Mehrfachauswahl, um Einträge in eine Gruppe zu verschieben („Move to group“). [workspaces](https://docs.paradev.com/workspaces)
- **Aufräumen:**
  - **Löschen in Mengen** zeigt vorher jeden Workspace und markiert ungespeicherte oder nicht gepushte Änderungen.
  - Gelöschte Workspaces bleiben als Karte in der Spalte „Deleted“.
  - Worktrees eines gelöschten Projekts bleiben 30 Tage liegen; solche mit Änderungen bleiben ganz. [workspaces](https://docs.paradev.com/workspaces)
- **Tastatur:** ⌘N legt an, ⌘-Klick und Umschalt-Klick wählen mehrere, ⌘A wählt die ganze Spalte.

### 1.9 Vibe Kanban

- **Aufbau eines Eintrags:**
  - Name und Branch, beide durchsuchbar.
  - In der flachen Liste stehen Zeitstempel und Zahl der Änderungen.
  - Ein Abzeichen zeigt den PR-Status, ein blaues Zeichen einen laufenden Dev-Server. [interface](https://vibekanban.com/docs/workspaces/interface.md)
- **Status:** die Wörter „Running“, „Idle“ und „Needs Attention“ (mit erhobener Hand). Dazu „Pinned“.
- **Gruppieren:** Man schaltet zwischen flacher Liste und **Akkordeon nach Status** um, mit den Gruppen „Needs Attention“, „Idle“ und „Running“. [interface](https://vibekanban.com/docs/workspaces/interface.md)
- **Aktionen:**
  - Beim Darüberfahren erscheint „…“ („More actions“). Dieselben Aktionen gibt es in der Befehlsleiste (Strg/⌘+K).
  - Menüeinträge: „Pin Workspace“, „Archive“, „Rename Workspace“, „Duplicate Workspace“, „Delete Workspace“. [managing-workspaces](https://vibekanban.com/docs/workspaces/managing-workspaces.md)
- **Anlegen:** „+“ oben in der Seitenleiste.
- **Aufräumen:**
  - Archivieren behält alles. „View Archive“ steht **unten** in der Leiste.
  - Löschen ist endgültig, löscht Worktree und Daten und behält Branch und Commits.
  - Eine eigene Rückfrage beim Löschen ist nicht belegt. [managing-workspaces](https://vibekanban.com/docs/workspaces/managing-workspaces.md)
- **Viele Einträge:** Suche nach Name oder Branch.

### 1.10 Nimbalyst

- Die Seitenleiste der Sessions bietet Suche, auch „Search contents“ in den Transkripten.
- Status: „Awaiting input“, „Running“, „Unread“.
- Das Navigationszeichen trägt ein Abzeichen und öffnet eine Liste dessen, was Aufmerksamkeit braucht.
- Gruppieren: „Workstreams“ entstehen, wenn man Sessions aufeinander zieht. Strg/⌘+Umschalt+K öffnet ein Kanban nach Phasen.
- „Mark all read“ löscht den Ungelesen-Zustand in Mengen. [agent-window](https://nimbalyst.com/docs/session-management/agent-window-and-session-management.md)
- **Worktrees:**
  - Angelegt über das Menü neben „New session“ („New Worktree“, Strg/⌘+Alt+W).
  - Zusammengeführt im rechten Bereich („Merge to master“), nicht in der Liste.
  - Wie Worktrees in der Liste erscheinen, ist nicht belegt. [worktrees](https://nimbalyst.com/docs/developer-features/worktrees.md)
- **Dünn.**

### 1.11 Sculptor (Imbue)

- Jeder Auftrag erscheint als Agent mit erzeugtem Namen in der linken Leiste.
- Ein Knopf „Pairing Mode“ steht in der Leiste und oben rechts.
- docs.imbue.com war beim Abruf nicht erreichbar (DNS). Alles hier ist **nur Suchtreffer**, **dünn**.

### 1.12 Warp (Vertical Tabs)

Quelle für den ganzen Abschnitt: [vertical-tabs](https://docs.warp.dev/terminal/windows/vertical-tabs.md).

- **Aufbau einer Zeile:**
  - „Compact“ (Standard): Zeichen und Titel auf einer Zeile, ein Untertitel ist wählbar.
  - „Expanded“: Titel, Beschreibung (Ordner) und Metadaten (Branch, Diff-Abzeichen, PR-Abzeichen).
  - Ein Feld „Worktree“ zeigt den Pfad.
- **Status:** Abzeichen mit Farbe und Form:
  - „In progress“: magenta Uhr;
  - „Done“: grüner Haken;
  - „Error“: rotes Dreieck;
  - „Cancelled“: grauer Stopp;
  - „Blocked“: gelber Stopp.
  
  Dazu ein Punkt für Ungelesenes.
- **Viele Einträge:**
  - Die Zusammenfassung zeigt höchstens drei Zeilen je Tab, dann **„+ N more“**.
  - Eine Suche filtert nach Titel, Ordner, Branch, PR und Diff.
- **Aktionen:** Beim Darüberfahren erscheint eine schwebende Karte mit allen Metadaten. Sie lässt sich abschalten.
- Das „Agent Management Panel“ mit Filtern nach Quelle, Tag und Status ist **nur Suchtreffer**.

## 2. Git-Clients und IDEs

### 2.1 JetBrains (Reiter „Worktrees“ im Git-Werkzeugfenster)

Quelle für den ganzen Abschnitt: [use-git-worktrees](https://www.jetbrains.com/help/idea/use-git-worktrees.html).

- **Aufbau einer Zeile:**
  - Ordnername und Branch.
  - Der **Haupt-Worktree ist fett**, ein **Haken** markiert den im aktuellen Fenster offenen.
  - Hat der Branch einen offenen PR, steht sein Titel daneben.
  - Bei mehreren Repos zeigt ein farbiger Streifen das Repo.
  - Beim Darüberfahren: Ort, Haupt oder verknüpft, Zustand. „Locked“ hat ein Zeichen, nicht mehr gültige („prunable“) Einträge sind **abgeblendet**.
- **Viele Einträge:** **Tippen filtert**, sobald die Liste den Fokus hat.
- **Aktionen:**
  - Werkzeugleiste: „New Worktree“ (+), Löschen (Papierkorb), „Prune“.
  - Kontextmenü: „Open Worktree“ (auch Doppelklick oder **Enter**), „Open Review“, „Lock“/„Unlock“.
- **Sicherheit:** Der Haupt-Worktree und der gerade offene lassen sich nicht löschen, gesperrte auch nicht. Die Doku rät: vorher committen.
- **Leere Liste:** Der Reiter erscheint von selbst erst, wenn es mehr als einen Worktree gibt.

### 2.2 GitKraken Desktop (Left Panel)

- **Aufbau eines Eintrags:**
  - Worktrees stehen unter ihrem Branch. Der **Ordnername erscheint nur, wenn er vom Branch abweicht.**
  - Beim Darüberfahren erscheint der volle Pfad. [worktrees](https://help.gitkraken.com/gitkraken-desktop/worktrees/)
  - WIP-Zusammenfassung und voraus/zurück im Left Panel seit 10.6: **nur Suchtreffer**. Die Hilfeseite verortet die WIP-Zahlen im Commit Graph, nicht im Left Panel. Die Quellen widersprechen sich.
- **Ansichten:**
  - Ansichten „List view“ und „Agents view“; ein Umschalter „List | Agents“ ist **nur Suchtreffer**, der Blog nennt nur einen Umschalter „Agents“.
  - Die Ansicht „Agents“ zeigt dieselben Worktrees mit Kontext der Agenten-Sessions, schnellen Aktionen und einer Pille „Merged PR“. [worktrees](https://help.gitkraken.com/gitkraken-desktop/worktrees/)
  - Status „Running“, „Thinking“, „Waiting for Input“.
  - Der Umschalter „Agents“ zeigt den **dringendsten Status aller Sessions**.
  - Freigaben stehen inline mit „Allow“/„Deny“. [Blog 12.4](https://www.gitkraken.com/blog/gitkraken-desktop-12-4-see-every-agent-approve-every-change)
- **Aktionen (rechte Maustaste):**
  - „Open this worktree“, „Open worktree in new tab“;
  - „Remove this worktree“, „Remove worktree and delete branch“, „… (local & remote)“;
  - „Lock this worktree“.
  - Beim Löschen von Worktree und Branch warnt die Doku: kann nicht rückgängig gemacht werden. [worktrees](https://help.gitkraken.com/gitkraken-desktop/worktrees/)

### 2.3 Tower

- **Ort:** Bereich „Worktrees“ in der Seitenleiste unter „Submodules“. Branches, die in einem Worktree ausgecheckt sind, tragen ein eigenes Zeichen.
- **Anlegen:**
  - „+“ unten in der Leiste;
  - rechte Maustaste auf einen Branch: „Check out [BRANCH] in New Worktree…“;
  - Menü „Add new Worktree…“.
- **Kontextmenü:** Entfernen, Verschieben, in Terminal oder Finder öffnen. [Blog 12.5](https://www.git-tower.com/blog/tower-mac-125)
- **Entfernen:** „Remove Worktree…“ fragt nur bei ungespeicherten Änderungen nach. Der Branch bleibt. [remove](https://git-tower.com/help/guides/worktrees/remove/mac)
- Ein ungültiger Worktree öffnet eine Detailansicht mit Löschen oder Reparieren. **Nur Suchtreffer.**

### 2.4 Fork

Quelle für den ganzen Abschnitt: Release-Notes über [releasebot](https://releasebot.io/updates/git-fork), eine Sekundärquelle. fork.dev selbst war im Zwischenspeicher veraltet.

- Bestehende Worktrees in der Seitenleiste, mit Verschachtelung (**nur Suchtreffer**, fork.dev-Release-Notes).
- 2.59: ein Worktree-Zeichen an Branches, die anderswo ausgecheckt sind.
- 2.63: „Show Worktrees before Pinned items in sidebar“, ein Dialog „Create Worktree“ und die Option, beim Löschen eines Branches den Worktree mit zu entfernen.
- 2.65: Einträge mit gleichem Ordnernamen werden unterschieden.
- 2.66: **Tastatur in der Seitenleiste** (Pfeiltasten, Tab wechselt zwischen Leiste und Commit-Liste).
- 2.62: „Copy Path“ im Kontextmenü.

### 2.5 GitHub Desktop (3.6, Juni 2026)

Quelle für den ganzen Abschnitt: [managing-worktrees](https://docs.github.com/en/desktop/making-changes-in-a-branch/managing-worktrees-in-github-desktop).

- **Ort:** Kein Seitenleisten-Bereich, sondern ein **Dropdown „Worktree“** in der Werkzeugleiste. Es erscheint erst ab einem verknüpften Worktree.
- **Gruppen:** „Main worktree“ und „Linked worktrees“.
- **Eintrag:** Ordnername und Branch. Ein Haken markiert den aktiven, ein Filterfeld steht oben.
- **Aktionen:** Rechte Maustaste: „Rename…“, „Delete…“, „Copy Name“, „Copy Path“.
- **Löschen:**
  - Die Rückfrage hat „Delete“ und „Do not show this message again“.
  - Scheitert das Löschen, etwa wegen ungespeicherter Änderungen, bietet ein Fehlerdialog erzwungenes Löschen an.
  - Den Haupt-Worktree und gesperrte Worktrees kann man nicht löschen.

## 3. Allgemeine Regeln für Seitenleisten und Listen

- **Apple HIG, Sidebars** [Quelle](https://developer.apple.com/design/human-interface-guidelines/sidebars):
  - „show no more than two levels of hierarchy in a sidebar“;
  - Gruppen mit knappen Titeln, Ausklappen, wenn es viel Inhalt gibt;
  - feste Farben nur „sparingly“;
  - „Avoid putting critical information or actions at the bottom of a sidebar“;
  - Zeilen müssen in jeder Größe funktionieren.
  - Zu Abzeichen und Kontextmenüs sagt die Seite nichts.
- **Microsoft, TreeView** [Quelle](https://learn.microsoft.com/en-us/windows/apps/design/controls/tree-view): einen Baum nur nehmen, wenn die Verschachtelung wichtig ist; „For most drill-in scenarios, a regular list view is appropriate.“
- **Primer, TreeView** [Barrierefreiheit](https://primer.style/product/components/tree-view/accessibility/):
  - ↑/↓ ohne Ein- oder Ausklappen; → klappt auf oder geht zum ersten Kind; ← klappt zu oder geht zum Elternteil;
  - Home/End;
  - **Typeahead** ohne Beachtung der Groß- und Kleinschreibung, nach 300 ms zurückgesetzt;
  - Enter führt die Standardaktion aus;
  - **Der Baum ist ein einziger Tab-Halt**, beim Wiedereintritt kehrt der Fokus zum zuletzt gewählten Knoten zurück.
  - Höchstens ein Eintrag ist „current“. [TreeView](https://primer.style/product/components/tree-view/)
- **Primer, ActionList** [Quelle](https://primer.style/product/components/action-list/):
  - Aufbau eines Eintrags: Zeichen vorn, Label, Beschreibung (inline oder darunter), Zeichen hinten (nicht bedienbar), Aktion hinten (Knopf mit Label).
  - Gruppen mit Überschrift.
  - Größen small, medium, large.
- **NN/g, Kontextmenüs** [Quelle](https://www.nngroup.com/articles/contextual-menus-guidelines/):
  - nur für Nebenaktionen;
  - der Auslöser sitzt neben dem Inhalt und ist ohne Darüberfahren sichtbar, nicht weggepackt „in hover-only states“;
  - überall dasselbe Zeichen;
  - ein oder zwei Aktionen nicht hinter einem Menü verstecken: „don’t make users hunt for those actions behind an icon“;
  - mit Tastatur und Screenreader bedienbar.
- **NN/g, Datentabellen** [Quelle](https://www.nngroup.com/articles/data-tables/):
  - Aktionen beim Darüberfahren sind „hard to discover“, mit „potentially low accessibility“;
  - Inline-Aktionen gehen bei „one or two actions“;
  - für mehrere Einträge: Mengenaktionen.
- **NN/g, Progressive Disclosure** [Quelle](https://www.nngroup.com/articles/progressive-disclosure/): mehr als zwei Ebenen sind meist schlecht bedienbar, und der Auslöser für mehr muss sichtbar sein.
- **Raycast, List** [Quelle](https://developers.raycast.com/api-reference/user-interface/list):
  - Titel, Untertitel, Zeichen, Zubehör rechts (Text, Tag, relatives Datum);
  - Abschnitte;
  - `List.EmptyView`, auch wenn die Suche nichts findet.
- **Linear:** Dichte und weniger visuelles Rauschen als Ziel der Neugestaltung. Über „Display options“ wählt man, welche Angaben eine Ansicht zeigt. [Neugestaltung](https://linear.app/now/how-we-redesigned-the-linear-ui), [display-options](https://linear.app/docs/display-options). **Nur Suchtreffer**, Seiten nicht gelesen.

## 4. Muster über alle Werkzeuge

Einschätzung, gestützt auf die Abschnitte 1 bis 3.

1. **Der Branch ist das wichtigste Erkennungszeichen.**
   - Conductor zeigt immer den Branch.
   - GitKraken zeigt den Ordner nur, wenn er vom Branch abweicht.
   - JetBrains und GitHub Desktop zeigen Ordner und Branch.
   - Fork unterscheidet gleiche Ordnernamen eigens.
2. **Ein Eintrag hat zwei bis drei Zeilen, Zusatzangaben stehen rechts oder in einer Zeile darunter.** Belegt sind voraus/zurück (Paradev „↑N/↓N“), Diff-Zahlen (Conductor, Vibe, Warp) und PR-Status (Conductor, Paradev, Vibe Kanban, Warp, JetBrains als PR-Titel, `claude agents` als Label). Claude Desktop zeigt Diff und PR ausdrücklich nicht in der Liste, für Codex, Zed, Grok Build und Nimbalyst ist es nicht belegt. Nur Warp hat eine schaltbare Dichte („Compact“/„Expanded“).
3. **Status ist fast überall ein farbiges Zeichen ohne Wort.** Ausnahmen sind die Wörter in Vibe Kanban, Nimbalyst, GitKraken und `claude agents`. Wörter gibt es meist nur in Gruppenköpfen oder Filtern. Minimap ist hier strenger, das ist gewollt.
4. **Nach Status gruppieren ist beliebt, aber umstritten.**
   - Vibe, Cursor und `claude agents` gruppieren nach Status.
   - Conductor hat den Gruppiermodus wieder entfernt und setzt nun auf selbst angelegte Abschnitte.
   - Gegen die Gruppierung nach Repo kamen Klagen bei Cursor.
   - Springende Reihenfolge galt bei Conductor als Fehler.
5. **Kinder werden gekappt:** `… N more` (`claude agents`), „+ N more“ (Warp), „Show more“ (Conductor). Paradev zeigt Agenten-Chips erst bei mehr als einem Agenten. GitKraken fasst den dringendsten Status zusammen.
6. **Aktionen:** Agenten-Werkzeuge zeigen Aktionen meist erst beim Darüberfahren, aber jedes anders: Vibe ein „…“ („More actions“), Claude Desktop ein Menü (die rechte Maustaste öffnet dort ein anderes Menü), Zed ein Archiv-Zeichen, Conductor eine Karte plus Kontextmenü. Git-Clients setzen ganz aufs Kontextmenü (GitKraken, Tower, GitHub Desktop, Fork). VS Code und JetBrains haben genau **eine** sichtbare Inline-Aktion bzw. eine Werkzeugleiste.
7. **Aufräumen ist meist Archivieren mit Rückweg** (Conductor, Codex, Zed, VS Code, Claude Desktop). Oft geschieht es automatisch nach dem Merge oder bei Erreichen einer Höchstzahl.
   - Git-Clients löschen echt, mit einer Rückfrage, die bei ungespeicherter Arbeit greift oder schärfer wird (Tower, GitHub Desktop).
   - Bei Paradev prüft man vor dem Löschen in Mengen ungespeicherte und nicht gepushte Arbeit.
   - VS Code warnt ausdrücklich vor verlorenen ignorierten Dateien.
   - Minimap bleibt bei Löschen ohne `--force` mit einer Rückfrage, die alles nennt (Spec Q25). Das entspricht dem vorsichtigsten Ende des Feldes.
8. **Der Haupt-Worktree** wird eigens gezeigt und ist geschützt (GitHub Desktop „Main worktree“, JetBrains fett).
9. **Tastatur:** Nur JetBrains (Typeahead, Enter), Fork 2.66, Zed und `claude agents` dokumentieren die Bedienung der Liste. Die meisten Agenten-Werkzeuge dokumentieren nur Kurzbefehle zum Wechseln.
10. **Leer:** JetBrains und GitHub Desktop zeigen den Bereich erst, wenn es Worktrees gibt. Leere Zustände mit Text sind nirgends dokumentiert.

---

## Empfehlungen für den Reiter Worktrees

Jede Empfehlung nennt, was sich gegenüber dem Clickdummy ändert, und warum. Regeln von Minimap, die ausdrücklich eingehalten werden: Farbe nur für den Session-Status und immer mit Wort, keine Schatten und Streifen, höchstens ein Primärknopf, keine erklärenden Hinweise oder Tooltips, Text ab 12 px, Höhe gekappt mit „+n“.

### A. Aufbau eines Eintrags (feste Form, 3 Zeilen + höchstens 2 Session-Zeilen)

1. **Zeile 1: Zeichen, Name (Mono, Ende gekürzt), ⋯.** Wie bisher.
   - Den vollen Namen im `title` zeigen, wenn gekürzt wurde. Das wiederholt nur den Wert und erklärt nichts, wie bei Conductor 0.50.0 ([S. 7](https://www.conductor.build/changelog/page/7)).
2. **Zeile 2: „Zustand · Besitzer“.** Wie bisher.
   - Den Zustand **nicht färben**: „fehlt“ ist im Clickdummy rot (`.wt-state.missing`). Das verletzt die Regel „Farbe nur für Session-Status“. Gewicht reicht; Apple rät ohnehin, feste Farben nur „sparingly“ zu nutzen ([HIG](https://developer.apple.com/design/human-interface-guidelines/sidebars)).
   - Bei Paradev stehen Zahlen wie „↑N“ in der Zeile ([workspaces](https://docs.paradev.com/workspaces)). Unser Wort „3 Commits voraus“ ist dasselbe, nur ausgeschrieben. Kein eigenes „↓N“, die Spec kennt es nicht.
3. **Zeile 3: Branch und Basis sichtbar: `branch ← main`.** Die Basis steht im Clickdummy nur im `title`, Ticket 09 verlangt sie aber sichtbar.
   - Die Basis ist kurz und wird nie gekürzt. Gekürzt wird der Branch vorn davor.
   - Begründung: Branch ist das wichtigste Erkennungszeichen (Conductor 0.50.0 [S. 7](https://www.conductor.build/changelog/page/7), [workspaces-and-branches](https://www.conductor.build/docs/concepts/workspaces-and-branches)).
   - Möglich wäre, nach GitKraken auf die Zeile zu verzichten, wenn der Name schon aus dem Branch folgt ([worktrees](https://help.gitkraken.com/gitkraken-desktop/worktrees/)). Wir behalten sie aber wegen der Basis.
4. **Sessions: höchstens 2 Zeilen statt 3, jede mit Statuswort, danach „+n“.**
   - Im Clickdummy hat die Session-Zeile nur einen Punkt, das Wort steht im `title`. Das verletzt „immer mit Wort“.
   - Form: `● braucht dich  Titel …`, Wort in der Statusfarbe, Titel gekürzt. Die Wörter sind die vier aus `GLOSSARY.md` (**Status**): braucht dich, läuft, frei, beendet.
   - Reihenfolge: braucht dich, läuft, frei, beendet.
   - Achtung: Der Session-Baum im Clickdummy (und laut README aus der App kopiert) zeigt ebenfalls nur Punkt und Titel. Beides sollte gleich gelöst werden, siehe offene Fragen.
   - Beendete Sessions bekommen keine eigene Zeile, solange es andere gibt. Sie gehen in „+n“ auf.
   - Damit ist die Höhe auf 3 + 2 Zeilen begrenzt, und die dringendste Session ist immer sichtbar.
   - Vorbilder: `… N more` und Gruppen nach Dringlichkeit in [agent-view](https://code.claude.com/docs/en/agent-view), „+ N more“ nach drei Zeilen bei [Warp](https://docs.warp.dev/terminal/windows/vertical-tabs.md), der dringendste Status bei GitKraken ([Blog 12.4](https://www.gitkraken.com/blog/gitkraken-desktop-12-4-see-every-agent-approve-every-change)), Agenten-Chips erst ab zwei bei Paradev ([agent-status](https://docs.paradev.com/agent-status)).
5. **„+n“ ist ein Link** auf den Reiter „Sessions“, gefiltert auf diesen Worktree. Er klappt nicht im Eintrag auf, sonst wüchse die Höhe doch.
6. **Nicht übernehmen:**
   - Diff-Zahlen in Farbe (Conductor, Warp), Lila für „gemergt“ (Conductor 0.39.0), farbige Repo-Streifen (JetBrains): Farbregel.
   - Karten beim Darüberfahren (Conductor 0.44.0, Warp, Paradev): Sie wären erklärender Text im Tooltip.
   - PR- und CI-Status: Die Spec kennt keinen PR-Bezug. Für später vormerken, dann als Wort.

### B. Auswahl und aktiver Zustand

7. **Ein Eintrag ist „aktuell“, wenn die Session in der Hauptfläche in ihm läuft.** Grund in `--selected`, wie im Clickdummy, kein Streifen. Höchstens ein Eintrag ist aktuell ([Primer TreeView](https://primer.style/product/components/tree-view/)). Vorbilder: Haken bei JetBrains ([use-git-worktrees](https://www.jetbrains.com/help/idea/use-git-worktrees.html)) und GitHub Desktop ([managing-worktrees](https://docs.github.com/en/desktop/making-changes-in-a-branch/managing-worktrees-in-github-desktop)).

### C. Gruppieren und Sortieren

8. **Der Hauptordner steht als erster, schlanker Eintrag oben.**
   - Eine Zeile: „Hauptordner · `main`“, mit ⋯ für Explorer und Terminal, ohne Zusammenführen und Aufräumen.
   - Er gibt den Bezug für alle Basen und ist geschützt wie bei GitHub Desktop („Main worktree“, nicht löschbar, [managing-worktrees](https://docs.github.com/en/desktop/making-changes-in-a-branch/managing-worktrees-in-github-desktop)) und JetBrains (fett, nicht löschbar, [use-git-worktrees](https://www.jetbrains.com/help/idea/use-git-worktrees.html)).
   - Er zählt **nicht** in die Zahl am Reiter.
9. **Feste Reihenfolge: neuester Worktree zuerst. Keine Umsortierung, wenn sich ein Session-Status ändert.**
   - Begründung: Bei Conductor galt springende Reihenfolge als Fehler (0.45.0, [S. 8](https://www.conductor.build/changelog/page/8)), der Gruppiermodus wurde wieder entfernt (0.75.0, [S. 5](https://www.conductor.build/changelog/page/5)). „Ruhig statt aufdringlich“ (CLAUDE.md).
   - Dringlichkeit steht schon im Wort der Session-Zeile, und der Reiter „Sessions“ ist der Ort für Sessions. Eine Statusgruppierung der Worktrees wäre ein zweiter Weg zur selben Frage.
10. **Zwei Abschnitte statt Gruppen nach Status: offene Worktrees, darunter „Zusammengeführt (n)“.**
    - Der untere Abschnitt ist standardmäßig **aufgeklappt**, damit der Knopf „Aufräumen“ (Empfehlung 14) sichtbar bleibt; das ist das Angebot laut Spec Q17. Man kann ihn einklappen, die App merkt sich das. Eingeklappt zeigt der Kopf die Anzahl und behält sein ⋯ mit „Alle aufräumen …“ (Empfehlung 16), das Angebot geht also nicht verloren.
    - Er sammelt die zusammengeführten Worktrees, ob aufräumbar oder nicht (etwa noch mit laufender Session).
    - Apples Regel gegen Aktionen „at the bottom of a sidebar“ meint den Fensterrand, den man verdecken kann. Ein Abschnitt am Ende einer scrollenden Liste ist etwas anderes (Einschätzung).
    - Vorbilder: eingeklappte Gruppen mit Anzahl bei Conductor (0.39.0, [S. 8](https://www.conductor.build/changelog/page/8)), „View Archive“ unten bei [Vibe Kanban](https://vibekanban.com/docs/workspaces/managing-workspaces.md).
    - Zwei Ebenen reichen ([HIG](https://developer.apple.com/design/human-interface-guidelines/sidebars), [NN/g](https://www.nngroup.com/articles/progressive-disclosure/)).
    - „fehlt“ steht im oberen Abschnitt, denn es braucht eine Entscheidung.

### D. Aktionen

11. **⋯ bleibt immer sichtbar, nicht nur beim Darüberfahren.** Die rechte Maustaste öffnet dasselbe Menü.
    - NN/g: Der Auslöser soll ohne Darüberfahren sichtbar sein, nicht „in hover-only states“; Aktionen unter „a hover gesture“ sind „hard to discover“ ([Kontextmenüs](https://www.nngroup.com/articles/contextual-menus-guidelines/), [Datentabellen](https://www.nngroup.com/articles/data-tables/)).
    - Bei 252 px kostet ein festes 24-px-Zeichen weniger als ein Layout, das beim Darüberfahren springt.
    - Das Kontextmenü entspricht den Git-Clients (GitKraken, Tower, GitHub Desktop, Fork).
12. **Einfacher Klick wählt den Eintrag (Fokus), Doppelklick und Enter führen die Standardaktion „Im Explorer öffnen“ aus.**
    - Die Auswahl (Fokusring) ist etwas anderes als „aktuell“ (Empfehlung 7, Grund). Ein Klick ändert „aktuell“ nicht.
    - Ein Klick auf eine Session-Zeile öffnet die Session (wie bisher); dadurch wird ihr Worktree aktuell.
    - Vorbild: Doppelklick und Enter öffnen bei [JetBrains](https://www.jetbrains.com/help/idea/use-git-worktrees.html), Inline-Aktion „öffnen“ bei [VS Code 1.108](https://code.visualstudio.com/updates/v1_108).
    - Im Menü bleibt der Eintrag zusätzlich stehen.
13. **Reihenfolge im Menü:** „Im Explorer öffnen“, „Im Terminal öffnen“, Trenner, „Zusammenführen …“, „Pfad kopieren“, Trenner, „Aufräumen …“ (gefährlich, zuletzt).
    - „Pfad kopieren“ ist neu; Vorbilder sind Fork 2.62 und GitHub Desktop „Copy Path“ ([releasebot](https://releasebot.io/updates/git-fork), [managing-worktrees](https://docs.github.com/en/desktop/making-changes-in-a-branch/managing-worktrees-in-github-desktop)).
    - Unmögliche Einträge sind abgeschaltet, ohne Grund im Tooltip. Der Grund steht schon als Zustandswort in Zeile 2.
14. **Höchstens ein Knopf in der Zeile, und nur in einem Zustand: „Aufräumen“, wenn es erlaubt ist** (zusammengeführt, sauber, keine laufende Session; Spec Q17).
    - Er ist ein normaler Knopf, kein Primärknopf. Im ganzen Reiter gibt es **keinen** Primärknopf.
    - „Zusammenführen …“ bleibt im Menü: Es startet eine Agenten-Session, also bewusst einen Schritt tiefer (Spec Q16).
    - Vorbild für genau eine sichtbare Inline-Aktion: [VS Code 1.108](https://code.visualstudio.com/updates/v1_108). NN/g hält Inline-Aktionen bei „one or two actions“ für tragbar ([Datentabellen](https://www.nngroup.com/articles/data-tables/)).

### E. Aufräumen

15. **Die Rückfrage bleibt wie in Spec Q25.** Sie nennt Ordner, Branch, die Sessions, die sich nicht mehr fortsetzen lassen, und die ignorierten Dateien, die verloren gehen.
    - Der Fokus liegt zu Beginn auf „Abbrechen“.
    - **Kein** „Nicht mehr fragen“ wie bei [GitHub Desktop](https://docs.github.com/en/desktop/making-changes-in-a-branch/managing-worktrees-in-github-desktop).
    - **Kein** erzwungenes Löschen, wenn `git worktree remove` scheitert. Stattdessen die Git-Meldung als Fehler zeigen; der Worktree bleibt.
    - Begründung: VS Code warnt eigens vor verlorenen ignorierten Dateien ([worktrees](https://code.visualstudio.com/docs/agents/run/worktrees)). Paradev prüft vor dem Löschen ungespeicherte und nicht gepushte Arbeit ([workspaces](https://docs.paradev.com/workspaces)). Grok Build löscht ohne Git-Prüfung, das ist das Gegenbeispiel ([worktrees](https://docs.grok.com/build/agents-window/configuration/worktrees)).
16. **Mehrere auf einmal: ⋯ am Kopf von „Zusammengeführt (n)“ bietet „Alle aufräumen …“.**
    - Die Rückfrage listet jeden Worktree mit seinen Sessions und ignorierten Dateien.
    - Nur Worktrees, die die Bedingung erfüllen, sind enthalten.
    - Vorbilder: Löschen in Mengen mit Vorschau bei [Paradev](https://docs.paradev.com/workspaces), Gruppe archivieren bei [VS Code 1.108](https://code.visualstudio.com/updates/v1_108), Strg+X am Gruppenkopf bei [agent-view](https://code.claude.com/docs/en/agent-view).
    - Minimap fragt nie von selbst (Spec), dieser Eintrag ist nur ein Angebot. Wenn es zu viel ist: auf „später“ setzen.
17. **Kein automatisches Archivieren, keine Höchstzahl.** Codex (15), Grok Build (25), Zed und Claude Desktop („Auto-archive after PR merge“) räumen selbst auf. Das widerspricht Spec Q4/Q25 und dient hier nur als Kontrast.
18. **Bei „fehlt“ bietet das Menü „Eintrag entfernen“.** Sonst bleibt ein toter Eintrag für immer stehen.
    - Mechanik offen: `git worktree prune` wirkt auf **alle** nicht mehr gültigen Einträge des Repos, nicht auf einen (so beschreibt es auch JetBrains). Vor der Umsetzung prüfen, ob `git worktree remove` für einen fehlenden Ordner reicht, oder den Eintrag als „Alle fehlenden entfernen“ benennen.
    - Vorbilder: „Prune“ bei [JetBrains](https://www.jetbrains.com/help/idea/use-git-worktrees.html), Löschen oder Reparieren bei Tower (nur Suchtreffer).
    - Die Sessions dieses Worktrees behandeln wie in Spec Q18.

### F. Leerer Zustand und kein Git

19. **Ohne Git: nur „Kein Git“** (wie bisher, Ticket 09). Kein Satz dazu.
20. **Git, aber kein Worktree: nur der Hauptordner-Eintrag (Empfehlung 8) und darunter „Keine Worktrees“.** Die Zahl am Reiter ist 0.
    - Kein erklärender Satz und kein Knopf zum Anlegen: Worktrees entstehen beim Start einer Session (Spec).
    - Raycast zeigt eine eigene Leeransicht auch für „keine Treffer“ ([List](https://developers.raycast.com/api-reference/user-interface/list)). Wir übernehmen nur den Titel, nicht die Beschreibung.
    - JetBrains und GitHub Desktop blenden den Bereich ganz aus, bis es Worktrees gibt ([use-git-worktrees](https://www.jetbrains.com/help/idea/use-git-worktrees.html), [managing-worktrees](https://docs.github.com/en/desktop/making-changes-in-a-branch/managing-worktrees-in-github-desktop)). Für einen festen Reiter wäre das zu überraschend.
21. **Kein Knopf „Neuer Worktree“ im Reiter.** Der Einstieg bleibt der Schalter „Worktree“ beim Start (Q11, Clickdummy Schritt 1/2).
    - So machen es auch Codex (unter dem Eingabefeld, [git-worktrees](https://learn.chatgpt.com/docs/environments/git-worktrees)), Claude Desktop ([desktop](https://code.claude.com/docs/en/desktop.md)) und VS Code („New Worktree“ im Eingabefeld der Session, [worktrees](https://code.visualstudio.com/docs/agents/run/worktrees)).
    - Plus-Knöpfe in der Leiste (Conductor, Vibe, Tower) legen Workspaces ohne Session an. Das kennt Minimap nicht.

### G. Viele Einträge

22. **Typeahead statt eines festen Suchfelds.** Mit Fokus in der Liste springt Tippen zum passenden Namen oder Branch.
    - Ab etwa 10 Worktrees öffnet Strg+F ein Filterfeld über der Liste, das sich mit Esc wieder schließt.
    - Vorbilder: Tippen filtert bei [JetBrains](https://www.jetbrains.com/help/idea/use-git-worktrees.html), Typeahead bei [Primer](https://primer.style/product/components/tree-view/accessibility/), Strg+F bei [agent-view](https://code.claude.com/docs/en/agent-view), cmd-f bei [Zed](https://zed.dev/docs/ai/parallel-agents). Ein festes Feld kostet bei 252 px dauerhaft eine Zeile.
23. **Die Zeile „Alle Worktrees n“ behalten.** Sie folgt dem Muster des Reiters „Sessions“ („Alle Sessions“, „Features“ als Ansichten). Wird die Zahl am Reiter (Ticket 09) zusätzlich gezeigt, ist sie doppelt; dann eine der beiden streichen, nicht das Muster brechen. Einschätzung.
24. **Lange Namen:** am Ende kürzen; Branch vorn kürzen, damit der unterscheidende Teil sichtbar bleibt (Einschätzung). Fork musste gleiche Ordnernamen eigens unterscheiden (2.65, [releasebot](https://releasebot.io/updates/git-fork)). Mit `#stress` im Clickdummy prüfen.

### H. Tastatur

25. **Die Liste ist ein einziger Tab-Halt, der Fokus kehrt zum zuletzt gewählten Eintrag zurück.**
    - Tasten:

      | Tasten | Wirkung |
      |---|---|
      | ↑/↓ | Einträge und Session-Zeilen der Reihe nach |
      | → / ← | in die Sessions eines Eintrags und zurück; auf einem Abschnittskopf: auf- und zuklappen |
      | Home/End | zum ersten oder letzten Eintrag |
      | Enter | Standardaktion: Explorer, bei einer Session-Zeile die Session öffnen |
      | Umschalt+F10 / Kontextmenütaste | ⋯ öffnen |
      | Typeahead | zum passenden Namen springen |

    - **Entf löst nichts aus.** Aufräumen nur über das Menü, damit es nicht aus Versehen passiert.
    - Quellen: [Primer TreeView, Barrierefreiheit](https://primer.style/product/components/tree-view/accessibility/), [agent-view](https://code.claude.com/docs/en/agent-view) (Alt+↑/↓ springt zwischen Gruppen, das wäre hier optional), Fork 2.66 ([releasebot](https://releasebot.io/updates/git-fork)), NN/g Regel 10 ([Kontextmenüs](https://www.nngroup.com/articles/contextual-menus-guidelines/)).

### I. Dichte

26. **Zeilenhöhen fest: Kopf 26 px, Angabezeilen 18 px bei 12 px Text, Session-Zeilen 26 px.**
    - Ein Eintrag misst damit höchstens etwa 26 + 2 × 18 + 2 × 26 + 28 (Zeile „Aufräumen“) = 142 px, ohne „Aufräumen“ 114 px. Bei 700 px Leistenhöhe passen also mindestens vier volle Einträge. `--text-s` ist im Clickdummy 12 px.
    - Kein Umschalter für die Dichte, wie Warp ihn hat ([vertical-tabs](https://docs.warp.dev/terminal/windows/vertical-tabs.md)): Der Reiter hat dafür zu wenig Inhalt.
    - Einschätzung, gestützt auf die Größen-Stufen bei Apple und Primer ([HIG](https://developer.apple.com/design/human-interface-guidelines/sidebars), [ActionList](https://primer.style/product/components/action-list/)).

### Offene Fragen an die Spec

- Hauptordner als Eintrag (Empfehlung 8): neu, nicht in Q11.
- „Pfad kopieren“ und „Eintrag entfernen“ bei „fehlt“ (Empfehlungen 13 und 18): neue Aktionen.
- „Alle aufräumen …“ (Empfehlung 16): erweitert Q17; prüfen, ob es zu „fragt nicht von selbst“ passt.
- „+n“ als Sprung in den gefilterten Reiter „Sessions“ (Empfehlung 5): Den Filter gibt es dort noch nicht.
- Statuswort in Session-Zeilen (Empfehlung 4): gilt auch für den Session-Baum, der heute nur Punkt und Titel zeigt? Die Regel „immer mit Wort“ spricht dafür, die Breite von 252 px dagegen.
