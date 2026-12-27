# Issue-Tracker: lokales Markdown

Tickets und Specs dieses Projekts liegen als Markdown-Dateien in `{{tickets}}/`.

## Konventionen

- `{{tickets}}/` ist in **Features** (Produktbereiche) gegliedert, ein Ordner je Feature. Die Ordner unter `{{tickets}}/` sind die Liste der Features, und die `spec.md` jedes Features sagt, was es umfasst; Liste und Anzahl werden nirgends sonst wiederholt. Neue Tickets kommen in das Feature des Produkts, das sie ändern, nicht in einen Ordner je Plan oder Phase.
- Die Spec des Features ist `{{tickets}}/<feature>/spec.md`: Titel, Beschreibung und eine Liste ihrer Pläne.
- Ein Plan für eine größere Arbeit ist eine Datei unter `{{tickets}}/<feature>/specs/<plan>.md`; Karte, Umsetzungsplan oder Review liegen daneben als `specs/<plan>-map.md`, `specs/<plan>-plan.md` und so weiter. Recherchen, Prototypen und Bilder kommen unter `research/<plan>/`, `prototype/<plan>/` und `assets/<plan>/`.
- Umsetzungs-Tickets sind eine Datei je Ticket unter `{{tickets}}/<feature>/issues/<NN>-<slug>.md`, nummeriert ab `01`, nie eine gemeinsame Ticket-Datei.
- Der Triage-Stand steht als Zeile `**Status:**` oben in jeder Ticket-Datei (die Wörter stehen in `triage-labels.md`).
- Kommentare und Verlauf werden unten in der Datei unter der Überschrift `## Comments` angehängt.

Das Workflow-Board in Minimap liest und schreibt diese Dateien. Halte dich an die Formate unten, damit das Board jedes Feature und jedes Ticket richtig zeigt.

## Dateiformate

### Produktideen

Lege je Nummer eine Idee in einer Datei wie `{{tickets}}/ideen/03-suche.md` ab. Verwende mindestens zwei Ziffern. Der Ordner `ideen/` zählt nie als Feature.

```markdown
---
title: "Projekt durchsuchen"
description: "Ein Ticket an seinem Wortlaut finden."
---

**Status:** offen
```

Trage im Frontmatter der `spec.md` jedes Features seine Ideen einmal ein, etwa `ideas: ["ideen/03", "ideen/12"]`. Behalte beim Umbenennen die Nummer bei. Liste in der Idee keine Features auf. Unbekannte Nummern bleiben als Verweise erhalten. Schreibe nur `offen` oder `verworfen`. Die Karte zeigt `verfolgt`, sobald ein Feature die Idee nennt, und `umgesetzt`, wenn alle diese Features geschlossen sind. Ein von Hand gesetztes `verworfen` hat Vorrang.

### Feature: `spec.md`

Jeder Feature-Ordner hat eine `spec.md`, die mit Frontmatter beginnt:

```markdown
---
title: "Name des Features"
description: "Ein Satz: was das Feature ist oder für den Nutzer tut."
---

# Name des Features

…die Spec…
```

- `title` ist der Name des Features. Halte ihn gleich der ersten `# `-Überschrift: Das Board ändert die Überschrift mit dem Namen nur, solange beide übereinstimmen.
- `description` ist ein Satz ohne Markdown, höchstens etwa 160 Zeichen. Sie wird **nur** aus dem Frontmatter gelesen; das Board greift nicht auf den ersten Absatz zurück, eine Spec ohne sie zeigt also keine Beschreibung. Wiederhole sie nicht als Absatz im Text.
- Schreib beide als Zeichenketten in doppelten Anführungszeichen.
- `epic: "<id>"` ist eine optionale Zeile, die das Feature einem Epic aus `epics` in `.minimap/workflow.json` zuordnet. Lass sie weg, wenn das Feature kein Epic hat.
- `sessions: ["<id>", …]` nennt Claude-Code-Sessions, die am Feature selbst hängen statt an einem seiner Tickets. Das Board schreibt die Zeile; lass sie, wie sie ist.
- Ein Feature, das nicht weiter verfolgt wird, bekommt `Status: sunset` und optional eine Zeile `Sunset reason:` (siehe `triage-labels.md`). Andere Status-Zeilen gehören nicht in eine Spec.

### Ticket: `issues/<NN>-<slug>.md`

Tickets halten ihre Daten in Tracker-Zeilen im Text, nicht im Frontmatter. In diesem Format schreibt auch das Board neue Tickets:

```markdown
# 07: Kurzer Titel

**What to build:** Ein oder zwei Sätze: was das Ticket liefert.

**Type:** task

**Blocked by:** 03, 05

**Status:** needs-triage

## Abnahmekriterien

- [ ] Ein prüfbares Kriterium.

## Comments
```

- `# NN: Titel`: Die Nummer entspricht dem Dateinamen. Jedes Ticket hat diese Überschrift, auch Wayfinding-Tickets.
- Die Tracker-Zeilen stehen fett, in jedem Ticket, auch in Wayfinding-Tickets: `**Type:**`, `**Status:**`, `**Blocked by:**`.
- `**What to build:**` ist die Beschreibung auf der Karte im Board. Ein Ticket, das stattdessen eine Frage stellt (Wegfindung: research, grilling, prototype), darf seine Beschreibung in einem Satz auch als `description: "…"` ins Frontmatter schreiben.
- `**Type:**` ist eines von `task`, `bug`, `research`, `prototype`, `grilling`, `review`. Ohne die Zeile zählt ein Ticket als `task`.
- Ein `bug`-Ticket hat zwischen den Tracker-Zeilen und den Kriterien bis zu drei Abschnitte: `## Was passiert` (Pflicht; derselbe Text, in einer Zeile, ist die Zeile `**What to build:**`), dann optional `## Was passieren sollte` und `## Schritte zum Nachstellen`. Seine Kriterien sagen, dass ein Test den Fehler nachstellt und nach der Korrektur besteht, und, wenn es Schritte gibt, dass die Schritte ihn nicht mehr zeigen. Die Korrektur beginnt damit, den Fehler nachzustellen und einen fehlschlagenden Test zu schreiben.
- `**Blocked by:**` nennt Ticketnummern desselben Features (`03, 05`) oder fehlt. Ein Ticket in einem anderen Feature wird mit seinem Ordner genannt: `anderes-feature/28`. Das Board zeigt es auf der Karte, zählt es als Blocker und öffnet es aus den Ticket-Details.
- `**Status:**` ist eines der Wörter aus `triage-labels.md`, dazu `claimed`, `resolved` und `archived`. Nur das erste Wort zählt; ein Kommentar dahinter (`ready-for-human — wartet auf einen Mac`) ist erlaubt.
- Kriterien sind `- [ ]`- / `- [x]`-Punkte vor `## Comments`, unter `## Abnahmekriterien` (das Board schreibt die Überschrift in der Sprache der App). Checklisten unter `## Comments` oder in Codeblöcken sind keine Kriterien, und ein `Status:` dort ist nicht der Status des Tickets.
- Schreib kein Feld doppelt: Ergänze nie `status`, `type`, `title` oder `blocked_by` im Frontmatter eines Tickets, das die Zeile hat, denn das Frontmatter gewinnt und die Zeile veraltet.

### Felder, die das Board verwaltet

Das Board ergänzt diese Felder im Frontmatter eines Tickets. Lass sie, wie sie sind, und behalte sie beim Bearbeiten der Datei:

- `stage`: die Spalte im Board, wenn sie von der Spalte des Status abweicht. Der Status `needs-triage` oder `needs-info` hat Vorrang: Ein solches Ticket steht in der Spalte seines Status, egal was `stage` sagt, und das Board verschiebt es weder nach `stage` noch schreibt es eines dafür. Jeder andere Status folgt `stage`, wenn es die Spalte gibt. Den Status von Hand in den Ticket-Details zu setzen ändert nur das Status-Wort, behält einen Kommentar dahinter und entfernt `stage`, sodass die Karte dem neuen Status folgt.
- `references`: verknüpfte Dateien, als Pfade relativ zum Projektordner.
- `sessions`: IDs der Claude-Code-Sessions, die aus dem Ticket gestartet wurden.
- `archived_from`: die Status-Zeile vor dem Archivieren; Wiederherstellen holt sie zurück.
- `resolved_from`: die Status-Zeile, bevor das Board das Ticket geschlossen hat; „Wieder öffnen“ holt sie zurück und entfernt das Feld. Ein ohne das Feld wieder geöffnetes Ticket wird `needs-triage`. Wer ein Ticket von Hand schließt (`Status:` bearbeiten), schreibt es nicht.
- `sunset_from`: die Status-Zeile, bevor das Feature eingestellt und das Ticket `wontfix` wurde; das Feature unter „Bearbeiten“ wiederzubeleben und dabei die Tickets wieder zu öffnen holt sie für jedes Ticket zurück, das noch `wontfix` ist, und entfernt das Feld.

Wegen dieses Vorrangs verschiebt das Board ein Ticket mit `needs-triage` oder `needs-info` nicht in eine andere Spalte: Eine Triage (oder der von Hand gesetzte Status) verschiebt es, indem sie den Status ändert. Neue Tickets beginnen als `needs-triage` ohne `stage`.

### Prüfplan je Kriterium

Schlage beim Grilling und beim Anlegen von Tickets für jedes Kriterium eine Prüfung mit erwartetem Ergebnis vor. Stimme die Prüftiefe mit mir nach Risiko ab. Nutze standard für die vereinbarte Prüfung, review zusätzlich für eine unabhängige Review und critical zusätzlich für eine menschliche Bestätigung. Schreibe direkt unter das Kriterium eine eigene Zeile `  - Prüfung: <Art> · <Erwartung> · <Referenz>`. Referenz ist manual, studio oder workflow:ID@Version. Keine Befehle, keine Freigabe und kein Beleg. Rücke die Zeile mit zwei Leerzeichen ein. Bei Texten reicht oft ein Vergleich, bei Oberflächen prüfe auch die Bedienung, bei Migrationen die Wiederherstellung. Passe die Prüftiefe auf Wunsch an.

```md
- [ ] Dialog öffnet sich
  - Prüfung: standard · Fokus liegt im ersten Feld · studio
```

### Belege zu Abnahmekriterien

Schreibe direkt unter jedes abgehakte Kriterium eine oder mehrere Zeilen der Form `  - Beleg: <art> · <text> · <commit>`. Rücke jede Zeile mit zwei Leerzeichen ein. Die Arten sind `test`, `befehl`, `screenshot`, `commit` und `manuell`. Nenne kurz Befehl und Ergebnis. Lange Logs bleiben außerhalb des Tickets. Gib den vollständigen oder gekürzten Hash des geprüften Commits an. Nur bei `manuell` dürfen der letzte Trenner und der Hash entfallen. Für Screenshots gelten die Bildregeln unten. Jede Zeile gilt als Meldung der umsetzenden Session. Eine unabhängige Bestätigung lässt sich daraus nicht ableiten.

```md
- [x] Dialog öffnet sich
  - Beleg: test · npm test bestanden · 123abcd
  - Beleg: screenshot · ![Dialog](assets/03-dialog-1.png) · 123abcd
```

### Bilder: `issues/assets/`

Screenshots und andere Bilder eines Tickets liegen im Ordner `issues/assets/` des Features, benannt nach dem Ticket als `<NN>-<slug>-<i>.<ext>` (`03-knopf-fehlt-1.png`), und werden mit einem Pfad relativ zum Ticket verlinkt: `![Screenshot 1](assets/03-knopf-fehlt-1.png)`. So schreibt das Board sie, wenn ein Bug mit eingefügten oder hineingezogenen Bildern angelegt wird (PNG, JPEG, WebP oder GIF, je höchstens 10 MB, höchstens 5). Verwende nie eine Nummer, die in `assets/` schon Bilder hat.

### Workflow-Konfiguration: `.minimap/workflow.json`

Spalten, Status-Zuordnung und Basisordner des Boards werden mit dem Team in `.minimap/workflow.json` geteilt (immer dieser Pfad, relativ zum in Minimap geöffneten Ordner, auch wenn `root` einen anderen Basisordner nennt). Das Board liest seine Konfiguration daraus und folgt Änderungen von außerhalb der App; „Workflow konfigurieren“ speichert hinein. Eine Datei, die sich nicht lesen lässt oder eine neuere `version` hat, wird übergangen, und es gilt die auf dem Computer gespeicherte Konfiguration.

- `version`: das Format, derzeit `1`.
- `root`: der Basisordner der Features, relativ zum Ordner, ohne `/` am Ende. Hier: `{{tickets}}`.
- `columns`: 2 bis 12 Spalten in der Reihenfolge des Boards, jede mit `id` (was in `stage` steht), `title` und `color`.
- `mapping`: die Spalte jedes Status; `resolved` nennt die Spalte für geschlossene Tickets. `fallback`: die Spalte für fehlenden oder unbekannten Status. `sessionTarget`: die Spalte, in die ein Ticket wandert, wenn eine Bau-Session startet; die Spalten rechts davon, vor der geschlossenen, sind die Spalten zum Nachprüfen (standardmäßig ist die Bau-Spalte `build` und die zum Nachprüfen `verify`).
- `ticketSession`, `featureSession`: ob „Neues Ticket“ und „Neues Feature“ standardmäßig eine Session starten.
- `worktreeDefault`, `worktreeLocation` (optional): ob neue Sessions standardmäßig in einem neuen Worktree starten, wenn Ticket und Feature keinen haben, und wo Worktrees liegen (absolut oder relativ zum Ordner; ohne Angabe neben dem Ordner unter `<Ordnername>.worktrees`).

### Session-Vorlagen: `.minimap/templates/`

Eine Session-Vorlage ist die erste Nachricht für eine Session, die aus dem Board gestartet wird, zusammen mit den Stellen, an denen sie angeboten wird. Jede Vorlage ist eine Datei `<id>.md` mit Frontmatter (`name`, `description`, `entries`, `default`, `target`) und dem Prompt darunter. Geteilte Vorlagen liegen in `.minimap/templates/`, persönliche in `templates/` im Benutzerdaten-Ordner von Minimap. Eine persönliche Vorlage mit derselben ID ersetzt die geteilte für diesen Nutzer. Die ID ist der Dateiname: Kleinbuchstaben und Ziffern in Gruppen, verbunden durch einzelne `-` (`bug-diagnose`). `entries` sagt, wo die Vorlage angeboten wird: `ticket`, `bug-ticket`, `new-ticket`, `new-bug`, `new-feature`, `feature-session`, `epic-session` (eine Session im Epic), `session` (eine Session ohne Feature), `worktree` („Zusammenführen …“ an einem Worktree) sowie `auto-ticket` und `auto-bug-ticket` (der Autopilot startet sie ohne Klick an einem Ticket vom Typ `task` oder `bug`). Welche Variablen eine Vorlage nehmen kann (etwa `{{datei}}`, `{{branch}}`, `{{ticket-titel}}`), wo sie gelten und was sie in diesem Ordner ergeben, steht in Minimap unter Einstellungen › Workflow › Vorlagen › Variablen; eine Variable, die an einem Ort nicht gilt, bleibt dort als Text stehen. Skills stehen im Text des Prompts (`/grilling …`).

### Vorbereitung eines Worktrees: `.worktreeinclude` und `.minimap/worktree.json`

Legt Minimap für eine Session einen Worktree an, bereitet sie ihn vor, bevor `claude` startet. `.worktreeinclude` im Wurzelordner (Syntax von `.gitignore`, wie bei Claude Code) nennt ignorierte Dateien, etwa `.env`, die aus dem Hauptordner in den Worktree kopiert werden. `.minimap/worktree.json` nennt die Befehle je Betriebssystem, etwa `{ "setup": { "windows": ["npm ci"], "posix": ["npm ci"] } }`; ohne sie installiert Minimap passend zur Lockdatei (`npm ci`, `pnpm install`, `yarn`, `bun install`, `uv sync` …). Beide Dateien sind freiwillig und gehören ins Repo.

### Einrichtungsprotokoll: `.minimap/setup.json`

Minimap schreibt diese Datei am Ende von „Projekt einrichten …“. Solange es sie gibt, gilt der Ordner als eingerichtet. Sie hält fest, welche Dateien die Einrichtung angelegt, ergänzt oder unverändert gelassen hat. Nicht von Hand bearbeiten.

## Tickets abschließen

Ein Ticket umzusetzen, auch über `/implement`, endet im Nachprüfen, nicht im Schließen. Eine Review-Session gibt ein Urteil ab. Nur der Nutzer schließt das Ticket. Aktualisiere die Ticket-Datei im selben Commit wie die Arbeit oder in einem Folge-Commit.

Beim Umsetzen:

- Hake jedes Abnahmekriterium ab (`- [x]`), das umgesetzt und geprüft ist. Lass jedes andere offen.
- Alle Kriterien abgehakt: Schiebe das Ticket in die Spalte zum Nachprüfen, indem du `stage` im Frontmatter auf die ID dieser Spalte setzt (siehe `.minimap/workflow.json`). Behalte den Status; setze nicht `resolved`.
- Sonst behalte Status und Spalte und notiere unter `## Comments`, was fehlt und warum.
- Notiere Abweichungen, bekannte Grenzen und alles Ungeprüfte unter `## Comments`. Ein abgehaktes Kriterium verdeckt sie nicht.

Beim Nachprüfen prüfst du den Commit und jedes abgehakte Kriterium anhand seines Belegs selbst. Lass das Ticket in der Prüfspalte. Ändere weder Code noch Ticket, Haken, Status oder `stage`. Gib für `## Comments` eine Zeile mit heutigem Datum (JJJJ-MM-TT) und Begründung zurück.

- `- <Datum>, Review: abnehmen — <Begründung>`
- `- <Datum>, Review: zurückgeben — <Begründung>`

Die unabhängige Review bleibt schreibgeschützt. Der Nutzer kann die Zeile ohne zusätzliche Schreibrechte für die Session in `## Comments` übernehmen. Die letzte gültige Zeile zählt. Nur der Nutzer entscheidet, ob er abnimmt oder zurückgibt. Auch ohne Prüfspalte bleibt das Ticket bis zur Entscheidung offen.

`resolved` ist der einzige Status für „fertig“; verwende nicht `done`. Wegfindungs-Tickets (`research`, `prototype`, `grilling`) schließen sich weiterhin selbst, siehe „Wegfindung“.

## Wenn ein Skill sagt „im Issue-Tracker veröffentlichen“

Lege ein neues Ticket im Ordner `issues/` des passenden Features an, mit der nächsten freien Nummer, im Format aus „Dateiformate“. Ein neuer Plan kommt nach `{{tickets}}/<feature>/specs/<plan>.md` und bekommt eine Zeile in der `spec.md` des Features. Lege einen neuen Feature-Ordner (mit einer `spec.md` mit `title` und `description` im Frontmatter) nur an, wenn kein Feature passt.

## Wenn ein Skill sagt „das passende Ticket holen“

Lies die Datei unter dem genannten Pfad. Meist nennt der Nutzer den Pfad oder die Ticketnummer direkt.

## Wegfindung

Wird von `/wayfinder` genutzt. Die **Karte** ist eine Datei mit einer **Kind**-Datei je Ticket.

- **Karte**: `{{tickets}}/<vorhaben>/map.md` (Notes / Decisions-so-far / Fog).
- **Kind-Ticket**: `{{tickets}}/<vorhaben>/issues/NN-<slug>.md`, nummeriert ab `01`, mit der Frage im Text und einer `description` in einem Satz im Frontmatter (siehe „Dateiformate“). Wie jedes Ticket hat es eine Überschrift `# NN: Titel`. Eine Zeile `**Type:**` hält den Ticket-Typ fest (`research`/`prototype`/`grilling`/`task`); eine Zeile `**Status:**` hält `claimed`/`resolved` fest.
- **Blockieren**: eine Zeile `**Blocked by:** NN, NN` oben (`<feature>/NN` für ein Ticket in einem anderen Feature). Ein Ticket ist frei, wenn jede Datei, die es nennt, `resolved` ist.
- **Nächstes Ticket**: Durchsuche `{{tickets}}/<vorhaben>/issues/` nach Dateien, die offen, frei und nicht beansprucht sind; die kleinste Nummer gewinnt.
- **Beanspruchen**: Setze `**Status:** claimed` und speichere, bevor die Arbeit beginnt.
- **Abschließen**: Hänge die Antwort unter der Überschrift `## Answer` an, setze `**Status:** resolved` und ergänze dann einen Verweis (Kern + Link) unter Decisions-so-far in `map.md`.
