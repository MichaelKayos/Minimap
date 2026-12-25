# Einordnung des Fenstervertrags: Sessions (mit nativen Sessions, Harness-Details, Import)

Stand: Worktree `feature-zielarchitektur-umbau-tickets`, Commit `eb2136528`. Plan: `.scratch/architecture/specs/zielarchitektur.md` (A2, A4, A8, A9, A11, A23, A24, E75, E92, E99, E100, Abschnitt „Session-Kern“).

**Welche Verträge:** `sessions`, `native`, `newSession`, `harnessDetails` (Vertrag der Kern-Erweiterung, Route in `src/main/ipc/plugins/harness-details/`) und `outsideImport`.

**Abgleich mit der Zählung des Plans:** Der Plan nennt für „Sessions (mit Harness-Details, Import)“ 93 Anfragen, 5 Nachrichten und 12 Ereignisse, gezählt auf `3fb9eb609`. Das ergibt sich nur, wenn `accounts` (8 Anfragen, 1 Nachricht, 1 Ereignis) mitgezählt ist. Hier stehen die Konten nach dem Auftrag im Bereich Anbieter und Kosten (`b-anbieter-kosten.md`); ohne sie wären es 85 Anfragen und 4 Nachrichten. Seit der Zählung kam mit dem Stand von `main` eine Anfrage dazu (`native.acceptLogin`); darum sind es hier 86 Anfragen und 4 Nachrichten. `ollama` zählt der Plan zu Anbieter und Kosten, `cliCalls` und `recent` zu anderen Bereichen; sie stehen nicht hier.

**Wie gelesen:** Gelesen auf `7de569160`; während der Arbeit kam `origin/main` in den Branch, der Unterschied bis `eb2136528` ist am Diff von Vertrag und Routen nachgezogen (neu: `native.acceptLogin`; die Routen `native.ts` und `terminal.ts` änderten sonst nur Gründe und eine Prüfung beim Anhängen). Jeder Vertragseintrag und jede Route (`routes/sessions.ts`, `native.ts`, `new-session.ts`, `outside-import.ts`, `start-native.ts`, `plugins/harness-details/index.ts` und `storage.ts`) ist gelesen. Die Dienste dahinter nur an einzelnen Stellen: `open`, `discover`, `fork`, `close`, `deleteHistory` der nativen Sessions, `renameSession`, die Post (`grant`), `remoteShares`. Nur nach Name, Schema und Route, ohne Blick in den Dienst, sind eingeordnet: `native.files`, `inventory`, `folderFacts`, `automations`, `skills`, `folderFiles`, `folderSkills`, `folders`, `transferInfo`, `terminalSource`, `runtime`, `capabilities`, `changes`, `team`, `teamEvidence`, `gitStatus`, `review`, `verifyPreview`, `teamLaunch`, `changeFile`, `gitAction`, `saveHistory`, `harnessDetails.search`, `harnessDetails.turns`, `newSession.packageWorktree`, `newSession.provision` und alle Einträge von `outsideImport` außer `select` und `control`.

## Zahlen

90 aufrufbare Einträge (86 Anfragen, 4 Nachrichten); dazu 11 Ereignisse, die hier nur als Antwortform vorkommen. Die Zahlen sind aus den Tabellenzeilen gerechnet; ein Skript hat die Kennungen und die Art gegen die Vertragsdateien geprüft.

| Einordnung | Einträge |
| --- | --- |
| `lesend` | 38 |
| `schreibend` | 27 |
| `nur Mensch` | 6 |
| `fensterprivat` | 3 |
| `teilen` | 5 |
| `außerhalb` | 8 |
| `entfällt` | 1 |
| `offen` | 2 |
| **Summe** | **90** |

Je Vertragsdatei:

- `sessions` (`src/shared/contract/sessions.ts`): 9 Einträge (3 lesend, 2 schreibend, 2 fensterprivat, 1 teilen, 1 außerhalb)
- `native` (`src/shared/contract/native.ts`): 58 Einträge (26 lesend, 16 schreibend, 5 nur Mensch, 2 teilen, 7 außerhalb, 2 offen)
- `newSession` (`src/shared/contract/new-session.ts`): 11 Einträge (4 lesend, 5 schreibend, 1 fensterprivat, 1 entfällt)
- `harnessDetails` (`src/shared/contract/harness-details.ts`): 3 Einträge (2 lesend, 1 teilen)
- `outsideImport` (`src/shared/contract/outside-import.ts`): 9 Einträge (3 lesend, 4 schreibend, 1 nur Mensch, 1 teilen)

## Auf welche Operationen des Plans die Einträge fallen

| Operation des Plans | Heutige Einträge |
| --- | --- |
| `sessions.list` | `sessions.list`, `sessions.overviews`, `native.overview`, `native.list` |
| `sessions.get` | keiner; heute aus der Liste |
| `sessions.watch` | keiner als Aufruf; die Ereignisse `sessions.changed`, `sessions.overviews-changed`, `native.overview-changed` |
| `sessions.read` | `sessions.history`, `native.snapshot`, `native.compactions` (dazu `harnessDetails.turns` als Detail) |
| `sessions.start` | `newSession.start`, `native.open`, der fachliche Teil von `shell.startAgent`; mit Herkunft: `native.transfer`, `native.teamLaunch`; offen: `sessions.resume`, `native.resume` (F1) |
| `sessions.end` | der fachliche Teil von `sessions.stop`, `native.close` |
| `sessions.rename` | `sessions.rename`, `native.rename` |
| `sessions.send` | `native.start` |
| `sessions.steer` | `native.steer` |
| `sessions.interrupt` | `native.interrupt` |
| `sessions.timeline` | `native.replay`, die Anmeldung in `native.snapshot`, `native.unsubscribe` |
| `sessions.answer` | `native.answer` |

Für Terminal-Sessions gibt es heute keinen Eintrag für `send`, `steer`, `interrupt`, `timeline` und `answer`; das passt zum Plan (nur native Sessions, E92).

## Offene Einträge und Fragen

Einordnung `offen` (2 Einträge):

- **F3 · `native.openMemory`:** Der Eintrag öffnet eine Datei im Standardprogramm des Systems. Ist das `navigate` (ohne Fenster `no-window`) oder fensterprivat? **Empfehlung:** `navigate`. Die Liste des Fensterprivaten in A2 ist abschließend und nennt „im System öffnen“ nicht. Dieselbe Frage stellt sich in anderen Bereichen und sollte einmal für alle entschieden werden.
- **F4 · `native.automation`:** `save` und `run` richten wiederkehrende Läufe ohne Aufsicht ein. Zählt das wie das Einschalten des Autopiloten? **Empfehlung:** teilen. `save` und `run` nur Mensch, `pause` und `remove` schreibend mit `control`.

Fragen zu Einträgen, deren Einordnung steht:

- **F1 · `sessions.resume`, `native.resume`:** Fällt Fortsetzen auf `sessions.start`, oder wird es eine eigene Operation? Der Plan nennt keine (E75). **Empfehlung:** `sessions.start` mit der Kennung der fortzusetzenden Session als Argument.
- **F2 · `sessions.rename`:** Darf ein `minimap-agent` oder `external` eine Session umbenennen, die gerade in einem Terminal der App läuft? Die Route tippt dafür `/rename` ins Terminal, und E92 verbietet diesen Aufrufern jedes Schreiben in ein laufendes Terminal. **Empfehlung:** Der Name wird ein Feld des Registers (`SessionRecord.title`), geschrieben ohne Eingabe ins Terminal; das Tippen bleibt dem Fenster. Bis das Register steht, bekommt jeder andere Aufrufer für eine laufende Terminal-Session `not-owner`.
- **F5 · `native.preview`:** Zehn Aktionen in einem Eintrag, von lesend bis Freigabe. **Empfehlung:** vier Operationen: Zustand lesen (`status`, `poll`); Dev-Server starten und stoppen; Werkzeugschritt und `release`; Freigabe (`grant`, `revoke`, `allow`) nur Mensch. `capture` bleibt am Tab eines Fensters.
- **F6 · Eingaben mit `confirmed: true`** (`native.transfer`, `native.teamLaunch`, `native.gitAction`, dazu Teile von `native.automation` und `native.preview`): Heißt das Pflichtfeld „der Mensch hat bestätigt“, oder genügt es als ausdrückliche Bestätigung des Aufrufers? **Empfehlung:** Es genügt `control`, und das Feld bleibt Pflichtargument. Nur wo der Eintrag Rechte erteilt oder Läufe ohne Aufsicht einschaltet (F4, F5), bleibt er beim Menschen.
- **F7 · `native.deleteHistory`:** Der Eintrag löscht eine Session endgültig und steht nicht in der Liste des Plans. **Empfehlung:** außerhalb dieses Plans wie `archive`; später eine Operation `sessions.delete` mit `control`, zusammen mit `sessions.archive` entschieden.

## Hinweise

- **H1 · Entwürfe:** `native.saveDraft` und `native.saveTransfer` sind nach der Regel schreibend (gespeicherte Daten). Sie sind aber die ungesendete Eingabe des Menschen; der Plan lässt das Senden dem Entwurf weichen. `saveDraft` prüft die erwartete Fassung (`previous`); für `saveTransfer` habe ich einen solchen Schutz nicht gesehen. Als Operation sollte jeder der beiden ihn haben.
- **H2 · Bediener und Beobachter:** Je nativer Session bedient heute ein Fenster (`controls` in `routes/native.ts`); schreibt ein beobachtendes Fenster, kommt `busy`. Einige lesende Einträge (`mail`, `inventory`, `automations`, `skills`, `team`, `teamEvidence`, `transferInfo`) laufen durch dieselbe Sperre. Im Register wird daraus die Schreibreservierung (A24); Lesen sollte sie nicht brauchen.
- **H3 · Fachfremde Einträge:** `outsideImport.*` gehört fachlich zu Dateien, `native.remote` zu Remote Control, `native.connection`, `signIn`, `cancelSignIn`, `signOut`, `runtime` und `capabilities` zu Anbietern, `newSession.packageWorktree`, `provision` und `worktreeForm` zu Worktrees. Die Kennung im Katalog sollte dem Fach folgen.
- **H4 · `teilen` (5 Einträge):** `sessions.stop`, `native.mailCommand`, `native.preview`, `harnessDetails.storage`, `outsideImport.control`; die Teile stehen je Zeile.
- **H5 · `außerhalb` (8 Einträge):** `sessions.archive`, `native.archive`, `native.unarchive`, `native.fork`, `native.compact`, `native.compactAgain`, `native.compactionDone`, `native.deleteHistory`. Jeder bleibt bis auf Weiteres ein Fenstereintrag. Empfohlen sind später `sessions.archive` (mit Wiederherstellen), `sessions.fork`, `sessions.compact` und `sessions.delete`. Das Protokoll der Verdichtungen (`native.compactions`) liest nur und ist darum lesend eingeordnet.

## Vorschlag für den Schnitt in Tickets

Je Gruppe höchstens 15 Einträge. `SL` sind lesende, `SS` schreibende Gruppen; Einträge mit `teilen` stehen mit ihrem fachlichen Teil in einer Gruppe.

- **SL1 · Session-Kern lesen** (fällt auf `sessions.list`, `get`, `watch`, `read` und `timeline`), 8 Einträge: `sessions.list`, `sessions.history`, `sessions.overviews`, `native.overview`, `native.list`, `native.snapshot`, `native.replay`, `native.unsubscribe`
- **SL2 · Anbieter und Ordner für native Sessions lesen** (vor dem Start einer Session), 7 Einträge: `native.discover`, `native.connection`, `native.runtime`, `native.capabilities`, `native.folderFiles`, `native.folderSkills`, `native.folders`
- **SL3 · Details einer nativen Session lesen** (Seitenleisten und Reiter einer Session), 14 Einträge: `native.mail`, `native.files`, `native.inventory`, `native.folderFacts`, `native.automations`, `native.skills`, `native.transferInfo`, `native.terminalSource`, `native.compactions`, `native.changes`, `native.team`, `native.teamEvidence`, `native.gitStatus`, `native.review`
- **SL4 · Startdialog und Harness-Details lesen**, 6 Einträge: `newSession.choices`, `newSession.worktreeForm`, `newSession.folders`, `newSession.claudeDefaults`, `harnessDetails.search`, `harnessDetails.turns`
- **SL5 · Import von außen lesen** (gehört fachlich zu Dateien), 3 Einträge: `outsideImport.progress`, `outsideImport.state`, `outsideImport.page`
- **SS1 · Session-Kern schreiben** (fällt auf `sessions.start`, `end`, `rename`; dazu der fachliche Teil von `shell.startAgent`), 9 Einträge: `sessions.resume`, `sessions.stop`, `sessions.rename`, `native.rename`, `native.open`, `native.resume`, `native.close`, `newSession.start`, `newSession.cancel`
- **SS2 · Harness: senden, lenken, unterbrechen, antworten** (fällt auf `sessions.send`, `steer`, `interrupt`, `answer`; kommt mit Harness, Teil 1), 4 Einträge: `native.start`, `native.steer`, `native.interrupt`, `native.answer`
- **SS3 · Unter-Sessions, Übergabe, Post, Vorschau** (starten weitere Sessions oder Läufe), 5 Einträge: `native.mailCommand`, `native.verifyPreview`, `native.preview`, `native.transfer`, `native.teamLaunch`
- **SS4 · Arbeitsordner, Entwürfe und Protokolle einer Session** (Dateien, Git, Worktree, Entwürfe, Aufbewahrung), 9 Einträge: `native.saveTransfer`, `native.saveDraft`, `native.saveHistory`, `native.changeFile`, `native.gitAction`, `newSession.packageWorktree`, `newSession.provision`, `newSession.resetChoices`, `harnessDetails.storage`
- **SS5 · Import von außen schreiben** (gehört fachlich zu Dateien), 5 Einträge: `outsideImport.scan`, `outsideImport.start`, `outsideImport.control`, `outsideImport.saveProfile`, `outsideImport.budget`

Nicht in einer Gruppe: die 6 Einträge nur für den Menschen (`native.remote`, `native.signIn`, `native.cancelSignIn`, `native.signOut`, `native.acceptLogin`, `outsideImport.select`), die 2 offenen, die 8 außerhalb, die 3 fensterprivaten und `newSession.form`. Für sie reicht ein Ticket „Einordnung bestätigen und Merkmal setzen“.

## Tabelle

Abkürzungen in der Tabelle:

- **Art:** A = Anfrage, N = Nachricht.
- **U:F:** Der Eintrag nimmt die Umgebung vom rufenden Fenster (`registry.environmentOf`). Als Operation braucht er sie als Argument oder aus der Bindung des Aufrufers. **U:–:** Er braucht keine Umgebung.
- **G:** ob die Antwort Geheimnisse tragen kann. `nein`; `Inhalt` (Text aus Transkript, Diff, Stand oder Ausgabe, der Eingefügtes enthalten kann, aber keine Schlüssel von Minimap); sonst ausgeschrieben.
- **Stufe `owner`:** nur das Fenster (A23). **`–`:** keine Operation.
- **Einordnung `teilen`:** Der Eintrag bündelt Teile verschiedener Einordnung; die Teile stehen in der Bemerkung.
- **Antwortform „Ergebnis (danach `…`)“:** Die Antwort kommt als Ergebnis; das genannte Ereignis ist nur das Signal an Beobachter, neu zu lesen. **„Strom (Ende von `…`)“:** Der Eintrag bestellt einen Strom ab.
- **Ticket:** die Gruppe aus dem Abschnitt „Vorschlag für den Schnitt in Tickets“.

### `sessions` (9)

| Kennung | Art | Zweck | Einordnung | Stufe | Antwortform | Bemerkung | Ticket |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `sessions.list` | A | Sessions der Umgebung auflisten | `lesend` | see | Ergebnis + Strom (`sessions.changed`) | U:F · G:nein · → `sessions.list`; das Ereignis → `sessions.watch`. Heute ohne Filter und Cursor, der Plan verlangt beides. | SL1 |
| `sessions.history` | A | Verlauf einer Session aus dem Transkript lesen | `lesend` | see | Ergebnis | U:F (nur Sessions dieser Umgebung) · G:Inhalt · → `sessions.read`. | SL1 |
| `sessions.overviews` | A | Anzahl und Status je zuletzt geöffneter Umgebung | `lesend` | see | Ergebnis + Strom (`sessions.overviews-changed`) | U:– (alle zuletzt geöffneten Ordner, also das Profil) · G:nein · → `sessions.list` über mehrere Ordner; für andere Aufrufer nur die Ordner, in denen sie `view` haben. | SL1 |
| `sessions.resume` | A | Setzt eine nirgends laufende Session fort | `schreibend` | control | Ergebnis | U:F · G:nein · Zuordnung offen (Frage F1): nicht in der Liste des Plans. Das Anhängen danach (`terminal.attach`) bleibt beim Fenster; das Ergebnis `elsewhere` meint ein anderes Fenster. | SS1 |
| `sessions.stop` | A | Beendet eine Session, fragt bei laufender nach | `teilen` | control (Teil Beenden) | Ergebnis + Strom (`sessions.progress`; Rückfrage `sessions.stop-question`) | U:F (läuft über das rufende Fenster, `quit.stopFromWindow`) · G:nein · Teil 1 → `sessions.end` (schreibend), mit einem Argument „auch eine laufende beenden“ statt der Rückfrage. Teil 2: Rückfrage und `sessions.answerStop` bleiben fensterprivat. `requestId` und `title` liefert das Fenster. | SS1 |
| `sessions.answerStop` | N | Antwort auf die Rückfrage vor dem Beenden | `fensterprivat` | – | – | Dialog: Der Hauptprozess fragt (`sessions.stop-question`), das Fenster antwortet. | – |
| `sessions.rename` | A | Benennt eine Session um | `schreibend` | control | Ergebnis | U:F · G:nein · → `sessions.rename`. Läuft die Session in einem Terminal der App, tippt die Route `/rename` hinein (`typeRename`, `src/main/rename/index.ts`), sonst geht es über das Agent SDK. Das berührt E92 (Frage F2). | SS1 |
| `sessions.archive` | A | Archiviert eine Session über das Agent SDK | `außerhalb` | – (als Operation: control) | Ergebnis | U:F · G:nein · E75. Empfehlung: später eine Operation `sessions.archive` für beide Arten, zusammen mit `native.archive` und `native.unarchive`; bis dahin bleibt der Fenstereintrag. | – |
| `sessions.showMenu` | N | Zeigt das Rechtsklick-Menü einer Kachel | `fensterprivat` | – | – (Wahl als `sessions.menu-chosen`) | Menü. | – |

### `native` (58)

| Kennung | Art | Zweck | Einordnung | Stufe | Antwortform | Bemerkung | Ticket |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `native.remote` | A | Remote Control schalten, Geräte koppeln und verwalten | `nur Mensch` | owner | Ergebnis | U:– (gilt für die App, kein Ordner) · G:ja: Adresse, Einmalcode der Kopplung, Fingerabdruck des Zertifikats · Fünf Befehle in einem Eintrag (`enabled`, `forget`, `invite`, `device` mit `control`, `inspect`). Auch das Lesen (`inspect`) liefert den Code und bleibt darum beim Besitzer. Gehört fachlich zu Remote Control, nicht zu Sessions. | – |
| `native.mail` | A | Post einer Session an andere Sessions lesen | `lesend` | see | Ergebnis + Strom (`native.mail-changed`) | U:F · G:Inhalt · Ein nur beobachtendes Fenster bekommt `busy`; das Ereignis geht nur an das bedienende Fenster. | SL3 |
| `native.mailCommand` | A | Post senden, Zustellung steuern, Senderecht erteilen oder widerrufen | `teilen` | je Teil | Ergebnis | U:F · G:Inhalt · `send`, `cancel`, `retry`, `resume`, `summarize`: schreibend mit `control` (`send` kann neue Sessions anlegen, Ziel `kind: new`). `grant` und `revoke`: nur Mensch; sie erteilen oder entziehen einer Session das Recht, an Sessions zu senden und neue zu starten (`spawn`). Heute nur für das bedienende Fenster. | SS3 |
| `native.verifyPreview` | A | Startet einen unabhängigen Prüflauf gegen die Vorschau | `schreibend` | control | Ergebnis | U:F · G:nein · Braucht den Browser-Tab eines Fensters und dessen Freigabe (`grantId`); ohne Fenster `no-window`. Startet einen Lauf zum Modell (A6: unabhängige Prüfung). | SS3 |
| `native.preview` | A | Vorschau einer Session: Dev-Server, Browser-Freigabe, Werkzeugschritte | `teilen` | je Teil | Ergebnis | U:F · G:Inhalt (Ausgabe des Dev-Servers, Konsole, Bild) · Zehn Aktionen in einem Eintrag. `status`, `poll`: lesend. `start` (verlangt `confirmed: true`), `stop`, `release`, `step`: schreibend. `grant`, `revoke`, `allow`: nur Mensch (geben dem Agenten einen Browser-Tab oder eine Herkunft frei). `capture`: braucht den Tab eines Fensters (`no-window`). Frage F5. | SS3 |
| `native.discover` | A | Verlauf des Kontos beim Anbieter durchsuchen | `lesend` | see | Ergebnis | U:F · G:Inhalt (Titel und Auszüge anderer Threads des Kontos) · Die Richtlinie des Ordners wird geprüft (`permission-required`). | SL2 |
| `native.connection` | A | Verbindungs- und Anmeldezustand eines Anbieters | `lesend` | see | Ergebnis | U:F (nur für die Richtlinie des Ordners) · G:nein (Kontokennung, kein Token) · Gehört fachlich zu Anbietern. | SL2 |
| `native.signIn` | A | Meldet bei einem Anbieter an | `nur Mensch` | owner | Ergebnis | U:F · G:nein · Anmeldedaten. Höchstens eine Anmeldung zugleich, gebunden an den Bereich des rufenden Fensters; nicht für Claude-Konten (`managesLogin`). | – |
| `native.cancelSignIn` | A | Bricht die laufende Anmeldung ab | `nur Mensch` | owner | Ergebnis | U:F · G:nein · Gehört zur Anmeldung desselben Fensters. | – |
| `native.signOut` | A | Meldet bei einem Anbieter ab | `nur Mensch` | owner | Ergebnis | U:F · G:nein · `busy`, solange Sessions des Anbieters laufen; entzieht die Post-Rechte des Anbieters. | – |
| `native.runtime` | A | Laufzeitbericht eines Anbieters | `lesend` | see | Ergebnis | U:F · G:nein | SL2 |
| `native.capabilities` | A | Fähigkeiten und erlaubte Optionen eines Anbieters | `lesend` | see | Ergebnis | U:F · G:nein · Gefiltert nach der Richtlinie des Ordners (`permittedOptions`). | SL2 |
| `native.overview` | A | Native Sessions der Umgebung als Liste | `lesend` | see | Ergebnis + Strom (`native.overview-changed`) | U:F · G:nein · → `sessions.list` und `sessions.watch`. Der Aufruf meldet das Fenster zugleich für das Ereignis an. | SL1 |
| `native.rename` | A | Benennt eine native Session um | `schreibend` | control | Ergebnis | U:F · G:nein · → `sessions.rename`. Nur im Register, kein Terminal. | SS1 |
| `native.files` | A | Dateien des Arbeitsordners einer Session | `lesend` | see | Ergebnis | U:F · G:nein | SL3 |
| `native.inventory` | A | Inventar einer Session: Werkzeuge, MCP-Server, Skills, Regeln | `lesend` | see | Ergebnis | U:F · G:nein (nur Bezeichner; das Schema weist Muster von Schlüsseln ab) · Ein beobachtendes Fenster bekommt `busy`. | SL3 |
| `native.folderFacts` | A | Repository und Gedächtnis des Arbeitsordners | `lesend` | see | Ergebnis | U:F · G:Inhalt (Gedächtnis des Anbieters) | SL3 |
| `native.openMemory` | A | Öffnet das Gedächtnis des Anbieters im Standardprogramm | `offen` | (Empfehlung: see) | Ergebnis | U:F · G:nein · Liest und schreibt nichts, öffnet ein Programm des Systems. Frage F3. | – |
| `native.automations` | A | Automationen einer Session lesen | `lesend` | see | Ergebnis | U:F · G:nein · Ein beobachtendes Fenster bekommt `busy`. | SL3 |
| `native.automation` | A | Automation speichern, jetzt ausführen, pausieren oder entfernen | `offen` | (Empfehlung: je Teil) | Ergebnis + Strom (`native.automation-notice`) | U:F · G:nein · `save` und `run` verlangen `confirmed: true` und richten wiederkehrende Läufe ohne Aufsicht ein. Frage F4. | – |
| `native.skills` | A | Skills einer Session | `lesend` | see | Ergebnis | U:F · G:nein | SL3 |
| `native.folderFiles` | A | Dateien im Ordner der Umgebung vor dem Start | `lesend` | see | Ergebnis | U:F · G:nein | SL2 |
| `native.folderSkills` | A | Skills des Projekts vor dem Start | `lesend` | see | Ergebnis | U:F · G:nein | SL2 |
| `native.list` | A | Native Sessions der Umgebung mit Zustand | `lesend` | see | Ergebnis | U:F · G:nein · → `sessions.list`; dieselben Sessions wie `native.overview` in anderer Form, im Katalog ein Eintrag. | SL1 |
| `native.folders` | A | Arbeitsordner der Umgebung für native Sessions | `lesend` | see | Ergebnis | U:F · G:nein | SL2 |
| `native.open` | A | Legt eine neue native Session an | `schreibend` | control | Ergebnis | U:F · G:nein · → `sessions.start` (Art `native`); der erste Auftrag folgt mit `native.start`. Anbieter und Arbeitsordner sind Argumente. | SS1 |
| `native.saveTransfer` | A | Merkt den Entwurf einer Übergabe | `schreibend` | control | Ergebnis | U:F · G:Inhalt · Entwurf des Menschen, gespeichert an der Session; heute nur für das bedienende Fenster. Hinweis H1. | SS4 |
| `native.transfer` | A | Übergibt an eine neue native oder Terminal-Session | `schreibend` | control | Ergebnis | U:F · G:Inhalt · → `sessions.start` mit Herkunft (`origin.parent`). Verlangt `confirmed: true` (Frage F6). Das Ziel `terminal` öffnet das Terminal im rufenden Fenster (`launchTransfer(page)`); ohne Fenster braucht es den Start aus E100. | SS3 |
| `native.transferInfo` | A | Verknüpfungen und offene Übergabe einer Session | `lesend` | see | Ergebnis | U:F · G:Inhalt (Text des Entwurfs) | SL3 |
| `native.terminalSource` | A | Quelle eines Übergabe-Terminals | `lesend` | see | Ergebnis | U:F · G:nein | SL3 |
| `native.fork` | A | Zweigt ab einem Auftrag eine neue Session ab | `außerhalb` | – (als Operation: control) | Ergebnis | U:F · G:nein · E75. Empfehlung: später eine Operation `sessions.fork` (nur nativ); bis dahin Fenstereintrag. | – |
| `native.resume` | A | Setzt eine beendete native Session fort | `schreibend` | control | Ergebnis | U:F · G:nein · Zuordnung offen (Frage F1), wie `sessions.resume`. | SS1 |
| `native.acceptLogin` | A | Setzt mit der jetzt geltenden Anmeldung des Kontos fort | `nur Mensch` | owner | Ergebnis | U:F · G:nein · Wechselt die Kontokennung der Session (`acceptChangedLogin`, `src/main/sessions/native-access.ts`) und setzt dann fort. Kommentar an der Route: „Nur dieser Klick bestätigt eine geänderte Anmeldung; kein Lauf ohne Nutzer ruft ihn.“ Neu seit der Zählung des Plans. | – |
| `native.start` | A | Sendet einen Auftrag in eine native Session | `schreibend` | control | Ergebnis + Strom (`native.updated`, `native.resynced`) | U:F · G:Inhalt · → `sessions.send`. Arbeitsordner, Konto und Thread bestimmt der Hauptprozess. `planAction` entscheidet einen Plan mit; der Verweis „Bild“ braucht ein Fenster. Ein beobachtendes Fenster bekommt `busy` (heutige Form von A24). | SS2 |
| `native.steer` | A | Lenkt einen laufenden Lauf mit einer neuen Nachricht | `schreibend` | control | Ergebnis | U:F · G:Inhalt · → `sessions.steer`; `runId` ist die erwartete Lauf-Kennung. | SS2 |
| `native.saveDraft` | A | Speichert den Entwurf des Composers | `schreibend` | control | Ergebnis | U:F · G:Inhalt · Geschützt durch die erwartete Fassung (`previous`, sonst `busy`). Hinweis H1. | SS4 |
| `native.saveHistory` | A | Schreibt den Verlauf der Umgebung erneut auf die Platte | `schreibend` | control | Ergebnis | U:F · G:nein · Wiederholt nur ein gescheitertes Speichern (`flushHistory`). Empfehlung: kein eigener Katalogeintrag, wenn der Kern das Speichern selbst wiederholt. | SS4 |
| `native.interrupt` | A | Unterbricht einen laufenden Lauf | `schreibend` | control | Ergebnis | U:F · G:nein · → `sessions.interrupt`. | SS2 |
| `native.compact` | A | Verdichtet den Verlauf einer Session | `außerhalb` | – (als Operation: control) | Ergebnis | U:F · G:Inhalt (Protokoll) · E75. Empfehlung: später eine Operation `sessions.compact`; `compactAgain` und `compactionDone` als Argumente derselben. Das Protokoll (`native.compactions`) ist lesend. | – |
| `native.compactAgain` | A | Fordert die Verdichtung nach unklarem Ausgang erneut an | `außerhalb` | – (als Operation: control) | Ergebnis | U:F · G:Inhalt · E75, gehört zu `native.compact`. | – |
| `native.compactionDone` | A | Markiert eine unklare Verdichtung als erledigt | `außerhalb` | – (als Operation: control) | Ergebnis | U:F · G:Inhalt · E75, gehört zu `native.compact`. | – |
| `native.compactions` | A | Protokoll der Verdichtungen lesen | `lesend` | see | Ergebnis | U:F · G:Inhalt · → `sessions.read`: Liest nur und ändert nichts; das Verdichten selbst bleibt außerhalb (E75). Empfehlung: das Protokoll im Verlauf von `sessions.read` zeigen, kein eigener Eintrag. | SL3 |
| `native.answer` | A | Beantwortet eine Freigabe oder Rückfrage eines Laufs | `schreibend` | control, nie `minimap-agent` (E99) | Ergebnis | U:F · G:Inhalt (Text einer Antwort) · → `sessions.answer`. `approve-session` erteilt eine Erlaubnis für die ganze Session; der Hauptprozess hält sie. | SS2 |
| `native.close` | A | Beendet eine native Session | `schreibend` | control | Ergebnis | U:F · G:nein · → `sessions.end`. Bei laufendem Lauf `busy`. | SS1 |
| `native.deleteHistory` | A | Löscht eine native Session samt Verlauf endgültig | `außerhalb` | – (als Operation: control) | Ergebnis | U:F · G:nein · Nicht in der Liste des Plans, in der Art wie `archive` (E75). Frage F7. | – |
| `native.archive` | A | Archiviert eine beendete native Session | `außerhalb` | – (als Operation: control) | Ergebnis | U:F · G:nein · E75. Empfehlung wie bei `sessions.archive`. | – |
| `native.unarchive` | A | Stellt eine archivierte native Session wieder her | `außerhalb` | – (als Operation: control) | Ergebnis | U:F · G:nein · E75. Empfehlung wie bei `sessions.archive`. | – |
| `native.changes` | A | Änderungen eines Auftrags, der Session oder des Worktrees | `lesend` | see | Ergebnis | U:F · G:Inhalt (Diff) | SL3 |
| `native.team` | A | Unter-Sessions einer Session (Aufgaben, Prüfungen) | `lesend` | see | Ergebnis | U:F · G:Inhalt · Ein beobachtendes Fenster bekommt `busy`. | SL3 |
| `native.teamEvidence` | A | Belege aus Änderungen und Prüfungen für eine Unter-Session | `lesend` | see | Ergebnis | U:F · G:Inhalt | SL3 |
| `native.teamLaunch` | A | Startet eine Unter-Session für Aufgabe oder Prüfung | `schreibend` | control | Ergebnis | U:F · G:Inhalt · → `sessions.start` mit `origin.parent`, dann `sessions.send`. Verlangt `confirmed: true` (Frage F6). Heute nur für das bedienende Fenster. | SS3 |
| `native.changeFile` | A | Datei oder Abschnitt vormerken, zurücknehmen oder verwerfen | `schreibend` | control | Ergebnis | U:F · G:nein · Aktionen `stage`, `unstage`, `revert` an einer Datei des Arbeitsordners (Git); nicht das `revert` einer Session aus E75. | SS4 |
| `native.gitStatus` | A | Git-Stand des Arbeitsordners einer Session | `lesend` | see | Ergebnis | U:F · G:nein | SL3 |
| `native.gitAction` | A | Commit, Push, Pull Request oder Rückmeldung aus der Session | `schreibend` | control | Ergebnis | U:F · G:nein · Jede Aktion verlangt `confirmed: true` (Frage F6); `push` und `create` wirken nach außen. | SS4 |
| `native.review` | A | Datei mit Diff zu einem Stand der Session lesen | `lesend` | see | Ergebnis | U:F · G:Inhalt | SL3 |
| `native.snapshot` | A | Stand und Verlauf einer nativen Session, mit Anmeldung | `lesend` | see | Ergebnis + Strom (`native.updated`, `native.resynced`) | U:F · G:Inhalt; dazu `grants` (Erlaubnisse der Session, keine Tokens) und der Entwurf · → `sessions.read` und `sessions.timeline`. Das erste Fenster wird Bediener, jedes weitere Beobachter (`observing`). | SL1 |
| `native.replay` | A | Ereignisse nach einer Sequenz nachholen, mit Anmeldung | `lesend` | see | Ergebnis + Strom (`native.updated`, `native.resynced`) | U:F · G:Inhalt · → `sessions.timeline` (Strom mit Wiedergabe). | SL1 |
| `native.unsubscribe` | N | Beendet die Anmeldung an eine Session | `lesend` | see | Strom (Ende von `native.updated`) | Kein eigener Katalogeintrag: Das Abbestellen gehört zur Operationsart Strom (`sessions.timeline`). | SL1 |

### `newSession` (11)

| Kennung | Art | Zweck | Einordnung | Stufe | Antwortform | Bemerkung | Ticket |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `newSession.packageWorktree` | A | Legt einen Worktree ohne Session an | `schreibend` | control | Ergebnis | U:F · G:nein · Gehört fachlich zu Worktrees (Git). | SS4 |
| `newSession.provision` | A | Legt den Worktree für einen neuen Chat an | `schreibend` | control | Ergebnis | U:F · G:nein · Abbrechbar über `newSession.cancel` mit der `requestId` des Fensters; geprüft gegen die Richtlinie (`chatAllowed`). | SS4 |
| `newSession.start` | A | Startet eine neue Session, aus Dialog oder Schnellstart | `schreibend` | control | Ergebnis + Strom (`sessions.progress`; beim Start im Terminal des Fensters auch `terminal.opened`, `terminal.data`, `terminal.exit`) | U:F · G:nein · → `sessions.start` (Terminal-Session mit erstem Prompt, E100). Ohne `request` gelten die gemerkten Werte; mit `request` merkt sich die App die Wahl. Der Zweig `terminal` mit `connection` (Start in einem Terminal des Fensters) bleibt beim Fenster. | SS1 |
| `newSession.form` | A | Womit der Dialog „Neue Session“ beginnt | `entfällt` | – | Ergebnis | Doppelt zu `newSession.choices`: Die Route liefert nur `choices: await startChoices(…)` (`src/main/ipc/routes/new-session.ts`, Handler `form`) und verwirft dabei den Zwischenspeicher der Shell-Variablen. Für den Katalog kein eigener Eintrag; der Fenstereintrag kann bleiben. | – |
| `newSession.choices` | A | Gemerkte Wahl für den Schnellstart | `lesend` | see | Ergebnis + Strom (`new-session.choices-changed`) | U:F · G:nein | SL4 |
| `newSession.resetChoices` | A | Vergisst die gemerkte Wahl | `schreibend` | control | Ergebnis | U:F · G:nein | SS4 |
| `newSession.worktreeForm` | A | Angaben zur Wahl eines Worktrees: Basis, Namen, Zustand | `lesend` | see | Ergebnis | U:F · G:nein | SL4 |
| `newSession.folders` | A | Wählbare Startordner der Umgebung | `lesend` | see | Ergebnis | U:F · G:nein | SL4 |
| `newSession.claudeDefaults` | A | Vorgaben der Claude-Einstellungen für einen Startordner | `lesend` | see | Ergebnis | U:F · G:nein (liest Variablen der Login-Shell, gibt nur Modell, Effort und Rechtemodus zurück) | SL4 |
| `newSession.cancel` | A | Bricht einen laufenden Start ab | `schreibend` | control | Ergebnis | U:F · G:nein · Hängt an der `requestId` des rufenden Fensters. Empfehlung: kein eigener Katalogeintrag; der Abbruch gehört zum Aufruf von `sessions.start`. | SS1 |
| `newSession.closeTerminal` | N | Fenster zeigt das Start-Terminal nicht mehr | `fensterprivat` | – | – | Terminal der Fläche. | – |

### `harnessDetails` (3)

| Kennung | Art | Zweck | Einordnung | Stufe | Antwortform | Bemerkung | Ticket |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `harnessDetails.storage` | A | Platz der Lauf-Protokolle ansehen und freigeben | `teilen` | je Teil | Ergebnis | U:F · G:nein · Mit `confirm: null` nur die Vorschau (lesend, `see`). Mit `confirm` löscht die Route Protokolle und schreibt die Einstellung `harnessRules` (schreibend). Die Einstellung liegt im Profil; dieser Teil gehört zu `settings.set` (A14) und zur Regel für Wirkung auf das Profil (A11). | SS4 |
| `harnessDetails.search` | A | Turns der Sessions durchsuchen | `lesend` | see | Ergebnis | U:F · G:Inhalt | SL4 |
| `harnessDetails.turns` | A | Turns einer Session mit Belegen lesen | `lesend` | see | Ergebnis | U:F · G:Inhalt · Überschneidet sich mit `sessions.read` und `sessions.timeline`. | SL4 |

### `outsideImport` (9)

| Kennung | Art | Zweck | Einordnung | Stufe | Antwortform | Bemerkung | Ticket |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `outsideImport.progress` | A | Fortschritt eines Imports | `lesend` | see | Ergebnis | U:F · G:nein | SL5 |
| `outsideImport.state` | A | Läufe und Profile des Imports | `lesend` | see | Ergebnis | U:F · G:nein (Pfade der Quellen) | SL5 |
| `outsideImport.select` | A | Quellen außerhalb der Umgebung wählen und freigeben | `nur Mensch` | owner | Ergebnis | U:F · G:nein; das `token` trägt die Erteilung für die Quellen und gilt nur im Bereich des Fensters · Öffnet den Dateidialog oder fragt mit einer Meldung nach; erteilt Zugriff auf Pfade außerhalb der Umgebung. | – |
| `outsideImport.scan` | A | Durchsucht die freigegebenen Quellen | `schreibend` | control | Ergebnis | U:F · G:nein · Startet einen Suchlauf; hängt am `token` aus `select` und damit am Fenster. | SS5 |
| `outsideImport.page` | A | Seite der gefundenen Einträge | `lesend` | see | Ergebnis | U:F · G:nein | SL5 |
| `outsideImport.start` | A | Kopiert die gewählten Einträge in die Umgebung | `schreibend` | control | Ergebnis | U:F · G:nein | SS5 |
| `outsideImport.control` | A | Import abbrechen, fortsetzen, rückgängig machen, verwerfen | `teilen` | je Teil | Ergebnis | U:F · G:nein · `cancel`, `undo`, `discard`, `removeProfile`: schreibend (`control`). `resume` fragt mit einer Meldung nach und erteilt die Quellen neu: nur Mensch. | SS5 |
| `outsideImport.saveProfile` | A | Speichert ein Import-Profil | `schreibend` | control | Ergebnis | U:F · G:nein · Ein Profil mit `global: true` gilt für alle Ordner (Wirkung auf das Profil, A11). | SS5 |
| `outsideImport.budget` | A | Setzt die Obergrenze des Imports in Bytes | `schreibend` | control | Ergebnis | U:F · G:nein | SS5 |
