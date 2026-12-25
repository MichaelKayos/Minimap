# Einordnung des Fenstervertrags: Git samt Worktrees und Pull Requests

Stand: `eb2136528` (Worktree `feature-zielarchitektur-umbau-tickets`), 24. Dezember 2026; bis `94bcb55c0` hat sich unter `src/` nichts geändert. Die Einträge sind aus `contract` (`src/shared/contract/index.ts`) in Node geladen und gezählt; die Zahlen stimmen mit der Zeile „Git (mit Worktrees, Pull Requests)“ im Plan überein (45 Anfragen, 6 Nachrichten, 11 Ereignisse). Ereignisse stehen nicht in der Tabelle, sondern in der Antwortform des Eintrags, zu dem sie gehören. Die Kern-Erweiterungen `git-control-center` und `github-control-center` haben keinen eigenen Vertrag.

## Vertragsdateien, Routen und wer sie registriert

| Bereich im Vertrag | Vertragsdatei | Route | registriert von | Anfragen | Nachrichten | Ereignisse |
| --- | --- | --- | --- | --- | --- | --- |
| `git` | `git.ts` | `plugins/git/routes/git.ts` | Kern-Erweiterung `git` | 14 | 3 | 6 |
| `gitActions` | `git-actions.ts` | `plugins/git/routes/git-actions.ts` | Kern-Erweiterung `git` | 7 | 3 | 5 |
| `gitBar` | `git-bar.ts` | `plugins/git/routes/git-bar.ts` | Kern-Erweiterung `git` | 10 | 0 | 0 |
| `worktrees` | `worktrees.ts` | `routes/worktrees.ts` | Kern-Erweiterung `worktrees` | 8 | 0 | 0 |
| `pullRequests` | `pull-requests.ts` | `plugins/pull-requests/index.ts` | Kern-Erweiterung `pull-requests` | 6 | 0 | 0 |
| **Summe** | | | | **45** | **6** | **11** |

## Zusammenfassung

### Zahl der Einträge je Einordnung

| Einordnung | Einträge |
| --- | --- |
| lesend | 28 |
| schreibend | 15 |
| nur Mensch | 1 |
| navigate | 1 |
| fensterprivat | 3 |
| offen | 3 |
| **aufrufbar gesamt** | **51** |

Die offenen Zeilen sind entschieden; den Ausgang je Zeile nennt der Nachtrag am Ende.

- **Vergleich mit dem Plan** (45 fachlich, 4 fensterprivat, 2 unklar): Hier werden 45 Einträge eine Operation (28 lesend, 15 schreibend, 1 nur Mensch, 1 navigate), 3 bleiben fensterprivat, 3 sind offen. Der Plan zählt nur und nennt seine Einträge nicht einzeln; ein Abgleich je Eintrag ist darum nicht möglich.
- **Kein Eintrag ist tot.** Jede Kennung hat einen Treffer unter `src/renderer` oder `src/shared/plugins` (Textsuche je Kennung; ein Treffer ist kein Beweis für einen Aufruf, aber kein Eintrag blieb ohne).
- **Kein Eintrag nimmt die Umgebung als Argument.** Alle 51 lesen sie vom rufenden Fenster (`registry.environmentOf(sender)`). Die Worktree-Einträge nehmen dazu den Pfad eines Worktrees und prüfen ihn gegen die Liste, die der Hauptprozess für diese Umgebung kennt.
- **Alle fünf Bereiche registriert eine Kern-Erweiterung** (`git`: `git`, `gitActions`, `gitBar`; `worktrees`: `worktrees`; `pull-requests`: `pullRequests`). Abgeschaltet enden ihre Routen. Die Kanäle von `worktrees` heißen weiter `git.…` (die Tabelle nennt den Kanal).
- **Sessions:** Keine Route startet eine. `worktrees.cleanUp` und `worktrees.removeWorktree` **beenden** die Sessions aus `end`. `pullRequests.change` weckt den Autopiloten. `gitActions.suggestCommit` startet einen Lauf zum Modell ohne Session.
- **Wie gelesen:** Vertrag und Routen-Handler aller 51 Einträge sind gelesen. Die Dienste dahinter (`src/main/git/`, `src/main/pull-requests/`) nur für die Zustimmung zur Vorbereitung (`prepare-worktree.ts`, `prepare-again.ts`) und den Einstieg von `personal`. Die Arten von `pullRequests.change` und `gitActions.run` sind nur nach Name und Schema gelesen.

### Offen: Fragen und Empfehlungen

- **O1 · `git.openWorktreeFile`, `worktrees.openFolder`** (dieselbe Frage in Board und Dateien). Frage: Ist „mit dem Programm des Systems öffnen“ und „im Dateimanager zeigen“ eine Operation? Die Regeln nennen es nicht: kein Dialog, kein Slot, aber eine Wirkung nur auf dem Bildschirm des Menschen. **Empfehlung:** fensterprivat (wird keine Operation). Den Pfad eines Worktrees liefert der Strom der Worktrees ohnehin.
- **O2 · `git.prepareWorktree`.** Frage: Mit `approved` gibt der Aufruf die Befehle der Einrichtung frei, merkt sich das für den Ordner und führt sie aus; ohne `approved` kopiert er Dateien und führt nur schon zugelassene Befehle aus. Nach der Regel „gibt eine Einrichtung frei“ wäre der ganze Eintrag nur für den Menschen; dann könnte kein Agent einen Worktree vorbereiten. **Empfehlung:** teilen. `git.approveSetup` (nur Mensch, Gegenstück zu `git.revokeSetupApproval`) nimmt die Liste der Befehle; `git.prepareWorktree` wird schreibend mit `control`, verliert das Feld `approved` und antwortet ohne Zustimmung wie heute mit `approval`.

### Weitere Punkte für die Tickets (nicht als offen gezählt)

- **Stufe für `navigate`:** A11 nennt für diese Wirkung keine Stufe, und im Katalog trägt sie heute keine Operation (`view.windows`, `view.show` und `view.capture` sind `read`). Vorschlag hier: `control`, weil der Eintrag ändert, was der Mensch in seinem Fenster sieht; die Alternative ist `see`. Eine Entscheidung für alle Bereiche. Betrifft `git.showWorktreeFile`.
- **`pullRequests.change` teilen.** Ein Eintrag trägt rund 20 Arten. Für den Katalog mindestens drei Operationen: Pflege im Projekt (Stufe, Notizen, Reihenfolge, Verknüpfung, Zuweisung), Abgleich (`sync`) und was nach außen wirkt (`push`, `publish`, `merge`, `approve`). Ob `approve` und `merge` dem Menschen vorbehalten bleiben (A23), steht nicht im Plan; nach den Regeln sind sie schreibend. Erst mit getrennten Operationen lässt sich das Merkmal je Wirkung setzen.
- **`gitActions.run` und was nach außen wirkt:** `push`, `force-push`, `delete-remote-branch` und das Veröffentlichen eines Tags stehen heute hinter einer Rückfrage an das Fenster (`gitActions.question`). Im Katalog braucht die Operation dafür einen geschlossenen Grund (`confirm`) und ein Argument, mit dem der Aufrufer bestätigt.
- **Tiefe Bindung an ein Fenster**, die vor dem Umzug zu lösen ist: (1) `gitActions.run`, `cancel`, `suggestCommit`, `cancelSuggest`, `input`, `resize`: Läufe hängen an `pageId` und `requestId` und enden mit dem Fenster. (2) `git.prepareWorktree` und `cancelPreparation`: ebenso an `requestId` je Fenster. (3) Die drei Wächter (`watchBranch`, `watchCheckout`, `watchWorktrees`) leben je Fenster. (4) `git.worktreeDiff` und `worktrees.worktreeCommit` nehmen nur Pfade und Hashes, die der Hauptprozess dem Fenster vorher nannte.
- **Antwort nur als Ereignis:** `watchBranch` → `branch`, `watchCheckout` → `checkout`, `watchWorktrees` → `worktrees` und `worktreeSupport`. Ergebnis und Strom: `gitActions.run`, `git.prepareWorktree`.
- **Gemischte Einträge** sind nach ihrer stärksten Wirkung eingeordnet: `pullRequests.workflows`, `pullRequests.change`, `git.saveFileReview`.

### Vorschlag für den Schnitt in Tickets

Sechs Gruppen, keine über 15 Operationen. G1 ist ohne Vorarbeit umziehbar. G2 braucht Ströme im Katalog. G3 setzt voraus, dass ein Git-Lauf ohne Seite läuft (Rückfrage als Grund, Ausgabe als Strom). G4 hängt an der Antwort zu O2, G6 an O1.
Die Zahlen zählen heutige Einträge; wird `pullRequests.change` je Wirkung geteilt, wächst G5 auf etwa zehn Operationen, mit `git.approveSetup` wächst G4 um eine.

| Gruppe | Operationen | Kennungen |
| --- | --- | --- |
| **G1** Git-Leiste lesen | 13 | `gitActions.discardPreview`, `gitActions.requirement`, `gitActions.sessionsInFolder`, `gitBar.compare`, `gitBar.inspect`, `gitBar.workingState`, `gitBar.history`, `gitBar.commit`, `gitBar.diff`, `gitBar.stashes`, `gitBar.stashFiles`, `gitBar.syncInfo`, `gitBar.branches` |
| **G2** Zustand, Prüfung und Worktrees lesen | 13 | `git.fileReview`, `git.worktreeText`, `git.reviewDiff`, `git.worktreeDetails`, `git.markdownHead`, `git.watchBranch`, `git.watchCheckout`, `git.watchWorktrees`, `git.worktreeDiff`, `git.setupApproval`, `worktrees.worktreeCommit`, `worktrees.cleanUpPreview`, `worktrees.removeEntriesPreview` |
| **G3** Git-Aktionen ausführen | 4 | `gitActions.run`, `gitActions.cancel`, `gitActions.suggestCommit`, `gitActions.cancelSuggest` |
| **G4** Worktrees und Prüfstand schreiben | 9 | `git.saveFileReview`, `git.discardIncomplete`, `git.prepareWorktree` (offen), `git.cancelPreparation`, `git.revokeSetupApproval` (nur Mensch), `worktrees.cleanUp`, `worktrees.removeWorktree`, `worktrees.deleteKeptBranch`, `worktrees.removeEntries` |
| **G5** Pull Requests | 6 | `pullRequests.workflows`, `pullRequests.personal`, `pullRequests.list`, `pullRequests.create`, `pullRequests.inspect`, `pullRequests.change` |
| **G6** Einordnung durch den Nutzer und Fensternahes | 3 | `git.openWorktreeFile` (offen), `git.showWorktreeFile` (navigate), `worktrees.openFolder` (offen) |
| *ohne Ticket für eine Operation* | 3 | `gitActions.answer` (fensterprivat), `gitActions.input` (fensterprivat), `gitActions.resize` (fensterprivat) |

## Tabelle

Lesart: **Stufe** nach A11 (`see` für Lesen, `control` für Schreiben; „nur `owner`“ ist das Merkmal aus A23). **Antwortform** nennt bei einem Strom das heutige Ereignis. **Umgebung** sagt, woher der Eintrag den Ordner nimmt. In Klammern am Ende der Bemerkung: Art des Eintrags und ob er heute `reads: true` trägt; die Marke ist nicht die Einordnung.

### `git` (Kern-Erweiterung `git`)

| Kennung | Zweck | Einordnung | Stufe | Antwortform | Umgebung | Bemerkung | Gruppe |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `git.fileReview` | Liest den gemerkten Prüfstand der Dateien eines Tickets | lesend | `see` | Ergebnis | vom Fenster | Aus dem Profil; enthält neben den angenommenen Dateien auch die Leseposition der Ansicht. (Anfrage, mit `reads`) | G2 |
| `git.saveFileReview` | Speichert den Prüfstand der Dateien eines Tickets | schreibend | `control` | Ergebnis | vom Fenster | Schreibt ins Profil. Das Feld `position` (Scrollstand, Filter) ist Zustand der Ansicht; teilen empfohlen: angenommene Dateien als Operation, Position fensterprivat. (Anfrage, ohne `reads`) | G4 |
| `git.worktreeText` | Liest den Text einer Datei für die Prüfung | lesend | `see` | Ergebnis | vom Fenster |  (Anfrage, mit `reads`) | G2 |
| `git.reviewDiff` | Liest den Diff einer Datei für die Prüfung | lesend | `see` | Ergebnis | vom Fenster |  (Anfrage, mit `reads`) | G2 |
| `git.worktreeDetails` | Liest Commits und geänderte Dateien eines Worktrees | lesend | `see` | Ergebnis | vom Fenster | `path: null` ist der Hauptordner. (Anfrage, mit `reads`) | G2 |
| `git.markdownHead` | Liest die Fassung einer Markdown-Datei in HEAD | lesend | `see` | Ergebnis | vom Fenster |  (Anfrage, mit `reads`) | G2 |
| `git.watchBranch` | Beobachtet den Branch der Umgebung | lesend | `see` | Strom (heute `git.branch`) | vom Fenster, dazu Zustand je Fenster | Antwortet nur als Ereignis; Wächter je Fenster. (Nachricht, mit `reads`) | G2 |
| `git.watchCheckout` | Beobachtet den Zustand des Checkouts | lesend | `see` | Strom (heute `git.checkout`) | vom Fenster, dazu Zustand je Fenster | Antwortet nur als Ereignis; Wächter je Fenster. (Nachricht, mit `reads`) | G2 |
| `git.watchWorktrees` | Beobachtet die Worktrees der Umgebung | lesend | `see` | Strom (heute `git.worktrees`, davor `git.worktreeSupport`) | vom Fenster, dazu Zustand je Fenster | Antwortet nur als Ereignis; Wächter je Fenster. (Nachricht, mit `reads`) | G2 |
| `git.worktreeDiff` | Liest den Diff einer Datei eines Worktrees oder Commits | lesend | `see` | Ergebnis | vom Fenster, dazu Zustand je Fenster | Bei offenen Änderungen meldet der Beobachter dem Fenster danach einmal `git.looked`. Nimmt nur Pfade aus der Liste, die der Hauptprozess dem Fenster nannte. (Anfrage, mit `reads`) | G2 |
| `git.openWorktreeFile` | Öffnet eine Datei eines Worktrees im Programm des Systems | offen | offen | Ergebnis | vom Fenster | Frage O1. (Anfrage, ohne `reads`) | G6 |
| `git.showWorktreeFile` | Zeigt eine Datei eines Worktrees in der Vorschau | navigate | `control` (Vorschlag) | Ergebnis | vom Fenster, dazu Zustand je Fenster | Nimmt `slot`; der Inhalt kommt über `preview.update`. Ohne Fenster `no-window`. (Anfrage, mit `reads`) | G6 |
| `git.discardIncomplete` | Verwirft einen halb angelegten Worktree samt Branch | schreibend | `control` | Ergebnis | vom Fenster | Mit `--force` und `branch -D`, nur nach frischer Prüfung im Hauptprozess. (Anfrage, ohne `reads`) | G4 |
| `git.setupApproval` | Liest die zugelassenen Befehle der Vorbereitung | lesend | `see` | Ergebnis | vom Fenster |  (Anfrage, mit `reads`) | G2 |
| `git.prepareWorktree` | Bereitet einen Worktree vor: Dateien kopieren, Befehle ausführen | offen | `control` (nach dem Teilen) | Ergebnis + Strom (heute `git.preparation`) | vom Fenster, dazu Zustand je Fenster | Frage O2. Mit `approved` merkt sich die Vorbereitung die Zustimmung zu den Befehlen (`approvals.approve`) und führt sie aus. Abbruch und Schritte hängen an `requestId` je Fenster. Startet Prozesse, keine Session. (Anfrage, ohne `reads`) | G4 |
| `git.cancelPreparation` | Bricht eine laufende Vorbereitung ab | schreibend | `control` | Ergebnis | vom Fenster, dazu Zustand je Fenster | Trifft nur die Vorbereitung dieses Fensters mit dieser `requestId`; im Katalog der Abbruch des Stroms von `prepareWorktree`. (Anfrage, ohne `reads`) | G4 |
| `git.revokeSetupApproval` | Entzieht die Zustimmung zu den Befehlen der Vorbereitung | nur Mensch | `control`, nur `owner` | Ergebnis | vom Fenster | In A23 namentlich genannt. (Anfrage, ohne `reads`) | G4 |

### `gitActions` (Kern-Erweiterung `git`)

| Kennung | Zweck | Einordnung | Stufe | Antwortform | Umgebung | Bemerkung | Gruppe |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `gitActions.discardPreview` | Liefert die Prüfsumme der Auswahl vor dem Verwerfen | lesend | `see` | Ergebnis | vom Fenster |  (Anfrage, mit `reads`) | G1 |
| `gitActions.answer` | Beantwortet die Rückfrage eines laufenden Git-Laufs | fensterprivat | – | – | nur Fenster | Antwort auf `gitActions.question` (der Hauptprozess fragt, das Fenster antwortet). Im Katalog wird die Rückfrage ein Grund `confirm` oder ein Argument von `run`. (Nachricht, ohne `reads`) | – |
| `gitActions.requirement` | Prüft Git-Installation und Repository der Umgebung | lesend | `see` | Strom (heute Ergebnis, Änderungen als `gitActions.installationChanged`) | vom Fenster | `refresh` prüft die Installation neu. (Anfrage, mit `reads`) | G1 |
| `gitActions.run` | Führt eine Git-Aktion im Hauptordner aus | schreibend | `control` | Ergebnis + Strom (heute `gitActions.output`, `prompt`, `publishing`, `question`) | vom Fenster, dazu Zustand je Fenster | 26 Arten von `stage` und `commit` bis `force-push`. Läuft je Seite und `requestId`, sichtbare Läufe in einem PTY; Rückfragen gehen an das Fenster. Danach liest jedes Fenster des Ordners den Checkout neu. Startet keine Session. (Anfrage, ohne `reads`) | G3 |
| `gitActions.input` | Tippt in das Terminal eines sichtbaren Git-Laufs | fensterprivat | – | – | nur Fenster | Byte-Strom eines Terminals; oft Anmeldedaten. (Nachricht, ohne `reads`) | – |
| `gitActions.resize` | Setzt die Größe dieses Terminals | fensterprivat | – | – | nur Fenster | Bildschirm eines Terminals. (Nachricht, ohne `reads`) | – |
| `gitActions.cancel` | Bricht einen sichtbaren Git-Lauf ab | schreibend | `control` | Ergebnis | vom Fenster, dazu Zustand je Fenster | Nach Seite und `requestId`; im Katalog der Abbruch des Stroms von `run`. (Anfrage, ohne `reads`) | G3 |
| `gitActions.sessionsInFolder` | Listet Sessions, die gerade im Hauptordner arbeiten | lesend | `see` | Ergebnis | vom Fenster | Liest die Sessions frisch. (Anfrage, mit `reads`) | G1 |
| `gitActions.suggestCommit` | Schlägt eine Commit-Nachricht aus dem vorgemerkten Diff vor | schreibend | `control` | Ergebnis | vom Fenster, dazu Zustand je Fenster | Startet einen Lauf zum Modell (`claude -p` im Standardkonto des Ordners, A6), keine Session; schreibt nichts ins Repository. Nach Seite und `requestId`. (Anfrage, ohne `reads`) | G3 |
| `gitActions.cancelSuggest` | Bricht den laufenden Vorschlag ab | schreibend | `control` | Ergebnis | vom Fenster, dazu Zustand je Fenster | Nach Seite und `requestId`. (Anfrage, ohne `reads`) | G3 |

### `gitBar` (Kern-Erweiterung `git`)

| Kennung | Zweck | Einordnung | Stufe | Antwortform | Umgebung | Bemerkung | Gruppe |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `gitBar.compare` | Vergleicht zwei Stände: Dateien und Patch | lesend | `see` | Ergebnis | vom Fenster |  (Anfrage, mit `reads`) | G1 |
| `gitBar.inspect` | Liest den Text einer Datei in einem Stand | lesend | `see` | Ergebnis | vom Fenster |  (Anfrage, mit `reads`) | G1 |
| `gitBar.workingState` | Liest Branch, Upstream und geänderte Dateien | lesend | `see` | Ergebnis | vom Fenster |  (Anfrage, mit `reads`) | G1 |
| `gitBar.history` | Liest die ersten Commits der Linie des Branches | lesend | `see` | Ergebnis | vom Fenster |  (Anfrage, mit `reads`) | G1 |
| `gitBar.commit` | Liest Nachricht, Autor und Dateien eines Commits | lesend | `see` | Ergebnis | vom Fenster |  (Anfrage, mit `reads`) | G1 |
| `gitBar.diff` | Liest den Diff einer Datei | lesend | `see` | Ergebnis | vom Fenster |  (Anfrage, mit `reads`) | G1 |
| `gitBar.stashes` | Listet die Stashes | lesend | `see` | Ergebnis | vom Fenster |  (Anfrage, mit `reads`) | G1 |
| `gitBar.stashFiles` | Listet die Dateien eines Stashes | lesend | `see` | Ergebnis | vom Fenster |  (Anfrage, mit `reads`) | G1 |
| `gitBar.syncInfo` | Liest Zeitpunkt des letzten Fetch und Remotes | lesend | `see` | Ergebnis | vom Fenster |  (Anfrage, mit `reads`) | G1 |
| `gitBar.branches` | Listet lokale Branches und die auf `origin` | lesend | `see` | Ergebnis | vom Fenster |  (Anfrage, mit `reads`) | G1 |

### `worktrees` (Kern-Erweiterung `worktrees`)

| Kennung | Zweck | Einordnung | Stufe | Antwortform | Umgebung | Bemerkung | Gruppe |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `worktrees.openFolder` | Öffnet Hauptordner oder Worktree im Dateimanager des Systems | offen | offen | Ergebnis | vom Fenster | Kanal `git.open-folder`. Frage O1. (Anfrage, ohne `reads`) | G6 |
| `worktrees.worktreeCommit` | Liest Nachricht und Dateien eines Commits eines Worktrees | lesend | `see` | Ergebnis | vom Fenster | Kanal `git.worktree-commit`. Nimmt nur Hashes, die der Hauptprozess selbst nannte. (Anfrage, mit `reads`) | G2 |
| `worktrees.cleanUpPreview` | Nennt, was das Aufräumen eines Worktrees entfernt | lesend | `see` | Ergebnis | vom Fenster | Kanal `git.clean-up-preview`.  (Anfrage, mit `reads`) | G2 |
| `worktrees.cleanUp` | Räumt einen Worktree auf und löscht seinen Branch | schreibend | `control` | Ergebnis | vom Fenster | Kanal `git.clean-up`. Beendet vorher die Sessions aus `end`. Wartet auf eine laufende Vorbereitung (`worktreeHolds`). (Anfrage, ohne `reads`) | G4 |
| `worktrees.removeWorktree` | Entfernt einen Worktree, der Branch bleibt | schreibend | `control` | Ergebnis | vom Fenster | Kanal `git.remove-worktree`. Beendet vorher die Sessions aus `end`. (Anfrage, ohne `reads`) | G4 |
| `worktrees.deleteKeptBranch` | Löscht einen Branch, den das Aufräumen stehen ließ | schreibend | `control` | Ergebnis | vom Fenster | Kanal `git.delete-kept-branch`. Nur ein Branch aus diesem Lauf der App. (Anfrage, ohne `reads`) | G4 |
| `worktrees.removeEntriesPreview` | Nennt verwaiste Worktree-Einträge und ihre Branches | lesend | `see` | Ergebnis | vom Fenster | Kanal `git.remove-entries-preview`.  (Anfrage, mit `reads`) | G2 |
| `worktrees.removeEntries` | Entfernt verwaiste Worktree-Einträge | schreibend | `control` | Ergebnis | vom Fenster | Kanal `git.remove-entries`. `worktree prune`. (Anfrage, ohne `reads`) | G4 |

### `pullRequests` (Kern-Erweiterung `pull-requests`)

| Kennung | Zweck | Einordnung | Stufe | Antwortform | Umgebung | Bemerkung | Gruppe |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `pullRequests.workflows` | Listet CI-Läufe, liest Protokolle, startet Läufe neu | schreibend | `control` | Ergebnis | vom Fenster | Gemischt nach `op`: `list` und `logs` lesen, `rerun` und `failed` starten CI neu (wirkt auf GitHub). Teilen empfohlen: Lesen `see`, Neustart `control`. (Anfrage, ohne `reads`) | G5 |
| `pullRequests.personal` | Stellt den persönlichen Pull Request des Nutzers sicher | schreibend | `control` | Ergebnis | vom Fenster | Legt ihn bei Bedarf an; in einer Sandbox `unsupported`. (Anfrage, ohne `reads`) | G5 |
| `pullRequests.list` | Listet die Pull Requests der Umgebung | lesend | `see` | Ergebnis | vom Fenster |  (Anfrage, mit `reads`) | G5 |
| `pullRequests.create` | Legt einen Pull Request an | schreibend | `control` | Ergebnis | vom Fenster |  (Anfrage, ohne `reads`) | G5 |
| `pullRequests.inspect` | Liest die Einzelheiten eines Pull Requests | lesend | `see` | Ergebnis | vom Fenster |  (Anfrage, mit `reads`) | G5 |
| `pullRequests.change` | Ändert einen Pull Request: Stufe, Notizen, Push, Merge | schreibend | `control` | Ergebnis | vom Fenster | Rund 20 Arten in `action`, von der Reihenfolge der Favoriten bis `approve`, `publish` und `merge`; die Arten nur nach Name und Schema, der Dienst dahinter ist nicht gelesen. Weckt danach den Autopiloten (`autopilot.touch`), der Sessions starten kann. Teilen empfohlen, siehe „Weitere Punkte“. (Anfrage, ohne `reads`) | G5 |


## Nachtrag: Ausgang der offenen Zeilen

Stand: 24. Dezember 2026. Die Zeilen der Tabelle oben bleiben, wie sie erhoben wurden. Hier steht je offener Zeile, was nach den Entscheidungen des Plans gilt. Die Kennungen sind die des Fenstervertrags; die Operationen bekommen das Präfix `git.*` (E146).

Lesart: „Ticket“ nennt das Bauticket. Bei „fensterprivat“ steht dort das Ticket, das die Kennung als fensterprivat nennt, sonst „–“. Die geschlossene Liste aller Einträge, die keine Operation sind, baut app-rahmen/132.

| Eintrag | Frage | Ausgang | Entscheidung | Ticket |
| --- | --- | --- | --- | --- |
| `git.openWorktreeFile` | O1 | fensterprivat („im System öffnen“). Den Pfad eines Worktrees liefert der Strom der Worktrees. | E116 | git/13 |
| `git.prepareWorktree` | O2 | Operation, schreibend mit `control`, als Strom mit den Schritten. Sie nimmt kein `approved` mehr und antwortet ohne Zustimmung mit `approval`. Das Zulassen wird die neue Operation `git.approveSetup`: Operation, nur der Mensch. | E123 | git/18; das Zulassen git/17; die Bindung an Fenster und `requestId` löst vorher git/11 |
| `worktrees.openFolder` | O1 | fensterprivat („im Dateimanager zeigen“). Den Pfad eines Worktrees liefert der Strom der Worktrees. | E116 | git/13 |

## Nachtrag: Stand nach #336

Stand: 25. Dezember 2026, gelesen auf `origin/main` `b26e44f0d`. Pull Request #336 macht aus „Pull Request auf GitHub“ einen Pull Request mit einer Plattform (`PullRequest.platform`, `github` oder `azure-devops`; ADR `0058-pull-requests-ueber-eine-plattform`). Der Bereich `pullRequests` hat jetzt 15 Anfragen und 2 Ereignisse; davon stehen 6 Anfragen in der Tabelle oben, 6 brachte #333 (git/14, 20 und 21), 3 bringt #336. Für diese Zeilen gilt statt der Tabelle:

| Kennung | Was sich ändert | Einordnung und Stufe | Ticket |
| --- | --- | --- | --- |
| `pullRequests.workflows` | wirkt weiter nur auf GitHub; bei Azure DevOps ein Grund | bleibt | git/14, git/20 |
| `pullRequests.personal`, `pullRequests.create` | nichts; ein neuer Datensatz hat keine Plattform und Fassung 3 | bleibt | git/19 |
| `pullRequests.list` | nennt je Pull Request die Plattform und die zu `origin` | bleibt | git/14 |
| `pullRequests.inspect` | nimmt `local` und `call`; fragt GitHub oder über die Fähigkeit `pull-request-source` Azure DevOps | bleibt, `see` auf beiden Plattformen; an Azure DevOps nur über die bestätigte Verbindung (E288, Folgerung); `local` fragt keinen Dienst und braucht sie nicht | git/14 |
| `pullRequests.change` | 19 Arten statt 20, ohne `sync`; Schreiben nennt die Kennung des Kontos; `fastlane` nur bei GitHub | bleibt je Art (E124), auch an Azure DevOps. Die bestätigte Verbindung (E288) brauchen dort nur `push`, `publish` und `remote` außer `unpair`, dazu `approve` und `merge` durch den Menschen; `unpair` und die Arten aus git/19 fragen den Dienst nicht und brauchen sie nicht. `approve` und `merge` nur der Mensch | git/19, 20, 21 |
| `pullRequests.sync` | neu, vorher Art von `change`; schreibt bei Azure DevOps auch Datensätze | schreibend, `control`; an Azure DevOps nur über die bestätigte Verbindung (E288) | git/20 |
| `pullRequests.fetchCommits` | neu; holt Commits mit Git, ohne einen Branch zu ändern | schreibend, `control`; an Azure DevOps für andere als `owner` nur mit bestätigter Verbindung (E288) | git/20 |
| `pullRequests.cancel` | neu; bricht nur eigene Abrufe ab | keine Operation, Abbrechen des Aufrufs | git/14 |

„Tiefe Bindung an ein Fenster“ gilt damit auch hier: `sync` und `inspect` enden mit dem Fenster, das sie begann. Begründungen und die Antworten zu AD2 und AD12 (E288): [Einordnung von Azure DevOps](c-azure-devops.md).
