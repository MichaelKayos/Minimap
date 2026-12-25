# Einordnung E: Host-Dienste und die 122 Einträge der Erlaubnisliste

Stand: 25. Dezember 2026, Worktree `feature-zielarchitektur-umbau-tickets` auf `9577ef9a2`; `main` auf `a708aa129`; Pull Request #351 auf `256db9c39` (`origin/feature/ein-server-minimap`, noch nicht in `main`). Vierte Fassung vom 25. Dezember 2026: Sie arbeitet die Entscheidungen E225 bis E233 des Nutzers (Runde 21) und die Befunde 1 bis 17 der dritten Prüfung ein; je Befund nennt [Stand nach der dritten Prüfung](#stand-nach-der-dritten-prüfung) am Ende die Stelle. Die dritte Fassung hat die dritte Prüfung vom 25. Dezember nicht bestanden (kein P0, drei P1; [Bericht](o-dritte-pruefung-host-dienste.md)). Eine vierte volle Prüfung gibt es nicht: Es folgt eine schmale Nachprüfung nur gegen die drei P1 (E230). #351 stand bei der Prüfung fünf Commits weiter (`ea9aeed8d`); die Liste `ALLOWED`, `gate.ts`, `caller.ts` und `token-hold.ts` sind dort unverändert. Die erste hat die unabhängige Prüfung nicht bestanden ([Bericht](k-pruefung-host-dienste.md), 21 Befunde), die zweite auch nicht ([Bericht](m-zweite-pruefung-host-dienste.md): zwei P0, zwölf P1, sieben P2). Die dritte Fassung hat E189 bis E194, E209 bis E218 und die Befunde N1 bis N21 eingearbeitet; die Abschnitte [Befunde der zweiten Prüfung](#befunde-der-zweiten-prüfung) und [Befunde der ersten Prüfung](#befunde-der-ersten-prüfung) nennen je Befund die Stelle. Wo der Entwurf über eine Entscheidung hinaus etwas festlegen muss, steht es als **Vorschlag** mit Nummer (V1 bis V22) und gesammelt unter [Offene Vorschläge](#offene-vorschläge); V8, V10, V12, V13 und V14 sind entschieden (E228, E227, E226, E225, E231). Aussagen über den Code von #351 tragen den Zusatz „auf #351“; alle anderen gelten für diesen Branch. Vorarbeit für erweiterungen/56 und die Tickets des Schritts 10 im Plan `.scratch/architecture/specs/zielarchitektur.md` (A10). Kürzel: „Kern“ ist alles unter `src/main` außerhalb der eigenen Ordner einer Erweiterung, „Nutzer-Plugin“ eine Erweiterung über die API v1.

## Zusammenfassung

### Zahlen je Ziel

Die Liste `ALLOWED` in `tests/lint/core-glieder-erlaubt.ts` hat auf diesem Branch und auf `main` (`a708aa129`) 122 Einträge in 11 Kern-Erweiterungen (`git-control-center`, `github-control-center` und `diagrams` stehen mit leerer Liste darin). Auf #351 hat sie 123 (E209). Jeder Eintrag steht in Abschnitt 1 genau einmal: die 122 in den Tabellen je Erweiterung, die drei neuen und die zwei entfallenen unter [Stand nach #351](#stand-nach-351-123). Ein Skript hat die Spalte „Ziel“ für beide Stände gegen die Liste des jeweiligen Stands ausgezählt.

| Ziel | dieser Branch und `main` | nach #351 | Was das heißt |
| --- | --- | --- | --- |
| Host-Dienst | 57 | 57 | Technik ohne fachlichen Zustand; die Erweiterung nennt den Dienst in `services` (E137, E162) |
| Operation eines Bereichs im Katalog | 48 | 49 | Der Zustand gehört einem anderen Bereich oder dem Kern; die Erweiterung nennt die Operation in `calls` und ruft sie durch das Tor (E161, E162, E183, E210). Einer davon wird ein Ereignis des Katalogs statt eines Aufrufs (pull-requests `autopilot`). |
| Eigene Operation, das Glied entfällt | 7 | 7 | Eigener MCP-Server, Pipe oder Schalter der Erweiterung; mit dem einen Server `minimap` (ADR `0047`) werden daraus Operationen der Erweiterung |
| Eigener Port der Erweiterung | 7 | 7 | Nur diese Erweiterung braucht den Adapter; er hängt künftig am Kontext der Erweiterung, nicht an `core` (Abschnitt 3, „Eigene Ports“) |
| Fähigkeit (bestehender Katalog) | 1 | 1 | Der Kern fragt die Erweiterung, nicht umgekehrt |
| Entfällt sofort | 2 | 2 | Toter Pfad in `git` (E140, erweiterungen/63) |
| **Summe** | **122** | **123** | |

Der Unterschied: Auf #351 gibt es `interactions.opener` und `interactions.worktrees` nicht mehr (beide Ziel „Operation“); neu sind `inbox.sessionServerFiles`, `interactions.agentRuns` und `interactions.sessionServerFiles`. Alle drei werden Operationen des Katalogs, weil Tokens und Läufe der Agenten-API dem Kern gehören (E209). Damit hat `inbox` dort 31 Einträge (16 statt 15 mit Ziel „Operation“), `interactions` weiter 13 (9 Host-Dienst, 4 Operation).

**Regel für das Zählen (E209).** Die Zahlen gelten für die zwei genannten Stände, nicht für den Tag des Baus. Vor dem Bau von Schritt 10 wird die Liste gegen `main` neu gezählt (erweiterungen/63, erstes Kriterium). Jedes Bauticket vergleicht vor dem Bau seine Einträge mit der Liste auf `main`; ein Eintrag, der in den Tabellen von Abschnitt 1 kein Ziel hat, hält sein Ticket an, bis er eines hat. Die Glieder `machine` und `settings` aus Pull Request #333 haben ihr Ziel unter [Stand nach #333](#stand-nach-333); den heutigen Stand der Liste zählt [Nachgezählt auf dem Umbau](#nachgezählt-auf-dem-umbau-25-dezember-2026).

**Nachgezählt gegen `main` (`bd8fa8bdc`, 25. Dezember 2026, erweiterungen/63).** Die Liste hat dort 123 Einträge, #351 und #333 fehlen noch. Die Zahlen je Ziel und je Erweiterung stimmen, bis auf einen neuen Eintrag aus #352: `inbox` `ports.inboxBundling` (kürzere Ruhefenster für den Testbuild, agent-inbox/55) stand in keiner Tabelle und hatte kein Ziel. Der Nutzer hat es am 25. Dezember 2026 entschieden (E249): ein eigener Port wie `ports.inboxHost`; gebaut wird er mit erweiterungen/71 (Zeile unter „Stand nach #352“). erweiterungen/63 streicht danach `git` `terminals` und `sessions` und trägt die neun Ports der Interaktionen ein (Ziel: eigener Port, Abschnitt 8): 130 Einträge.

**Zählweise.** Das Skript liest je Tabellenzeile Erweiterung, Glied, das Wort der Spalte „Ziel“ und aus „Wohin genau“ den ersten genannten Dienst. Es vergleicht die Paare aus Erweiterung und Glied mit den `member`-Einträgen der Liste: für diesen Branch mit der Datei im Worktree, für #351 mit `git show origin/feature/ein-server-minimap:tests/lint/core-glieder-erlaubt.ts`; in beiden Ständen fehlt kein Paar, keines ist zu viel, keines doppelt. Ein Eintrag zählt einmal, auch wenn er auf zwei Dienste oder zum Teil auf eine Operation fällt: Es zählt das Wort der Spalte „Ziel“ und beim Dienst der erstgenannte. Nennt die Zeile nur den Anfragekontext oder den Bereich der Erweiterung, zählt sie als „kein Dienst“.

Gegenüber der ersten Fassung haben sieben Einträge das Ziel gewechselt (Host-Dienst 62 → 57, Operation 41 → 48, Fähigkeit 3 → 1):

- **Fünf Dokumente (E165):** git `reviewProfile`, extension-development `extensionProfile`, inbox `autopilotDecisions` und `autopilotQuestions`, pull-requests `prProfile` wandern von „Host-Dienst `profile`“ zu „Operation“. Der Kern liest sie mit, also bleiben sie Ports des Kerns.
- **Zwei Meldungen (Befund 16 der ersten Prüfung):** extension-development `userExtensions` und `extensionHost` wandern von „Fähigkeit“ zu „Operation“. Der Entwicklungsordner ist eine Einstellung, die Rechte trägt (E88, E193, E213); der Lader des Kerns beobachtet sie selbst, die Erweiterung meldet nichts mehr.

Die 57 unter „Host-Dienst“ teilen sich in beiden Ständen gleich, weil #351 nur Einträge mit dem Ziel „Operation“ ändert:

- 13 brauchen keinen Dienst: 12 sind reiner Anfragekontext, 1 ist der Grund des Endes (E137).
- 18 landen in Diensten nur für den Kern: `system` 5, `windows` 5, `appFiles` 4, `attention` 2, `pty` 1, `guests` 1.
- 26 landen in geteilten Diensten: `files` 10, `log` 5, `platform` 5, `profile` 4, `settings` 2. Geteilt heißt: derselbe Dienst, aber für Nutzer-Plugins nur in der Breite der API v1 und der zwei Dinge aus E189 (E163; Spalten unten).
- Zwei der vier unter `profile` fallen nach E214 zum Teil auf die Einstellungsschicht: inbox `inboxProfile` (Rolle, Vertrauen, Hintergrund) und interactions `interactionProfile` (der Schalter je Umgebung). Sie zählen weiter unter `profile`, weil der größere Teil dort bleibt (Abschnitt 3, `profile`).

Je Erweiterung:

| Erweiterung | Einträge | Host-Dienst | Operation | eigene Operation | eigener Port | Fähigkeit | entfällt |
| --- | --- | --- | --- | --- | --- | --- | --- |
| harness-details | 3 | 2 | 1 | | | | |
| git | 16 | 5 | 9 | | | | 2 |
| system-monitor | 6 | 3 | 1 | | 2 | | |
| canvas | 5 | 5 | | | | | |
| worktrees | 6 | 2 | 4 | | | | |
| extension-development | 11 | 6 | 3 | 2 | | | |
| design-studio | 17 | 10 | 3 | 2 | 1 | 1 | |
| studio-assistants | 4 | 3 | 1 | | | | |
| inbox | 30 | 10 | 15 | 3 | 2 | | |
| interactions | 13 | 9 | 4 | | | | |
| pull-requests | 11 | 2 | 7 | | 2 | | |
| **Summe** | **122** | **57** | **48** | **7** | **7** | **1** | **2** |
| nach #351: inbox | 31 | 10 | 16 | 3 | 2 | | |
| nach #351: interactions | 13 | 9 | 4 | | | | |
| **Summe nach #351** | **123** | **57** | **49** | **7** | **7** | **1** | **2** |

Dazu kommt Fläche, die die Liste nicht sieht (Abschnitt 8): neun Ports der Interaktionen (auf #351 sieben), die Hintertür `bindGit(internals)`, `openMonitor`, das Bündel `assistants` mit zehn Teilen unter einem Eintrag und direkte Importe von Kern-Modulen. A10 ist erst erfüllt, wenn auch sie über Dienste, Ports oder Operationen gehen (E140).

### Der Satz Host-Dienste (E137, E163)

Elf Dienste. Dazu kommt, was jede Erweiterung ohne Nennung bekommt: Anfragekontext, Grund des Endes und bei Nutzer-Plugins die Fläche der API v1. Die Spalte „Einträge“ zählt, wie viele der 57 der Dienst ablöst. Die Gurte stehen in `src/shared/extension-api/guards.ts`; die Signaturen in Abschnitt 3. Je Methode gibt es einen Weg (E212): Was die API v1 über eine Operation des Katalogs erreicht (`files.*`, `settings.get`, `settings.set`), hat am Dienst keine zweite Methode für Nutzer-Plugins.

| Dienst | Ein Satz | Einträge | Methoden für Nutzer-Plugins (E163: Fläche der API v1, mit Gurt) | Methoden nur für den Kern |
| --- | --- | --- | --- | --- |
| Anfragekontext (kein Dienst) | Jeder Handler bekommt Aufrufer, Umgebung, Bereich, Seite, eine Nachprüfung und den Weiterruf. | 12 ganz, 5 zum Teil | `environment.active()` (die aktive Umgebung) | `caller`, `environment`, `scope`, `request`, `page`, `current()`, `call`, `ports`; für Arbeit ohne Anfrage der `WorkContext` (E217) |
| `windows` | Fenster und ihre Umgebungen nennen; nur lesend (E137). | 5 (Rest von `registry`) | keine über `environment.active()` hinaus | `environmentPages()`, `pages()`, `focused()`, `shown(page)`, `environmentOf(page)` |
| `files` | Dateien einer Wurzel lesen, schreiben, beobachten. | 10 | keine am Dienst: `files.read`, `update`, `follow`, `poll` der API v1 laufen über die Operationen des Bereichs Dateien (E212). Dort gilt: nur Text, nur die offene Umgebung, `expect` Pflicht (`updateRefusal`: `expect-required`), gesperrte Pfade (`blocked`) | `readText`, `readBytes`, `list`, `kind`, `stat`, `update`, `createExclusive`, `makeFolder`, `remove`, `removeEmptyFolder`, `childNames`, `checkReference`, `hash`, `watch`, `imageUrl`, die Wurzeln `environment`, `worktree` und `chosen`. Die Sperre gilt am Dienst für jede Erweiterung, auch für Anlegen und Löschen (E191), in der Fassung für die neuen Methoden aus Abschnitt 3. |
| `appFiles` | Pfade in App-Daten und App-Ordner nennen. | 4 | keine | `file`, `bundled`, `info` |
| `profile` | Eigene Dokumente der Erweiterung im Profil. | 4 | `data.loadData`, `data.saveData`: ein Dokument, höchstens 1 MB (`too-large`) | `document(name, schema, per)` mit beliebig vielen Dokumenten, je App oder je Ordner |
| `settings` | Eigene Einstellungen lesen, setzen, beobachten. | 2 | `watch` für die eigenen Schlüssel, mit `services: ['settings']` (E189). `settings.get` und `settings.set` der API v1 laufen über die Operationen (E212): nur eigene Schlüssel aus dem Manifest | `get`, `set`, `watch` für eigene Schlüssel aus den Daten. Ein Schlüssel, der Rechte trägt, ist am Dienst nur lesbar (E88, E214) |
| `log` | Ins Protokoll schreiben. | 5 | `logger.error`, `warn`, `info`, `debug`: nur Text | `error(operation, error)` mit Fehlerobjekt |
| `platform` | Die Kennung der Plattform. | 5 | `id`, mit `services: ['platform']` (E189) | `id` |
| `system` | Dialoge des Systems, einen Pfad im System öffnen. | 5 | keine (Meldedialoge und gewählte Ordner sind nach E163 vorerst nur für den Kern) | `message`, `chooseFolder`, `chooseFile`, `chooseSaveFile`, `openPath` |
| `pty` | Ein Programm im PTY starten. | 1 | keine | `spawn` |
| `guests` | Gast-Ansichten des Studios anmelden und steuern. | 1 | keine | `register`, `isChat`, acht Methoden des Prüftabs |
| `attention` | Systemhinweis, Tray, Wartendes an Titel und Dock. | 2 und ein Teil von `registry` | keine (`status.set(wort)` bleibt, wie es ist) | `notice`, `tray`, `show` |
| Grund des Endes (kein Dienst) | Der Bereich der Erweiterung sagt, ob er wegen Abschalten oder Beenden endet. | 1 | `deactivate()` ohne Grund | `reason: 'quit' \| 'switched-off'` |
| `workflows.intercept` | In Lauf oder Aufgabe eines Workflows eingreifen; gibt es schon. | 0 | `workflows.intercept` mit `intercepts` im Manifest und Freigabe je Lauf (ADR `0040`) | dasselbe mit `intercepts` in den Daten |

Für Nutzer-Plugins bringt `services` genau zwei Dinge über die API v1 hinaus (E189): `settings.watch` und `platform.id`. Nennt ein Manifest `appFiles`, `pty`, `guests`, `attention`, `windows`, `system`, `files`, `profile` oder `log`, lädt es nicht: Die ersten sechs gibt es nur für den Kern, die letzten drei erreicht ein Nutzer-Plugin über die Fläche der API v1 und nicht über `services`.

### Was entschieden ist

Die elf Fragen der ersten Fassung sind entschieden. Diese Fassung rollt sie nicht neu auf.

| Frage der ersten Fassung | Entscheidung |
| --- | --- |
| 1 Ordner und Bereich im Aufruf statt im Dienst | E137: ja |
| 2 Wie bekommt ein Nutzer-Plugin einen Dienst | E138, E162, E164, E183: `services` und `calls` im Manifest, die Vertrauensfrage zeigt beide, auch für Erweiterungen aus den Nutzerdaten |
| 3 Welche Dienste nie für Nutzer-Plugins | E137, E163 |
| 4 Welche Wurzeln hat `files` | E138, E163: Umgebung, Worktrees, Antwort eines Dialogs; Nutzer-Plugins nur die Umgebung |
| 5 Profilspeicher oder getypte Ports | E137, E165: Dienst `profile`, außer für die fünf Dokumente, die der Kern mitliest |
| 6 Git und PTY | E139: Dienst `pty`, nur Kern |
| 7 Beiträge zwischen Inbox und Interaktionen | E139: Operationen und ein Ereignis |
| 8 Slots mit einem Zweck | E139, E147 |
| 9 Erzeugte Listen | E140: ja |
| 10 Fläche außerhalb der Liste | E140: zählt zu A10 |
| 11 Tote Einträge von Git | E140: erstes kleines Ticket (erweiterungen/63) |
| Sechs Fragen der zweiten Fassung | E189 bis E194 (Tabelle am Ende) |
| Zehn Punkte aus der zweiten Prüfung | E209 bis E218 (Tabelle am Ende) |

Als wer eine Kern-Erweiterung das Tor ruft, regeln E161, E210, E216 und E217 (Abschnitt 3, „Weiterruf durchs Tor“ und „Aufrufer ohne Umgebung“); erweiterungen/38 ist ersetzt (E166).

### Tickets

Die Schnitte der ersten Fassung (V1, 57a bis 57i, 58a bis 58f, 59a, 59b) sind Tickets geworden: erweiterungen/57 bis 59 und 62 bis 93 im Plan unter „Tickets des Umbaus“. Welches Ticket welche Operation braucht, steht in Abschnitt 9. Vier Lücken (L1 bis L4) schließen drei neue Tickets: sessions/92, sessions/93 und always-on-agents/35 (Abschnitt 9, „Lücken“). Nach dem Piloten `canvas` (erweiterungen/57) läuft `system-monitor` als zweite Probe (E218): erweiterungen/95, neu in dieser Fassung; die übrigen Tickets des Schritts 10 hängen an ihm (Abschnitt 9, „Die zweite Probe“). Die Operationen `sessions.processes` und `sessions.showTerminal`, die die Probe ruft, sind aus sessions/93 herausgelöst und ein eigenes Ticket, sessions/95 (neu); sessions/93 baut nur noch `sessions.typePrompt` und läuft nach der Probe.

## Regel der Einordnung

Eine Frage entscheidet: **Wem gehört der Zustand hinter dem Glied?**

- Er gehört einem anderen fachlichen Bereich (Sessions, Terminal, Git, Board, Workflows, Autopilot, Anbieter, Prompts, Arbeitsstände, App, eine andere Erweiterung), oder der Kern liest ihn mit (E165): **Operation** dieses Bereichs, lesend oder schreibend.
- Er gehört niemandem Fachlichem; es ist eine Einrichtung von Prozess, System oder Host (Dateien, Fenster, Dialoge, Protokoll, PTY, Profil als Ablage für Dokumente, die nur die Erweiterung liest): **Host-Dienst**.
- Der Kern oder eine andere Erweiterung fragt etwas von dieser Erweiterung: **Fähigkeit** im Katalog `src/shared/capabilities/`.
- Nur diese Erweiterung braucht den Adapter, und er hält keinen Zustand des Kerns: **eigener Port**.
- Das Glied trägt einen eigenen MCP-Server, eine Pipe oder deren Schalter: **eigene Operation**; das Glied entfällt mit ADR `0047`.

Die Liste hat 66 verschiedene Glieder, auf #351 67 (`opener` fällt, `sessionServerFiles` und `agentRuns` kommen dazu).

## 1 und 2 · Die 122 Einträge mit Nutzung und Ziel

**Was die Spalte „Zugriffe in `index.ts`“ zählt:** die Zahl der Zugriffe auf das Glied in `src/main/ipc/plugins/<id>/index.ts`, gezählt mit der Funktion der Lint-Regel (`coreMembers` aus `tests/lint/core-glieder.test.ts`, ohne Entdoppeln). Ein ganz weitergereichtes `core` zählt als ein Zugriff auf jedes Glied der Schnittstelle. Die Zahl sagt deshalb, wie oft der Haupt-Teil das Glied anfasst oder weiterreicht, nicht wie oft Code dahinter es aufruft; bei `interactions` wird `core` zwölfmal ganz weitergereicht, deshalb steht dort überall 12; und `watcher` im Studio hat 3 Zugriffe in `index.ts`, aber 8 Aufrufe von `watch` in den Dateien dahinter. Was hinter dem Weiterreichen geschieht, steht in der Spalte „Genutzte Methoden“; sie stammt aus dem Lesen der Aufrufstellen in den Dateien der Erweiterung.

**Lesart der Zielspalte:** „Host-Dienst“, „Operation“ (mit Bereich; die Kennung und das Ticket stehen in Abschnitt 9), „eigene Operation“ (Glied entfällt), „eigener Port“, „Fähigkeit“, „entfällt“. „Anfragekontext“ in der letzten Spalte heißt: kein Dienst, der Handler bekommt es mit jedem Aufruf (Abschnitt 3).

### harness-details (3)

| Glied | Zugriffe in `index.ts` | Genutzte Methoden | Wofür | Ziel | Wohin genau |
| --- | --- | --- | --- | --- | --- |
| `core.settings` | 3 | `get('harnessRules')`, `get('alwaysSaveLogs')`, `set('harnessRules', …)` | Liest die Aufbewahrungsregeln und den Schalter „immer speichern“ und schreibt geänderte Regeln zurück. | Host-Dienst | `settings` (eigene Schlüssel, in den Daten der Erweiterung erklärt) |
| `core.registry` | 4 | `environmentOf(sender)?.path`, auch als Nachprüfung nach einem `await` (`current`, `index.ts:44`) | Bindet jede Lesung an den Ordner des anfragenden Fensters und verwirft ein Ergebnis, wenn das Fenster inzwischen einen anderen Ordner zeigt. | Host-Dienst | Anfragekontext (`environment`, `current()`) |
| `core.nativeSessions` | 5 | `relations`, `find(…).evidence`, `runningCount`, `logBusy`, `retainRunLogs`, `saveLinks` | Liest gespeicherte Züge und Belege des Projekts, meldet die Aufbewahrungsregel an und räumt gespeicherte Diffs auf. | Operation | Sessions · lesend `sessions.read`, `sessions.list`; schreibend eine Lücke (Abschnitt 9) |

### git (16)

| Glied | Zugriffe in `index.ts` | Genutzte Methoden | Wofür | Ziel | Wohin genau |
| --- | --- | --- | --- | --- | --- |
| `core.registry` | 1 | `environmentOf` (auch als Nachprüfung: `routes/git-actions.ts:135`, `routes/git.ts:172`), `pages()` (`routes/git-bar-routes.ts:21`), `environmentPages()` (`routes/git-actions.ts:69`) | Bindet jede Anfrage an den Ordner des Fensters, prüft ihn nach jedem Warten erneut und meldet Git-Installation und Checkout an alle Fenster. | Host-Dienst | Anfragekontext (`environment`, `current()`, `page`) und `windows` (`pages`, `environmentPages`) |
| `core.system` | 1 | `shell.openPath(path)`, `dialog.message(page, …)` (`routes/git-writer.ts:70`) | Öffnet eine Datei eines Worktrees im System und fragt vor einem Git-Schreiben nach, wenn Sessions im Ordner arbeiten. | Host-Dienst | `system` (`openPath`, `message` mit der Seite aus dem Anfragekontext). Die Frage vor einem Git-Schreiben stellt nach E215 nicht mehr der schreibende Handler mitten im Lauf: Die Operation antwortet mit dem Grund und den Haltern, der Fenster-Teil fragt und ruft erneut mit `confirmed: true` (Abschnitt 3, „Belegen und Leihen“). |
| `core.scopes` | 1 | `scopeOf(sender)` → `own`, `alive` | Lässt Wächter, Rückfragen und laufende Aktionen mit dem Fenster enden. | Host-Dienst | Anfragekontext |
| `core.platform` | 2 | `id`; `gitTerminal()` (`routes/git-actions.ts:75`), `gitSupport.check(refresh)` (`:106`), `gitSupport.onChange(listener)` (`routes/git-bar-routes.ts:22`) | Liefert Pfadregeln, den Stand der Git-Installation und das `git`-Programm samt Shell-Umgebung für sichtbare Läufe. | Host-Dienst | `platform` (`id`); die drei anderen Methoden werden der eigene Port `ports.gitHost` (Abschnitt 3, „Eigene Ports“; erweiterungen/66) |
| `core.nativeSessions` | 1 | `claimWriter(path, path, { kind: 'git', confirmGitWrite })` (`routes/git-writer.ts:60`) | Belegt die Arbeitskopie für die Dauer einer schreibenden Git-Aktion, damit keine native Session gleichzeitig schreibt. | Operation | Sessions · schreibend `sessions.claimFolder` (sessions/92): belegt bis zum Ende der Anfrage, nicht bis zum Ende des Fensters; arbeitet dort eine Session, antwortet sie mit den Haltern (E215; Abschnitt 3, „Belegen und Leihen“) |
| `core.pty` | 1 | `spawn(request)` → `write`, `resize`, `kill`, `onData`, `onExit` | Startet `git` (fetch, pull, push, commit) sichtbar im PTY, damit Credential-Helper im Terminal fragen können. | Host-Dienst | `pty` (nur Kern, E139) |
| `core.list` | 2 | `environmentSessions(path, { fresh: true })` | Zeigt der Git-Leiste, welche Sessions im Hauptordner arbeiten. | Operation | Sessions · lesend `sessions.list` |
| `core.reviewProfile` | 1 | `files.read(root, scope)`, `files.save(root, change)` | Liest und speichert die Prüfstände der Dateien eines Diffs. | Operation | Git · `git.fileReview`, `git.saveFileReview`; der Port bleibt beim Kern (E165), der Handler liest ihn dort |
| `core.terminals` | 1 | kein Aufruf auf dem lebenden Pfad (nur toter Rückfall in `routes/git.ts:80-92`) | Wird nur durchgereicht; was Terminals über einen Worktree sagen, kommt über `worktreeHolds`. | entfällt | Eintrag und Rückfall streichen |
| `core.sessions` | 1 | kein Aufruf auf dem lebenden Pfad (`stop` nur im toten Rückfall) | Wird nur durchgereicht; das Beenden freier Sessions läuft über `worktreeHolds.activity.end`. | entfällt | Eintrag und Rückfall streichen |
| `core.worktreeHolds` | 1 | `prepareAgain.run(…)` (`routes/git.ts:178`), `held` als Argument von `discardIncomplete` (`:160`) | Bereitet einen Worktree nachträglich vor und prüft vor dem Verwerfen, was ihn hält. | Operation | Git (Worktrees) · die Prüfung liegt hinter `git.prepareWorktree` und dem Verwerfen; ein Eigentümer mit dem Eintrag von `worktrees` (Abschnitt 9) |
| `core.setupAllowed` | 1 | `setupAllowed(root, folder, providerId?)` | Entscheidet, ob „Vorbereiten“ Befehle aus dem Repo ausführen darf. | Operation | Git · die Prüfung liegt hinter `git.prepareWorktree`; Git liest die Richtlinie nicht mehr selbst (Lücke L8, Abschnitt 9) |
| `core.previews` | 1 | `begin(sender, slot)`, `showPreview(folder, slot, file, sender)` (`routes/git.ts:151,155`) | Zeigt eine Datei eines Worktrees nur lesend in der Vorschau des Fensters. | Operation | Dateien · `preview.show`; die Operation nimmt die Seite aus dem Aufrufer und antwortet ohne Fenster `no-window` (E121) |
| `core.unattendedAccount` | 1 | `of(folder)`, `stopIn(folder, account)` | Bestimmt das Standardkonto des Ordners für den Commit-Vorschlag und ob es dort gesperrt ist. | Operation | Anbieter (Konten) · lesend `providers.preferences` |
| `core.claudeCalls` | 1 | `forAccount`, `pipes`, `start('claude.commit-suggestion', …)` | Startet `claude -p` für den Commit-Vorschlag im Hauptordner, ohne PTY. | Operation | Sessions (Harness) · Lauf mit einem Turn, `sessions.runTurn` (Vorschlag V9; agent-harness/13 und 14 nennen keine Kennung) |
| `core.prompts` | 1 | `filled('commit.suggest')` | Holt den Prompttext des Commit-Vorschlags mit den Abweichungen des Nutzers. | Operation | Prompts · lesend `prompts.texts`; die Bausteine füllt `viewTexts` aus `src/shared/prompts/text-of.ts` |

### system-monitor (6)

| Glied | Zugriffe in `index.ts` | Genutzte Methoden | Wofür | Ziel | Wohin genau |
| --- | --- | --- | --- | --- | --- |
| `core.ports.processMetrics` | 1 | `appProcesses()`, `systemMemory()` | Misst CPU und Speicher der Electron-Prozesse und den Arbeitsspeicher des Rechners. | eigener Port | eigener Port (Adapter braucht Electron) |
| `core.ports.systemProcesses` | 1 | `list()` | Liefert die Prozessliste des Systems für die Schätzzeile „Claude Code“. | eigener Port | eigener Port |
| `core.terminals` | 1 | `processTrees()`, `terminalToShow(id)` | Liest die Prozessbäume der Terminals und findet für „Zeigen“ die Seite und das Ziel eines Terminals (Session oder Shell; `src/main/terminal/terminal-trees.ts:73-81`). | Operation | Sessions · lesend `sessions.processes`, für „Zeigen“ `sessions.showTerminal` (Lücke L3, Abschnitt 9; sessions/95) |
| `core.registry` | 1 | `environmentOf(owner)` für die Seite, der ein Terminal gehört (`src/main/system-monitor/measure.ts:27`); `pageShown(pageId)`, `environmentOf(page)` je Takt (`monitor.ts:98-102`); `focusPage(pageId)` | Gruppiert Terminals nach dem Ordner ihres Fensters, misst nur für sichtbare Fenster und holt ein Fenster nach vorn. | Host-Dienst | `windows` (`environmentOf(page)` für eine fremde Seite, `shown`) und Anfragekontext (`page`); das Fenster holt `sessions.showTerminal` nach vorn (E231, war V14) |
| `core.scopes` | 1 | `scopeOf(page)` | Beendet das Abo eines Fensters mit dessen Verbindung. | Host-Dienst | Anfragekontext |
| `core.log` | 1 | `error(text, error)` | Protokolliert eine gescheiterte Messung. | Host-Dienst | `log` |

### canvas (5)

| Glied | Zugriffe in `index.ts` | Genutzte Methoden | Wofür | Ziel | Wohin genau |
| --- | --- | --- | --- | --- | --- |
| `core.files` | 2 | `readText`, `kind`, `stat`, `readBytes`, `update` mit `expect`, `hash.sha1OfBytes` | Liest und speichert die Canvas-Datei und liest die Vorschau ihrer Dateiknoten samt Stand. | Host-Dienst | `files` |
| `core.images` | 1 | `forPage(page)` → `issue({ root, entry })`, `revoke(url)` | Stellt Bildadressen für Bild-Dateiknoten aus und widerruft sie. | Host-Dienst | `files` (Methode `imageUrl`; heute eigenes Glied `images`) |
| `core.registry` | 1 | `environmentOf(sender).path` | Bindet Zeigen und Speichern an den Ordner des Fensters. | Host-Dienst | Anfragekontext |
| `core.scopes` | 2 | `scopeOf(sender)` | Beendet die Wächter eines Fensters mit dessen Verbindung. | Host-Dienst | Anfragekontext |
| `core.log` | 2 | `error(text, error)` | Protokolliert Fehler beim Nachsehen nach Canvas und Dateiknoten. | Host-Dienst | `log` |

### worktrees (6)

| Glied | Zugriffe in `index.ts` | Genutzte Methoden | Wofür | Ziel | Wohin genau |
| --- | --- | --- | --- | --- | --- |
| `core.worktrees` | 2 | `rootsOf`, `commitContent`, `cleanUpPreview`, `cleanUp`, `removeWorktree`, `deleteKeptBranch`, `removeEntriesPreview`, `removeEntries`, `hasViews`, `viewsOf`, `onViewsChanged` | Räumt Worktrees auf, entfernt sie und leitet aus der Liste der Wächter `worktrees.added` und `worktrees.removed` ab. | Operation | Git (Worktrees) · lesend `git.watchWorktrees`, schreibend `worktrees.cleanUp`, `worktrees.removeWorktree`, `worktrees.removeEntries`, `worktrees.deleteKeptBranch` |
| `core.registry` | 1 | `environmentOf(sender).path` | Bindet jede Anfrage an den Ordner des Fensters. | Host-Dienst | Anfragekontext |
| `core.system` | 1 | `shell.openPath(path)` | Öffnet den Hauptordner oder einen bekannten Worktree im Dateimanager. | Host-Dienst | `system` |
| `core.worktreeHolds` | 1 | `held` als Argument von `cleanUp` und `removeWorktree` | Verhindert Aufräumen und Entfernen, solange Sessions, Shells, ein Start oder eine Vorbereitung den Worktree halten. | Operation | Git (Worktrees) · die Prüfung liegt hinter `worktrees.cleanUp` und `worktrees.removeWorktree`; ein Eigentümer mit dem Eintrag von `git` (Abschnitt 9) |
| `core.git` | 1 | `checkout.idOfWorktree(environment, folder)` | Liest die Kennung eines Worktrees für die Ereignisse. | Operation | Git · lesend |
| `core.gitFiles` | 1 | `kind(environmentPath)` | Prüft, ob der Ordner der Umgebung noch da ist, bevor eine leere Liste als Entfernen gilt. | Operation | Git · lesend |

### extension-development (11)

| Glied | Zugriffe in `index.ts` | Genutzte Methoden | Wofür | Ziel | Wohin genau |
| --- | --- | --- | --- | --- | --- |
| `core.extensionProfile` | 2 | `development()`, `saveDevelopment`, `grants()`, `grant(key, grant)` (4 von 10) | Speichert den Entwicklungsordner und die Grants der Werkzeuge „extensions“. | Operation | Einstellungen · lesend `settings.get` auf den Entwicklungsordner (trägt Rechte, E88; der Port bleibt beim Kern, E165). Gesetzt wird er nur von der Ordnerwahl `extension-development.chooseFolder` (nur der Mensch, Dialog und Prüfung der `extension.json`); über `settings.set` ist er nicht schreibbar (E213; Abschnitt 3, `settings`). Die Grants fallen mit den Werkzeugen im Server `minimap` (erweiterungen/82). |
| `core.appFiles` | 2 | `file('extensions')`, über den Port `file('extension-tools')`, `info().packaged`, `bundled(…template)` | Nennt `userData/extensions`, den Ordner der Werkzeug-Dateien und die Vorlage im App-Ordner. | Host-Dienst | `appFiles` |
| `core.files` | 1 | `readText(chosen, 'extension.json', { maxBytes })` | Prüft, ob im gewählten Ordner, der kein offener Ordner sein muss, eine `extension.json` liegt. | Host-Dienst | `files` mit der Wurzel `chosen` aus `system.chooseFolder`; sie lebt mit dem Bereich des Fensters und wird nie gespeichert |
| `core.platform` | 1 | `id` → Pfadregeln | Vergleicht Ordner nach den Pfadregeln der Plattform. | Host-Dienst | `platform` |
| `core.registry` | 1 | `!!environmentOf(sender)` | Sagt, ob das Fenster einen Ordner zeigt. | Host-Dienst | Anfragekontext |
| `core.system` | 1 | `dialog.chooseFolder(sender)` | Lässt den Nutzer den Entwicklungsordner im Ordnerdialog wählen. | Host-Dienst | `system` |
| `core.userExtensions` | 1 | `exemptionChanged()` (`index.ts:102`) | Lässt die Ausnahme von der Vertrauensfrage nach einer Wahl sofort gelten. | Operation | Einstellungen · derselbe Wechsel: Der Lader des Kerns beobachtet die Einstellung und ruft `exemptionChanged` selbst (E193). Ist `extension-development` aus, gilt keine Ausnahme (E213). |
| `core.extensionHost` | 1 | `refresh()` (`index.ts:103`) | Lässt den Erweiterungs-Host nach der Wahl neu abgleichen. | Operation | Einstellungen · derselbe Wechsel; der Kern ruft `refresh` selbst |
| `core.ports.extensionTools` | 1 | `listen`, `server`, `writeConfig` (Pipe und `--mcp-config`) | Öffnet die Pipe und schreibt die Konfigurationsdateien der Werkzeuge „extensions“. | eigene Operation | Erweiterungen · eigene Operationen im Katalog (erweiterungen/54, 55); bis dahin eigener Port |
| `core.extensionToolAnswers` | 1 | `answer(grant, op, since)`, `folderOf`, `keyOf` | Beantwortet Fragen der Werkzeuge nach den Regeln des Kerns und benennt Ordner und Schlüssel eines Grants. | eigene Operation | Erweiterungen · eigene Operationen im Katalog; die Regeln der Antworten werden ihre Handler |
| `core.quitting` | 1 | `quitting()` | Lässt beim Beenden die Grant-Dateien stehen; nur Abschalten schreibt `switched-off`. | Host-Dienst | Bereich der Erweiterung (`scope`): Grund des Endes (`quit` oder `switched-off`) |

### design-studio (17)

| Glied | Zugriffe in `index.ts` | Genutzte Methoden | Wofür | Ziel | Wohin genau |
| --- | --- | --- | --- | --- | --- |
| `core.studioInventory` | 3 | `studioInventory(root)` | Zeigt dem Fenster die Laufzeiten und Wächter seiner Umgebung. | Operation | App (Laufzeit-Inventar) · lesend; Lücke: kein Eintrag des Fenstervertrags außer der eigenen Route `studio.inventory` (Abschnitt 9) |
| `core.ports.captureStore` | 4 | Fabrik `captureStore(file)`; das Objekt geht an `guests.register` | Gibt den Gästen des Kerns die Ablage der Aufnahmen in den App-Daten. | eigener Port | eigener Port (aus `appFiles` gebaut) |
| `core.ports.studioTool` | 4 | `listen`, `server`, `writeConfig` (Pipe und `--mcp-config`) | Pipe und Konfigurationsdateien für das Werkzeug `report_result` einer aus dem Studio gestarteten Session. | eigene Operation | Studio · eigene Operation im Katalog (design-studio/31); bis dahin eigener Port |
| `core.studioProfile` | 4 | `assignments.of/assign`, `journal.of/put/patch`, `activeRule`, `selectRule`, `sessions()`, `remember` | Hält Zuordnung Prototyp zu Session, Journal der Aufträge, gewählte Regel und gemerkte Werkzeug-Sessions im Profil. | Host-Dienst | `profile` (eigene Dokumente) |
| `core.appFiles` | 4 | `file('studio-captures', …)`, `file('studio-tool')`, `info().packaged` (über die Ports) | Nennt die Ordner der App-Daten für Aufnahmen und Werkzeug-Konfigurationen. | Host-Dienst | `appFiles` |
| `core.files` | 4 | `readText`, `readTextAt` (`studio-design-systems.ts:135,214`), `update`, `createExclusive`, `makeFolder`, `remove`, `removeEmptyFolder`, `list`, `kind`, `hash.sha256OfText` | Liest und schreibt Prototypen, Notizen, Aufträge, Designsysteme und Produktmodell unter `.minimap/studio/`, auch in Worktrees von Sessions und in einer Datei aus dem Dateidialog. | Host-Dienst | `files` mit den Wurzeln `environment`, `worktree` und `chosen` (die Datei aus `system.chooseFile`) |
| `core.watcher` | 3 | `watch(root, rule, on, source?)` → `close()` an 8 Stellen | Beobachtet je Fenster die Ordner des Studios und meldet nach einer Änderung den Stand neu. | Host-Dienst | `files` (Methode `watch`) |
| `core.registry` | 4 | `environmentOf`, `environmentPages()`, `focusedPage()` | Nennt den Ordner des Fensters je Anfrage und für den Dev-Browser die Fenster einer Umgebung und das mit Fokus. | Host-Dienst | Anfragekontext und `windows` (Fensterliste) |
| `core.log` | 3 | `error(operation, error)` | Schreibt Fehler beim Lesen, Schreiben, Beobachten und Zustellen ins Protokoll. | Host-Dienst | `log` |
| `core.list` | 6 | `environmentSessions`, `listedNow`, `listedAfresh`, `lastTurnInterrupted` | Liest die Sessions der Umgebung für Zuordnung, Worktree-Wurzel und die Frage, ob eine Session frei ist. | Operation | Sessions · lesend `sessions.list`, `sessions.get` |
| `core.terminals` | 3 | `terminalForInput(id)` → `screen()`, `write(data)`; `isChanging`, `beginPrompt`, `endPrompt` (`studio-handoffs.ts:116-119`, `src/main/studio/handoff-queue.ts:171-178`) | Tippt den Verweis auf einen Auftrag in die Eingabe einer laufenden Terminal-Session, mit Tippsperre. | Operation | Sessions · schreibend `sessions.typePrompt`, nur für `owner` (E194, E211). Bei einer belegten Session antwortet sie sofort mit „Wartet“, und der Kern hält den Auftrag ohne Aufrufer, bis das Terminal frei ist (E216, E226); zurückgenommen wird über `sessions.withdrawPrompt` (V16; Abschnitt 10) |
| `core.platform` | 4 | `id` → Pfadregeln | Vergleicht Ordner und bildet relative Pfade nach den Regeln der Plattform. | Host-Dienst | `platform` |
| `core.cli` | 3 | `listAgents()` → `sessionId`, `pid` | Liest die PID einer Session, damit das Gateway den MCP-Prozess seiner Session zuordnet. | eigene Operation | Studio · entfällt mit dem Werkzeug im Server `minimap` (das Tor kennt den Aufrufer am Token) |
| `core.scopes` | 5 | `scopeOf(connection)` → `own`, Schlüssel für Zustand je Fenster | Lässt Wächter, Prüftab-Freigaben und gemerkte Dateiwahl mit dem Fenster enden. | Host-Dienst | Anfragekontext |
| `core.system` | 4 | `dialog.chooseFile(sender, { name: 'DESIGN.md', extensions: ['md'] })` | Öffnet die Dateiwahl des Systems beim Importieren eines Designsystems. | Host-Dienst | `system` |
| `core.guests` | 4 | `register(…)`, `isChat(id)`, `studio.checkTab/closeTab/runCheck/onHostEvent/navigate/discardCapture/linkCapture/removeNoteCaptures` | Meldet Quellen und Ablage des Studios bei den Gästen an und steuert den Prüftab. | Host-Dienst | `guests` (nur Kern) |
| `core.localTools` | 4 | `offerStudio(tool.inProcess)` | Bietet das Werkzeug `report_result` im Prozess der Ollama-Schleife an, solange das Studio läuft. | Fähigkeit | `session-tools` (bestehend): um das Werkzeug im Prozess ergänzen |

### studio-assistants (4)

| Glied | Zugriffe in `index.ts` | Genutzte Methoden | Wofür | Ziel | Wohin genau |
| --- | --- | --- | --- | --- | --- |
| `core.assistants` | 1 | Bündel aus zehn Teilen: `provider.turns.startTurn`, `lease`, `promptText`, `providers.resolve`, `policy.allows`, `accounts.of`, dazu `registry`, `files`, `dialog`, `scopeOf` | Führt die Züge der Interviews, Clickdummy und Recherche einer Idee und die Modellvorschläge über den Anbieter, mit Rückfrage und Terminal-Leasing. | Operation | Sessions und Anbieter · schreibend (Züge), Prompts · lesend; `registry`, `files`, `dialog`, `scopeOf` aus dem Bündel werden Host-Dienste |
| `core.research` | 3 | `interviews()`, `research()`, `drafts()`, `evidence()` je mit `.value` und `.save()` | Liest und speichert Interviews, Recherche-Pool, Persona-Entwürfe und Belege im Profil. | Host-Dienst | `profile` (eigene Dokumente) |
| `core.files` | 1 | `list`, `readText`, `makeFolder`, `createExclusive`, `update` | Liest und schreibt Personas unter `.minimap/studio/personas/` mit Versionsprüfung. | Host-Dienst | `files` |
| `core.registry` | 2 | `environmentOf(sender)?.path` | Prüft, dass die Anfrage zur Umgebung des Fensters gehört. | Host-Dienst | Anfragekontext |

### inbox (30)

| Glied | Zugriffe in `index.ts` | Genutzte Methoden | Wofür | Ziel | Wohin genau |
| --- | --- | --- | --- | --- | --- |
| `core.ports.systemNotice` | 6 | Funktion `({ title, body })` | Zeigt einen stillen Systemhinweis mit der Zahl neuer Inbox-Aktionen. | Host-Dienst | `attention` (nur Kern) |
| `core.ports.inboxHost` | 5 | `journal(kind)`, `elect`, `inspectJournal`, `canonical`, `bind`, `issueTurn` | Bindet den Inbox-Stamm, wählt den einen Schreiber je Stamm und öffnet die geschützten Journale. | eigener Port | eigener Port (auch vom Prozess `inbox-stdio` genutzt) |
| `core.ports.inboxJournal` | 6 | Fabrik, `inspect()`, Journal `lines/append/close/backup` | Liest vor dem Start die Sessions aus den Journalen und dient ohne Host als Zustelljournal. | eigener Port | eigener Port |
| `core.policy` | 3 | `turns(…)`, `accountStop`, `automation` | Legt die Regeln des Ordners um die Turns und prüft vor dem Fortsetzen Konto und Automatik. | Operation | Anbieter (Richtlinie) · lesend; die Regeln um einen Turn greifen im Tor |
| `core.inboxProfile` | 6 | alle 18 Methoden (`access`, `role`, `setup`, `templates`, `background`, `view`, `deferrals`, `draft`, je mit Speichern, dazu `backup` und `hasDraft`; `src/main/ports/inbox-profile.ts:29-48`) | Speichert Freigaben, Rollen, Einrichtung, Ansicht, Zurückgestelltes und Entwürfe der Inbox im Profil. | Host-Dienst | `profile` (eigene Dokumente) für Einrichtung, Vorlagen, Ansicht, Zurückgestelltes, Entwürfe und Sicherungen (12 der 18 Methoden). Rolle, Vertrauen und Hintergrund (`role`, `saveRole`, `access`, `saveAccess`, `background`, `setBackground`) laufen über die Einstellungsschicht mit dem Merkmal „trägt Rechte“ (E214, E125): gelesen über `settings`, Vertrauen und Hintergrund geschrieben nur vom Besitzer über die Operation `settings.set`, die Rolle nur vom Handler von `inbox.reviewRoles` (E233). Die Erteilungen in `access` (`entries`) sind ein Register (E136; Vorschlag V7 in Abschnitt 3, `profile`). |
| `core.reviewProfile` | 5 | `documents.notes`, `documents.journals`, `links`, `saveLink` | Verknüpft Prüfnotizen der Tickets mit ihren Inbox-Chats. | Operation | Board (Prüfung) · lesend `workflow.reviewNotes`; die Verknüpfung Notiz zu Chat ist eine Lücke (Abschnitt 9) |
| `core.appFiles` | 5 | `file()`, `file('templates')`, `info().packaged`, `bundled(…minimap-inbox)` | Liefert den Nutzerdatenordner für Journale und lokale Vorlagen und den Pfad des Programms `minimap-inbox`. | Host-Dienst | `appFiles` |
| `core.files` | 4 | `readText`, `readBytes`, `list`, `kind`, `childNames`, `checkReference`, `makeFolder`, `createExclusive`, `update`, `remove`, `hash.sha256OfText`, `folderAt` (`autopilot.ts:75`) | Liest und schreibt Chats, Profile und Einrichtung unter `.minimap/` und prüft, ob der Arbeitsordner einer Session noch da ist. | Host-Dienst | `files` mit den Wurzeln `environment` und `worktree`. Die Session-Vorlagen in den App-Daten liest die Inbox nicht selbst (Abschnitt 3, `Root`). |
| `core.gitFiles` | 3 | `kind(path)`, `readText(path)` | Liest `.git`-Dateien für den Stamm der Inbox und prüft, ob das Inbox-Programm installiert ist. | Operation | Git · lesend |
| `core.git` | 3 | `checkout.settled`, `inbox.listWorktrees`, `inbox.trackedInbox` | Liest den festen HEAD, die Worktrees und die verfolgten Inbox-Dateien. | Operation | Git · lesend |
| `core.watcher` | 3 | `watch(root, inboxWatchRule, cb)` | Beobachtet `.minimap/chats` je Stamm für Lesemodell und Warten über MCP. | Host-Dienst | `files` (Methode `watch`) |
| `core.log` | 6 | `error(operation, error)` | Meldet Fehler der Inbox mit Fehlerobjekt ins Protokoll. | Host-Dienst | `log` |
| `core.agentProvider` | 3 | `turns.startTurn`, `authStatus()`, `sessions.backgroundTurns` (`stop`, `resume`), `sessions.listAgents`, `sessions.accountOf` | Startet die Turns der Zustellung und hält oder weckt Hintergrund-Sessions für Rückfragen. | Operation | Sessions (Harness) · schreibend |
| `core.providers` | 3 | `agent(id)` | Findet je Profil-Anbieter oder Konto den passenden Anbieter. | Operation | Anbieter · lesend |
| `core.unattendedAccount` | 3 | `of(root)`, `hold(account, root)` | Nennt das Standardkonto des Ordners und ob es gerade gesperrt ist. | Operation | Anbieter (Konten) · lesend |
| `core.platform` | 6 | `id` | Vergleicht Ordnerpfade nach System und wählt `minimap-inbox.exe` unter Windows. | Host-Dienst | `platform` |
| `core.terminals` | 3 | `isAttached`, `withBackgroundLease` (`parts.ts:93`), `stopSession`, `closeTerminal`, `isTyping` (`take-over.ts:22-26`) | Leiht eine Session für Hintergrundarbeit und trennt ihr Terminal, ohne dass zwei Prozesse schreiben. | Operation | Sessions · schreibend; Lücke: keine Operation zum Leihen und Übernehmen (Abschnitt 9) |
| `core.sessionTools` | 4 | `all('session-tools')` → `wake({ sessionId })` | Frischt die Werkzeugsätze einer gestoppten Session vor dem Wecken auf. | Operation | Sessions · schreibend: Das Auffrischen gehört in die Operation zum Fortsetzen; das Glied entfällt |
| `core.list` | 5 | `listedAfresh`, `cwdInEnvironment`, `inRemovedWorktree`, `whereabouts`, `continuationOf`, `sessionIdOfAttachId`, `sessionHistory`, `pushNow`, `forgetLocation`, `schedulePush` | Prüft, ob eine Session belegt, bekannt oder gestoppt ist, und liest ihren Verlauf. | Operation | Sessions · lesend, drei Aufrufe schreibend (Liste auffrischen) |
| `core.registry` | 8 | `focusedPage()`, `environmentOf`, `environmentPages()`, `showPluginAttention(root, ids)` | Bindet jede Anfrage an den Ordner ihres Fensters und meldet Wartendes an Titel und Dock. | Host-Dienst | Anfragekontext, `windows` (Fensterliste) und `attention` |
| `core.scopes` | 4 | `scopeOf(sender)` | Hängt die Abos einer Seite an den Bereich ihrer Verbindung. | Host-Dienst | Anfragekontext |
| `core.tray` | 5 | `available()`, `refresh()` | Fragt, ob es einen Tray gibt, und lässt ihn neu zeichnen. | Host-Dienst | `attention` (nur Kern; der Abschnitt selbst bleibt der Beitrag `tray`) |
| `core.ports.inboxHttpServer` | 5 | Fabrik `(parts) => server`, `dispose()` | Baut den Server `/mcp/inbox` für den MCP-Endpunkt der App. | eigene Operation | Inbox · eigene Operationen im Katalog (agent-inbox/63) |
| `core.mcpEndpoint` | 4 | `mount('inbox', server)` | Hängt den Server `/mcp/inbox` am Endpunkt ein und wieder aus. | eigene Operation | Inbox · entfällt mit den Operationen im Server `minimap` |
| `core.settings` | 4 | `get('mcpServerInbox')`, `onSet(listener)` | Folgt dem Schalter `mcpServerInbox`, einem Schlüssel des Kerns. | eigene Operation | Inbox · entfällt mit dem eigenen Server. Den Schalter liest danach der Server `minimap` im Kern, nicht die Erweiterung. |
| `core.contributions` | 5 | `workflowDecisions().verdict(…)`, `interactionSessions.wake(id)` (auf #351 nur noch `workflowDecisions`, `inbox/index.ts:107` auf #351; das Wecken ruft dort `sessionServerFiles.wake`) | Holt Entscheidungen der Interaktionsseiten und frischt deren Token vor dem Wecken auf. | Operation | Interaktionen · lesend (Entscheidung, `interactions.decision`); das Wecken gehört in die Operation zum Fortsetzen (E139) |
| `core.autopilot` | 5 | `stateOf(root).runs` | Liest die Läufe des Autopiloten, um wartende und beendete Läufe zu erkennen. | Operation | Autopilot · lesend `autopilot.state` |
| `core.autopilotDecisions` | 4 | `list`, `update`, `register` | Führt Buch über Läufe, die auf eine benannte Entscheidung warten. | Operation | Autopilot · lesend und schreibend; der Port bleibt beim Kern (E165, gelesen in `src/main/autopilot/deciding-sessions.ts`); Lücke: keine Operation (Abschnitt 9) |
| `core.autopilotQuestions` | 5 | `list`, `register`, `find`, `update` | Führt Buch über die Rückfragen der Autopilot-Läufe. | Operation | Autopilot · lesend und schreibend; der Port bleibt beim Kern (E165); Lücke wie oben; erweiterungen/40 prüft den Port vorher |
| `core.prompts` | 3 | `filled(id)` für `inbox.*` und `turn.decision` (`parts.ts:173`) | Liefert die Prompttexte der Turns in der Sprache der App. | Operation | Prompts · lesend `prompts.texts`, gefüllt wie bei `git` |

### interactions (13)

| Glied | Zugriffe in `index.ts` | Genutzte Methoden | Wofür | Ziel | Wohin genau |
| --- | --- | --- | --- | --- | --- |
| `core.platform` | 12 | `id` → Pfadregeln | Vergleicht Ordner von Umgebung, Worktree und Lauf nach den Pfadregeln des Systems. | Host-Dienst | `platform` |
| `core.interactionProfile` | 12 | `questions(…)`, `settings`, `templates`, `components`, `sessions`, `pins`, `links` je mit `read` und `update` (`src/main/ports/interaction-profile.ts:20-35`) | Hält Fragen, Wahl je Umgebung, Vorlagen, Komponenten, Pins, Verknüpfungen und Session-Dateien im Profil. | Host-Dienst | `profile` für fünf Dokumente (Vorlagen, Komponenten, Sessions, Pins, Verknüpfungen). Die Wahl je Umgebung (`settings`, der Schalter der Interaktionen) läuft über die Einstellungsschicht mit dem Merkmal „trägt Rechte“ (E214): gelesen über `settings`, geschrieben nur vom Besitzer über `settings.set`. `questions(…)` liefert den `InteractionStore`, der ein Port bleibt (Abschnitt 3, `profile`) |
| `core.studioProfile` | 12 | `assignments.of(environment)[prototypeId]` | Findet die Session, der ein Studio-Prototyp zugeordnet ist. | Operation | Studio · lesend |
| `core.appFiles` | 12 | über die Ports: `file('interaction-packages')`, `file('interactions-tool')`, `info().packaged` | Nennt den Adaptern die Ordner der Pakete und des Werkzeugs in den App-Daten. | Host-Dienst | `appFiles` |
| `core.log` | 12 | `error(operation, error)` | Schreibt Fehler von Pipe, Paketen, Gästen und Session-Dateien ins Protokoll. | Host-Dienst | `log` |
| `core.registry` | 12 | `environmentOf(sender)?.path`, `environmentPages()` | Ordnet jede Anfrage dem Ordner ihres Fensters zu und nennt die offenen Umgebungen für einen Lauf. | Host-Dienst | Anfragekontext und `windows` (Fensterliste) |
| `core.opener` | 12 | `recentEnvironments()` in `placesOf` (`parts.ts:121-127`), gerufen beim Start eines Laufs (`parts.ts:224`) | Nimmt die zuletzt geöffneten Umgebungen als Kandidaten für die Umgebung eines Laufs. | Operation | App · lesend `environments.recent`. **Auf #351 gibt es das Glied nicht mehr:** `placesOf` liegt dort im Kern (`src/main/agent-api/environment-of.ts:77-84` auf #351). Kein Ticket baut dafür (Abschnitt 10). |
| `core.worktrees` | 12 | `rootsOf(environmentPath)` | Zählt die Worktrees einer Umgebung mit zu ihr, bei Läufen und bei jeder Fensteranfrage. | Operation | Git (Worktrees) · lesend `git.watchWorktrees`. **Auf #351 gibt es das Glied nicht mehr** (derselbe Umzug von `placesOf`). Kein Ticket baut dafür. |
| `core.scopes` | 12 | `scopeOf(window)` → `own` | Schließt die Gäste eines Fensters, wenn dessen Verbindung endet. | Host-Dienst | Anfragekontext |
| `core.settings` | 12 | `get('interactionsDefault')`, `get('interactionsSkill')`, `onSet` | Liest Vorgabe und Skill-Schalter und reagiert sofort, wenn die Vorgabe wechselt. | Host-Dienst | `settings` (eigene Schlüssel, mit `watch`). `interactionsDefault` trägt Rechte (E132) und ist am Dienst nur lesbar. |
| `core.files` | 12 | `list`, `readText`, `update`, `makeFolder`, `createExclusive`, `remove` | Liest und schreibt Spezifikation, Teamvorlagen unter `.minimap/templates/` und die Kopie ins Studio. | Host-Dienst | `files` |
| `core.contributions` | 12 | `handoverInbox()` → `recipients`, `deliver`; `decisionWaits(wait)` | Übergibt eine Frage über die Inbox an einen Agenten und meldet jedes Warten einer Session weiter. | Operation | Inbox · lesend (Empfänger), schreibend (Zustellung); das Warten wird ein Ereignis der Interaktionen (E139) |
| `core.system` | 12 | `dialog.chooseSaveFile(page, { suggestedName, extension })` | Fragt im Speicherdialog nach der Zieldatei eines Exports. | Host-Dienst | `system` |

### pull-requests (11)

| Glied | Zugriffe in `index.ts` | Genutzte Methoden | Wofür | Ziel | Wohin genau |
| --- | --- | --- | --- | --- | --- |
| `core.git` | 3 | `workflow.listWorktrees/tip/currentBranch`, `nativeFolders.list`, `nativeFolders.claimWriter`, `worktrees.create` | Ordnet Branches ihren Arbeitskopien zu, legt den Worktree eines neuen PR an und belegt Arbeitskopien vor Push, Merge und Ticket-Kopie. | Operation | Git · lesend und schreibend (Worktree anlegen); die Schreibreservierung gehört zu Sessions |
| `core.files` | 3 | `list`, `readText`, `kind`, `makeFolder`, `writeText`, `createExclusive`, `hash.sha256OfText` | Liest und schreibt die PR-Datensätze unter `.minimap/pull-requests/` und kopiert freigegebene Tickets in die Arbeitskopie des PR. | Host-Dienst | `files` (Wurzeln `environment` und `worktree`) |
| `core.prProfile` | 3 | `records.read()`, `records.change(fn)` | Hält Rangfolge, Favoriten, Befunde, Freigaben und die Bindung der persönlichen Arbeitskopie je Projekt. | Operation | Git (Pull Requests) · `pullRequests.list`, `pullRequests.inspect`, `pullRequests.change`, `pullRequests.personal`; der Port bleibt beim Kern (E165, gelesen in `src/main/app/autopilot-parts.ts:60-66`), der Handler liest ihn dort |
| `core.workflows` | 3 | `runs.read()` über `createWorkflowRuns(…).list()` | Liest die Workflow-Läufe, um den Stand der Prüfkriterien der Tickets eines PR zu bewerten. | Operation | Workflows · lesend `workflowRuns.list` |
| `core.workContexts` | 3 | `projectId`, `as(user).read/create`, `assign`, `assignments`, `links` | Bindet einen PR an seinen Arbeitsstand und dessen Arbeitskopie und legt den Stand der persönlichen Arbeitskopie an. | Operation | Arbeitsstände · `workContexts.read`, `create`, `assign`, `assignments`, `links` |
| `core.ports.pullRequestGit` | 4 | `workflows?`, `run`, `inspect`, `interact?`, `sync` | Führt Abgleich, Vergleich, Push, Veröffentlichen und Merge über Git und GitHub aus. | eigener Port | eigener Port (`gh` und Git) |
| `core.ports.prPersonalGit` | 3 | `once`, `username`, `checkout`, `advance` | Richtet die persönliche Arbeitskopie `workspaces/<user>` ein und zieht sie auf `main` nach. | eigener Port | eigener Port |
| `core.board` | 3 | `read(root, config.root)` | Liest das Board, um nur Tickets freizugeben, die das Paket nennt und die dort stehen. | Operation | Board · lesend `workflow.show` |
| `core.boardConfig` | 3 | `read(environmentPath, defaults)` | Liefert den Basisordner des Boards, wenn das Repo keine eigene Konfiguration hat. | Operation | Board · lesend `workflow.config` |
| `core.autopilot` | 4 | `touch(path)` | Weckt den Autopiloten, wenn sich ein PR geändert hat. | Operation | Autopilot · kein Aufruf, sondern ein Ereignis des Katalogs: `pull-requests.changed`, das der Autopilot abonniert (Abschnitt 9) |
| `core.registry` | 5 | `environmentOf(sender)` → `.path`, `.sandbox` | Bindet jede Anfrage an den Ordner des Fensters und lehnt die persönliche Arbeitskopie in einer Sandbox ab. | Host-Dienst | Anfragekontext |

### Stand nach #351 (123)

Pull Request #351 ändert die Liste an fünf Stellen; der Lauf von Schritt 10 startet erst, wenn #351 in `main` liegt (E109). Die Spalte „Stand“ sagt, ob der Eintrag dort neu ist oder fällt. Alle Zeilen und Methoden dieser Tabelle sind auf #351 gelesen.

| Erweiterung | Glied | Stand | Genutzte Methoden | Ziel | Wohin genau |
| --- | --- | --- | --- | --- | --- |
| inbox | `core.sessionServerFiles` | neu | `wake(id)` vor dem Wecken einer Session, nach `wakeSessionTools` (`inbox/index.ts:196-199`); der Port schreibt die Datei für `--mcp-config` der Session mit neuem Token (`src/main/ports/session-server-files.ts:18-19`) | Operation | Sessions · schreibend: geht in `sessions.start` mit Kennung auf (E114). Das Fortsetzen stellt Werkzeugsätze und Token im Handler selbst frisch aus, wie beim Glied `sessionTools`. Kriterium in erweiterungen/77 |
| interactions | `core.agentRuns` | neu | `() => readonly LiveRun[]` (`interactions/index.ts:67,118`); daraus `boundCaller(environment, session)` und `live()` (`interactions/agent-runs.ts:31-53`), gerufen in `studio-exchange.ts:35` und für die Rückfrage vor dem Abschalten (`index.ts:307`) | Operation | Agenten-API · lesend: die Läufe mit gültigem Token einer Umgebung, `agentAccess.runs` (Vorschlag V9; Stufe `see`, kein Tokenwert in der Antwort). Baut und entfernt erweiterungen/85 |
| interactions | `core.sessionServerFiles` | neu | nur `!!parts.sessionServerFiles` für `available` (`interactions/index.ts:135`); das Feld nennt `start` (`:221`), einen Aufruf von `start` oder `wake` findet `git grep` unter `src/main/ipc/plugins/interactions` nicht | Operation | Agenten-API · lesend: ob dieser Build den Server `minimap` für eigene Sessions startet, als Feld von `core.status` (Vorschlag V9: `sessionServer`). Baut und entfernt erweiterungen/85 |
| interactions | `core.opener` | fällt | – | Operation | entfällt mit #351 (Zeile oben) |
| interactions | `core.worktrees` | fällt | – | Operation | entfällt mit #351 (Zeile oben) |

Was #351 sonst an der Fläche der Erweiterungen ändert:

- **Sieben statt neun Ports der Interaktionen:** `InteractionPorts` hat auf #351 `interactionGuests`, `interactionPackages`, `interactionSnapshots`, `interactionFileCopies`, `networkTransport`, `interactionExportRenderer` und `interactionExportFiles` (`interactions/parts.ts:66-98` auf #351); `canonicalPath` und `interactionsTool` gibt es dort nicht mehr (Abschnitt 8).
- **Ein weiterer Zugriff auf `core`:** `operationsOn: interactionsOn` (`interactions/index.ts:300` auf #351) sagt dem Tor, für welche Umgebung die Operationen der Erweiterung an sind, und liest dafür `interactionProfile.settings` und zwei eigene Einstellungen aus `core` (`interactions/operations.ts:83-98` auf #351). Kein neues Glied, aber derselbe Wert wie in E214: Nach dem Umbau liest `interactionsOn` ihn über den Dienst `settings` (erweiterungen/72).
- **`contributions` der Inbox** trägt auf #351 nur noch `workflowDecisions` (`inbox/index.ts:107` auf #351).
- **Kennungen eigener Operationen:** Eine Operation, die eine Kern-Erweiterung beiträgt, beginnt auf #351 mit der Kennung der Erweiterung (`PluginOperation`, `src/shared/plugins/define.ts:255` auf #351); das ändert drei Kennungen in Abschnitt 9.
- **`placesOf` im Kern:** `src/main/agent-api/environment-of.ts:67-84` auf #351; `src/main/interaction-mcp/launch.ts` und `session-tool.ts` gibt es dort nicht (Abschnitt 10).

### Stand nach #352

Pull Request #352 bringt einen Eintrag dazu. Er zählt in keiner Summe der Tabellen oben.

| Erweiterung | Glied | Stand | Genutzte Methoden | Ziel | Wohin genau |
| --- | --- | --- | --- | --- | --- |
| inbox | `core.ports.inboxBundling` | neu | keine; der Wert (`BundlePolicy`) geht an die Zustellung (`inbox/index.ts:205`) und kürzt die Ruhefenster im Testbuild (agent-inbox/55) | eigener Port | eigener Port wie `ports.inboxHost` (E249); baut erweiterungen/71 |

### Stand nach #333

Pull Request #333 (Autopiloten) bringt `pull-requests` zwei Einträge. Beide Ziele sind Vorschlag V23; sie zählen in keiner Summe der Tabellen oben, nur in der Nachzählung unten.

| Erweiterung | Glied | Stand | Genutzte Methoden | Ziel | Wohin genau |
| --- | --- | --- | --- | --- | --- |
| pull-requests | `core.machine` | neu | `identity()` (`pull-requests/index.ts:73`): Kennung und Bezeichnung dieses Rechners, die `createPullRequestClaims` für seinen Anspruch braucht (workflows/85, ADR `0052`) | Operation | Git (Pull Requests) · die Handler von `pullRequests.claim`, `releaseClaim` und `claims` liegen beim Fachcode im Kern (E192) und lesen den Rechner dort, wie `prProfile`; die Erweiterung ruft dafür nichts. Entfernt erweiterungen/81 |
| pull-requests | `core.settings` | neu | `get('pullRequestsAtOnce')` und `onSet` (`pull-requests/index.ts:75,85`), `get('pullRequestsInterval')` (`pull-requests/events.ts:71`); beide Schlüssel erklärt die Erweiterung selbst (`src/shared/plugins/pull-requests/index.ts:17,19`) | Host-Dienst | `settings`, `get` und `watch` für eigene Schlüssel, wie bei harness-details. Den Dienst baut erweiterungen/65; entfernt erweiterungen/81 |

### Nachgezählt auf dem Umbau (25. Dezember 2026)

Gezählt auf `84c76d0be`, nach #351, #352, #333 und erweiterungen/63. Jeder Eintrag der Liste steht in genau einer Tabelle dieses Abschnitts oder unter den sieben Ports der Interaktionen (Abschnitt 8); Zeilen ohne Eintrag sind nur die entfallenen (`git` `terminals` und `sessions`, `interactions` `opener` und `worktrees`).

| Erweiterung | Einträge | Host-Dienst | Operation | eigene Operation | eigener Port | Fähigkeit |
| --- | --- | --- | --- | --- | --- | --- |
| harness-details | 3 | 2 | 1 | | | |
| git | 14 | 5 | 9 | | | |
| system-monitor | 6 | 3 | 1 | | 2 | |
| canvas | 5 | 5 | | | | |
| worktrees | 6 | 2 | 4 | | | |
| extension-development | 11 | 6 | 3 | 2 | | |
| design-studio | 17 | 10 | 3 | 2 | 1 | 1 |
| studio-assistants | 4 | 3 | 1 | | | |
| inbox | 32 | 10 | 16 | 3 | 3 | |
| interactions | 20 | 9 | 4 | | 7 | |
| pull-requests | 13 | 3 | 8 | | 2 | |
| **Summe** | **131** | **58** | **50** | **7** | **15** | **1** |

Mit Pull Request #79 kommen die zwei Einträge des nächsten Abschnitts dazu: 133 Einträge, `canvas` 7, davon 59 Host-Dienste und 16 eigene Ports.

### Stand nach #79

Pull Request #79 (Whiteboard-Bibliothek) bringt bei `canvas` zwei Einträge dazu, sieben statt fünf; die Liste hat auf `e4078a750` 133 Einträge. Sie zählen in keiner Summe der Tabellen oben. Beide fallen in erweiterungen/57.

| Erweiterung | Glied | Stand | Genutzte Methoden | Ziel | Wohin genau |
| --- | --- | --- | --- | --- | --- |
| canvas | `core.ports.whiteboardProfile` | neu | Fabrik `whiteboardProfile(file, log)`; `index` und `views`, je `read` und `change` (`src/main/ports/whiteboard-profile.ts`) | Host-Dienst | `profile`, zwei Dokumente mit `per: 'app'`: `whiteboards-personal.json` und `whiteboard-views.json`. Den Teil des Dienstes baut erweiterungen/57 |
| canvas | `core.appFiles` | neu | `file()`, `file('whiteboards')` | eigener Port | `ports.whiteboardStore` an `context.ports` (Name ist Vorschlag): ein Datei-Zugang, fest an `whiteboards/` im Profil gebunden. Baut erweiterungen/57 |

**Warum `profile` und kein eigener Port für die zwei Dokumente.** Die Regel oben entscheidet: „Profil als Ablage für Dokumente, die nur die Erweiterung liest“ ist ein **Host-Dienst**. E137 nennt `profile` als Dienst, und E165 begrenzt ihn auf „Dokumente, die allein die Erweiterung liest und schreibt“. Das trifft zu: Im Hauptprozess liest und schreibt sie nur `src/main/ipc/plugins/canvas/library/`. Der Kern kennt ihre Namen nur in den Regeln beim Entfernen eines Ordners (`src/main/adapters/app-data/folder-rules.ts`), wie die Dokumente der Inbox und des Studios auch. Ihre Form ist die des Dienstes, `read` und `change`; der Grund, aus dem `InteractionStore` ein Port bleibt („Das passt nicht hinter `read` und `update`“), gilt hier nicht.

**Warum in 57 und nicht in 68.** 68 hängt an 95, und 95 hängt an 57: 57 → 68 → 95 → 57 wäre ein Zirkel. Der Dienst muss aber nicht in einem Ticket entstehen. So ist es bei `files` („Anlegen, Löschen und Worktrees mit erweiterungen/67, gewählte Ordner und Dateien mit erweiterungen/66“) und bei `windows` („den Rest des Dienstes baut 65“, erweiterungen/95) schon geschnitten. Die übrigen Blocker von 68 (app-rahmen/122, 139, 140) betreffen Rolle, Vertrauen, Hintergrund und die Wahl der Interaktionen, also Werte mit Rechten; die zwei Dokumente tragen keine. Kein vorhandenes Kriterium von 57 oder 68 ändert seinen Sinn: 57 hält danach keinen Eintrag mehr und bekommt drei Kriterien dazu, und 68 prüft den ganzen Dienst.

**Verworfen: ein Port für Dokumente und Ordner zusammen.** Er ginge auch ohne Zirkel, legte aber zwei Dokumente neben den Dienst, den E137 dafür nennt, und müsste das mit einer engen Lesart von E165 begründen.

**Warum der Ordner ein eigener Port ist.** E138: „`files` erreicht nur Wurzeln, die der Host ausstellt: die Umgebung, ihre Worktrees und die Antwort eines Dialogs.“ Abschnitt 3 sagt dazu „Keine vierte Wurzel in den App-Daten“ und nennt für das, was Erweiterungen dort halten, „`appFiles` und ihre eigenen Ports, nicht über `files`“. Der Dienst `appFiles` gibt nur einen Pfad, mit dem `files` nichts anfangen kann, und kommt erst mit erweiterungen/66, das über 95 an 57 hängt. Nach der Regel oben bleibt der eigene Port: Nur `canvas` braucht ihn, und er hält keinen Zustand des Kerns.

Dazu ändert #79:

- `core.files` von `canvas` ruft auch `list`, `makeFolder`, `remove` mit `expect` und `checkReference`, in der Umgebung und (ohne `checkReference`) im Ordner der persönlichen Whiteboards; dieser zweite Teil geht an den Port. Bilder kommen immer aus der Umgebung, auch bei einem persönlichen Board (`library/watch.ts`).
- `profile.update` muss eine abgewiesene Änderung kennen: Der Index antwortet dann mit einem Grund und schreibt nichts (`library/index-store.ts`). Gibt `change` den Inhalt unverändert zurück, schreibt der Dienst nicht, wie `unchanged` am Port (`stored-content.ts`).
- Direkte Importe kommen aus `src/main/whiteboards` dazu (erweiterungen/90).

### Stand nach #336

Pull Request #336 (Azure DevOps) bringt elf Einträge: neun für die neue Kern-Erweiterung `azure-devops`, zwei für `pull-requests`. Auf `origin/main` (`b26e44f0d`) hat die Liste 139 Einträge, davor 128 (dort fehlt erweiterungen/63); auf dem Umbau werden aus 133 nach dem Merge 144. Alle Ziele sind Vorschlag V24; sie zählen in keiner Summe der Tabellen oben.

| Erweiterung | Glied | Genutzte Methoden | Ziel | Wohin genau |
| --- | --- | --- | --- | --- |
| azure-devops | `core.files` | `readText`, `update` und `remove` mit `expect`, `makeFolder`, `list` mit Stempel, `hash.sha256OfText` | Host-Dienst | `files` in der Umgebung; `.minimap/azure-devops/` ist kein gesperrter Pfad (E191). Entfernt azure-devops/19 |
| azure-devops | `core.watcher` | `watch` auf `.minimap/azure-devops/` | Host-Dienst | `files` (`watch`). Entfernt azure-devops/19 |
| azure-devops | `core.registry` | `environmentOf(sender)`, `environmentPages()` | Host-Dienst | Anfragekontext und `windows` (erweiterungen/65). Entfernt azure-devops/19 |
| azure-devops | `core.scopes` | `scopeOf(sender)` | Host-Dienst | Anfragekontext. Entfernt azure-devops/19 |
| azure-devops | `core.log` | `error(text, error)` | Host-Dienst | `log`. Entfernt azure-devops/19 |
| azure-devops | `core.appFiles` | `file('azure-devops')`, an die zwei Ports gereicht | Host-Dienst | `appFiles` (erweiterungen/66), wie `extension-tools` bei extension-development. Entfernt azure-devops/19 |
| azure-devops | `core.ports.azureDevOps` | lesende Vorgänge über `az` | eigener Port | `context.ports`; fällt mit erweiterungen/93 |
| azure-devops | `core.ports.azurePullRequestWrites` | die feste Liste schreibender Vorgänge aus ADR `0058-pull-requests-ueber-eine-plattform` | eigener Port | `context.ports`, getrennt vom lesenden; fällt mit erweiterungen/93 |
| azure-devops | `core.ports.azureOrigin` | Adresse von `origin` | eigener Port | `context.ports`; fällt mit erweiterungen/93. Eine Operation aus Git, die nur das nennt, gibt es nicht |
| pull-requests | `core.scopes` | `scopeOf(sender)` | Host-Dienst | Anfragekontext. Entfernt erweiterungen/67 |
| pull-requests | `core.capabilities` | `get('pull-request-source')` | Operation | Git (Pull Requests) · die Handler `pullRequests.*` liegen im Kern (E192) und fragen die Fähigkeit dort, wie `machine` in V23. Entfernt erweiterungen/81 |

Nach Ziel (gerechnet aus der Nachzählung oben und diesen Zeilen): 66 Host-Dienste, 51 Operationen, 7 eigene Operationen, 19 eigene Ports, 1 Fähigkeit, zusammen 144. `core.ports.pullRequestGit` bleibt eigener Port; er führt jetzt Git, `gh` und die Plattform aus der Fähigkeit zusammen.

Ist die Liste beim Bau anders als hier, gilt E209: neu zählen, und ein Eintrag ohne Ziel hält sein Ticket an.

## 3 · Der kleinste Satz Host-Dienste

Die Signaturen sind aus den Aufrufen abgeleitet, die die Erweiterungen heute machen; was kein Aufrufer nutzt, fehlt. `Refused<…>` und `{ value } | { reason }` folgen dem Muster des Projekts (Ergebnis statt Ausnahme). Die Typen der Ports stehen heute in `src/main/ports/` (`environment-files.ts:227`, `file-watcher.ts:103`, `host-dialog.ts:27`, `host-shell.ts:5`, `pty.ts:168`, `window-registry.ts:40`, `connection.ts:46`, `logger.ts`, `host-platform.ts:43`), `src/main/host/app-files.ts:41`, `src/main/page/connection-scope.ts` und `src/main/settings/settings.ts:87`.

### Anfragekontext (kein Dienst, jeder Handler bekommt ihn)

```ts
interface RequestContext {
  /** Wer ruft: Art, Kennung, Stufe und, wenn er eine hat, Umgebung (E217). Der Handler ruft das Tor mit genau diesem Aufrufer (E161). */
  caller: Caller
  /** Der Ordner des Aufrufers; `null`, wenn er keinen hat (Fenster auf der Startseite, E217). */
  environment: { path: AbsolutePath; name: string; sandbox: boolean } | null
  /** Die Seite des Aufrufers; `null`, wenn er kein Fenster ist (Agent, Gerät). */
  page: PageRef | null
  /** Endet mit der Verbindung des Aufrufers, bei einem Fenster also mit dem Fenster. */
  scope: { own<D extends Disposable>(part: D): D; readonly alive: boolean }
  /**
   * Endet, sobald der Handler dieser Anfrage geantwortet hat oder abgebrochen wurde. Daran hängt, was nur für die
   * Dauer der Anfrage gilt, etwa eine belegte Arbeitskopie (E215).
   */
  request: { readonly signal: AbortSignal }
  /**
   * Nach jedem `await` zu prüfen: Der Bereich lebt, und der Aufrufer hat noch die Umgebung aus `environment`
   * (ein Fenster zeigt sie noch, ein Token gilt noch für sie). Bei einer Seite auch: nicht geschlossen, nicht im
   * Laden, nicht abgestürzt.
   */
  current(): boolean
  /**
   * Weiterruf: eine Operation des Katalogs mit dem Aufrufer dieser Anfrage; nur was `calls` nennt (E162, E183).
   * Die Regeln stehen unter „Weiterruf durchs Tor“ (E210). Ohne `signal` gilt das der Anfrage.
   */
  call<O extends OperationId>(
    operation: O,
    input: InputOf<O>,
    options?: { signal?: AbortSignal }
  ): Promise<ResultOf<O> | Refused<GateReason>>
  /** Die eigenen Ports der Erweiterung, wie ihre Daten sie unter `ports` nennen. */
  ports: OwnPorts
}

/** Arbeit ohne Anfrage (Takt, Start, Beobachter): kein Aufrufer, keine Seite. Der Host stellt ihn beim Start aus. */
interface WorkContext {
  /** Endet mit der Erweiterung: beim Abschalten oder beim Beenden der App. */
  scope: { own<D extends Disposable>(part: D): D; readonly alive: boolean }
  /**
   * Ruft als `plugin` mit der Kennung der Erweiterung. Die Umgebung nennt jeder Aufruf selbst; `null` steht für eine
   * profilweite Operation (E217).
   */
  call<O extends OperationId>(
    operation: O,
    input: InputOf<O>,
    options: { environment: AbsolutePath | null; signal?: AbortSignal }
  ): Promise<ResultOf<O> | Refused<GateReason>>
  ports: OwnPorts
}

/** Verweis auf eine Seite: die Kennung der Verbindung, kein Objekt von Electron. Ein Wert ohne Recht. */
interface PageRef {
  readonly id: ConnectionId
}
```

`ResultOf<O>` ist der Wert der Operation oder einer ihrer eigenen Gründe; `GateReason` sind die Gründe des Tors (`AGENT_API_REASONS` in `src/shared/agent-api/define-operation.ts:32-43` auf #351). Die Namen `WorkContext`, `request` und `GateReason` sind Vorschlag V18; die Schnittstelle selbst baut agenten-zugriff/48 (Weg ans Tor) und erweiterungen/57 (Kontext der Erweiterung, mit `call`). Den Satz „Nur der Host stellt ihn aus“ am `PageRef` hat die vierte Fassung gestrichen (Befund 14 der dritten Prüfung): Ein `PageRef` ist `{ id }`, kommt über ein Ausgabeschema aus `sessions.processes` und trägt kein Recht; nichts prüft, wer ihn gebaut hat.

Arbeit ohne Aufrufer (Takt, Start, Beobachter) hat keinen Anfragekontext. Sie bekommt vom Host den `WorkContext` mit einem Bereich, der mit der Erweiterung endet, und ruft das Tor als `plugin` mit der Kennung der Erweiterung (E161). Was nur der Mensch darf, erreicht sie nie. Aufrufer und Umgebung löst der Auflöser aus agenten-zugriff/54 auf; eine Umgebung ist im Kern offen, wenn ein Fenster sie zeigt, `minimap serve --folder` sie nennt oder ein gültiges Token für sie vorliegt (agenten-zugriff/47).

**Abgleich mit dem Tor aus Pull Request #351** (`origin/feature/ein-server-minimap`, Stand `256db9c39`, am 25. Dezember 2026 am Code gelesen; alle Zeilen dieses Absatzes auf #351):

- Das Tor nimmt je Aufruf `{ caller, input, signal }` (`src/main/agent-api/gate.ts:69-74`, `OperationRequest`). `context.call` gibt dem Tor deshalb ein Abbruchsignal mit, ohne Angabe das der Anfrage: Endet sie, endet auch ein wartender Handler der gerufenen Operation.
- Der Typ `Caller` hat dort zwei Arten, `minimap-agent` und `external`, beide mit genau einer Umgebung als Pflichtfeld (`src/shared/agent-api/caller.ts:45-47`); das Tor wählt den Handler nach `caller.environment` (`gate.ts:209,220`). `owner`, `plugin` und ein Aufrufer ohne Umgebung kommen erst mit agenten-zugriff/48 und dem Auflöser aus agenten-zugriff/54. Bis dahin kann kein Handler einer Kern-Erweiterung über `context.call` rufen; erweiterungen/57 hängt deshalb an beiden.
- Ein Token mit Lauf gilt für Operationen mit `callers: 'own-runs'` nur aus seinem Arbeitsordner, für alle anderen aus seiner Umgebung samt Worktrees (`src/main/agent-api/token-hold.ts:3-7,11-12,72-82`; berichtigt nach der dritten Prüfung). Diese Bindung prüft `admitted` am Eingang und entfernt den Halt dabei aus dem Aufrufer (`gate.ts:142-154`); der Ordner des Aufrufs steht nur am `GateCall` (`:114-122`), nicht an der Anfrage, die der Handler bekommt. Ein Weiterruf kann die Bindung also nicht erneut prüfen. E210 legt fest, dass er es auch nicht soll.
- `open()` lässt eine Operation mit `callers: 'own-runs'` zu, sobald `caller.run` gesetzt ist (`gate.ts:131-132`); wer nicht gemeint ist, bekommt `no-access` (`:128,263`). Fehlt die Stufe, legt `access.check` eine Zugriffsanfrage an (`:206,213`). Beides gilt nach E210 für den Weiterruf nicht.

**Weiterruf durchs Tor (E210)**

Ein Weiterruf ist jeder Aufruf über `context.call` oder `WorkContext.call`. Dafür gelten sechs Regeln:

1. **Einstieg.** Der Weiterruf steigt hinter `admitted` ins Tor ein, über eine eigene Funktion neben `answer` (`gate.ts:253` auf #351; Vorschlag V17: `forward`). Die Bindung eines Tokens mit Lauf (für Operationen mit `callers: 'own-runs'` an seinen Arbeitsordner, sonst an seine Umgebung samt Worktrees) prüft das Tor einmal, am Eingang der äußeren Anfrage (E210).
2. **Prüfung je Weiterruf.** In dieser Folge: Die Operation gibt es (`unknown-operation`). Sie steht in `calls` der rufenden Erweiterung; sonst wird der Aufruf abgewiesen (Vorschlag V1: mit `no-access` und einer Einzelheit, die die Regel nennt; `AGENT_API_REASONS` bekommt keinen neuen Grund). Sie trägt nicht `callers: 'own-runs'`: Eine solche Operation erreicht kein Weiterruf, auch nicht im Namen eines Laufs (`no-access`, E210). Sie trägt nicht das Merkmal „nur der Mensch“, außer der Aufrufer ist `owner` (Grund aus agenten-zugriff/44). Ihre Erweiterung ist an (`extension-off`); das gilt auch für eine Operation, deren Handler nach E192 im Kern liegt (E228). Die Eingabe passt (`invalid-input`). Der Aufrufer hat die Stufe im Ziel der Operation. Für einen Aufrufer der Art `device` gilt auch im Weiterruf seine feste Liste (E200; agenten-zugriff/49): Eine Operation, die nicht darin steht, erreicht er über keinen Handler.
3. **Keine Zugriffsanfrage.** Fehlt die Stufe, antwortet der Weiterruf mit `no-access`. Er legt nie eine Zugriffsanfrage an und antwortet nie mit `access-pending` (E210): Der Nutzer wird nicht nach einer Operation gefragt, die der Agent nicht genannt hat. Das Tor braucht dafür eine Prüfung des Registers, die nichts anlegt (heute legt `access.check` an, `gate.ts:206,213` auf #351).
4. **Was der äußere Handler antwortet (Vorschlag V2).** Einen Grund des Tors (`GateReason`) reicht er unverändert als eigene Antwort weiter. Einen fachlichen Grund der gerufenen Operation bildet er auf einen Grund seiner eigenen geschlossenen Menge ab; kennt seine Operation den Grund nicht, macht das Tor daraus `operation-failed` (so heute schon, `gate.ts:274` auf #351). Was abgewiesen werden kann, ruft ein Handler vor seinem ersten Schreiben, damit nichts halb geschrieben bleibt.
5. **Abbruch.** Der Weiterruf endet mit seinem `signal`. Ohne Angabe ist das die Anfrage; eine Arbeit ohne Anfrage gibt ein eigenes mit, spätestens endet der Aufruf mit der Erweiterung. Ein Weiterruf im Handler einer Anfrage endet spätestens mit dieser Anfrage, auch wenn der Handler ein eigenes `signal` mitgibt: Das Tor bindet beide Signale, sodass kein Weiterruf länger lebt als die Anfrage, deren Aufrufer er trägt (Befund 9 der dritten Prüfung; Test in agenten-zugriff/48, Kriterium 4).
6. **Operationen einer anderen Kern-Erweiterung (Vorschlag V3).** `call` ist nach dem Katalog des Kerns getypt. Ruft eine Kern-Erweiterung die Operation einer anderen (Inbox und Interaktionen rufen einander), ist die Kennung im Typ ein Text und die Antwort `unknown`; die rufende Erweiterung liest sie mit einem eigenen Valibot-Schema. So übersetzt sie auch, wenn die Probe „Entfernen“ die andere Erweiterung samt ihrer Operationen aus der Wegwerf-Kopie nimmt und die drei Typprüfungen laufen lässt (`scripts/lib/plugin-removal-run.mjs:1-5`). Zur Laufzeit antwortet das Tor dann mit `unknown-operation`, bei einer abgeschalteten mit `extension-off`. Ein `uses` zwischen den beiden braucht es nicht.

**Ströme (Vorschlag V15).** Für eine Operation der Art Strom (agenten-zugriff/38) liefert `call` statt eines Werts die Momentaufnahme und danach die Änderungen, als `AsyncIterable`, bis `signal` endet. Das Tor prüft beim Abonnieren nach den Regeln 1 bis 3 und beendet den Strom mit einem seiner Gründe, wenn die Erteilung endet oder die Erweiterung der Operation ausgeht. Der erste Strom über `call` ist `git.watchWorktrees` in erweiterungen/58; die Probe nutzt keinen, `sessions.processes` ist ein einfacher lesender Aufruf je Takt.

Baut: agenten-zugriff/48 (Einstieg, Prüfungen 1 bis 3, Tests am Tor), erweiterungen/57 (`call` im Kontext, auch für einen Strom), erweiterungen/84 (Regel 6 mit der Probe für `inbox` und `interactions`).

**Aufrufer ohne Umgebung (E217)**

- Ein Aufrufer darf ohne Umgebung sein: ein Fenster auf der Startseite (`owner`) und der Aufruf einer Arbeit ohne Anfrage, der `environment: null` nennt. `Caller.environment` wird dafür optional (heute Pflicht, `caller.ts:45-47` auf #351). `handlerFor(operation, environment?)` kennt den Fall schon: Ohne Umgebung zählt nur, ob die Erweiterung läuft (`src/main/agent-api/contributed-operations.ts:31-32` auf #351).
- Ohne Umgebung antworten nur die profilweiten Operationen (E80; agenten-zugriff/47, Kriterium 3). Jede andere antwortet mit einem geschlossenen Grund (Vorschlag V4: `outside-scope`, den das Tor schon kennt). Belegter Fall: Die Ordnerwahl der Erweiterungs-Entwicklung antwortet auch einem Fenster ohne Ordner (`src/main/ipc/plugins/extension-development/routes.ts:22-31`, `here`).
- Der Takt einer Kern-Erweiterung ruft als `plugin` und nennt die Umgebung je Aufruf (E217). Das Tor prüft: Die Umgebung ist im Kern offen (agenten-zugriff/47), und die Erweiterung ist für sie an (`enabled(environment)`, `contributed-operations.ts:19-20` auf #351); sonst antwortet es mit `outside-scope` oder `extension-off`. Der Satz „die Umgebung, in der sie eingeschaltet ist“ in agenten-zugriff/48 fällt: Eine Kern-Erweiterung läuft einmal für die App.
- Baut: agenten-zugriff/48 (Aufrufer ohne Umgebung am Tor, `plugin` mit Umgebung je Aufruf), agenten-zugriff/54 (der Auflöser gibt für `plugin` die Dienste der genannten Umgebung und ohne Umgebung nur, was profilweit ist).

**Belegen und Leihen (E215)**

Heute nimmt `claimWriter(root, cwd, owner)` (`src/main/ports/native-folders.ts:35`) einen Rückruf `confirmGitWrite`, der den Nutzer mitten im Lauf fragt (`src/main/ipc/plugins/git/routes/git-writer.ts:60-82`, Dialog `:70-77`), und gibt eine Belegung mit `dispose` und `checkWriters` zurück (`:31-44`). Die Zustimmung ist an den Stand der Arbeitskopie gebunden (`bindApproval`, `:31-44`), die Belegung gilt „bis zum Ende dieser einen Aktion, auch beim Abbruch“ (`:46-47`). Weder der Rückruf noch das Objekt gehen durch ein Tor mit Ein- und Ausgabeschema. E215 legt das Verhalten fest; die Form darunter ist Vorschlag V5.

1. Der Handler einer schreibenden Git-Aktion ruft `sessions.claimFolder({ folder, confirmed?, state? })`.
2. Arbeitet dort keine Session, ist die Arbeitskopie belegt. Die Antwort trägt kein Objekt, nur `{ claimed: true }`.
3. Arbeitet dort eine Session und fehlt `confirmed: true`, antwortet die Operation mit dem Grund `sessions-active` (Vorschlag V5) und zwei Einzelheiten: `holders` (je Halter Art und Beschriftung, heute `owners` in `git-writer.ts:61-69`) und `state` (ein undurchsichtiger Stand der Arbeitskopie, heute der Vergleich in `bindApproval`). Der Handler reicht den Grund als Antwort der Git-Operation weiter.
4. Der Fenster-Teil fragt den Nutzer mit derselben Frage und denselben zwei Knöpfen wie heute (`gitCancel`, `gitContinue`) und ruft dieselbe Git-Operation erneut mit `confirmed: true` und dem `state` (E116: `confirmed: true` bleibt Pflichtfeld, `control` genügt). Hat sich der Stand geändert, antwortet sie wieder mit dem Grund. Ein Aufrufer ohne Fenster bekommt denselben Grund und entscheidet selbst, ob er mit `confirmed: true` erneut ruft.
5. Die Belegung endet mit der Anfrage, die sie angelegt hat (`context.request`): wenn der Handler der Git-Operation antwortet oder abbricht. Einen Aufruf zum Freigeben gibt es nicht. Der Bereich des Fensters spielt keine Rolle (E215).
6. Ein erneuter Aufruf von `sessions.claimFolder` in derselben Anfrage prüft neu, wie heute `checkWriters` unmittelbar vor dem Schreiben.

`sessions.lease` (heute `withBackgroundLease(fn)`, `src/main/ipc/plugins/inbox/parts.ts:93`) folgt derselben Form mit einem anderen Ende: geliehen bis zum `signal` des Aufrufs. Im Handler einer Anfrage ist das die Anfrage. Arbeit ohne Anfrage gibt je Arbeitsschritt ein eigenes `signal` mit und beendet es; spätestens endet die Leihe mit der Erweiterung, nie erst mit einem Fenster. Hängt ein Terminal an der Session oder hat ein anderer sie geliehen, antwortet die Operation mit einem geschlossenen Grund; eine Bestätigung gibt es dort nicht.

Baut: sessions/92. Es rufen: erweiterungen/76 (git), erweiterungen/58 (pull-requests), erweiterungen/78 (inbox), erweiterungen/79 (studio-assistants).

Was der Kontext an den Aufrufstellen ersetzt (alle am Code geprüft):

| Aufrufstelle | Heute | Mit dem Anfragekontext |
| --- | --- | --- |
| `src/main/ipc/plugins/harness-details/index.ts:39-45` | `current: () => core.registry.environmentOf(sender)?.path === root` nach dem Lesen der Züge | `context.current()` |
| `src/main/ipc/plugins/git/routes/git-actions.ts:135` | `current: () => scope.alive && registry.environmentOf(sender)?.path === environment.path` | `context.current()` |
| `src/main/ipc/plugins/git/routes/git.ts:149-156` (`showWorktreeFile`) | `previews.begin(sender, slot)`, nach dem Warten `if (!current()) return { kind: 'stale' }`, dann `previews.showPreview(…, sender)` | `context.current()`, dann `context.call('preview.show', …)`; die Operation nimmt die Seite aus dem Aufrufer und antwortet ohne Fenster `no-window` |
| `src/main/ipc/plugins/git/routes/git.ts:167-176` (`prepareWorktree`) | `permitted = (folder) => !sender.isClosed() && registry.environmentOf(sender)?.path === environment.path && folder === path && …` | `context.current() && folder === path && …` |
| `src/main/ipc/plugins/git/routes/git-writer.ts:55-70` | `current = () => caller.current?.() !== false && !page.isClosed() && !page.isLoading() && !page.isCrashed()`; `dialog.message(page, …)` | `context.current()` deckt die drei Zustände der Seite. Die Rückfrage wandert aus dem schreibenden Handler: Er antwortet mit dem Grund und den Haltern, der Fenster-Teil fragt (als Dialog des Systems über eine eigene Route mit `system.message(context.page, …)`) und ruft die Aktion erneut mit `confirmed: true` (E215). |
| `src/main/system-monitor/measure.ts:27` | `registry.environmentOf(owner)` für die Seite, der ein Terminal gehört | kein Anfragekontext: `windows.environmentOf(page)`; den `PageRef` je Terminal liefert die lesende Operation `sessions.processes` (Lücke L3), gerufen über `WorkContext.call` mit `environment: null` |
| `src/main/system-monitor/monitor.ts:98-102` | je Takt `registry.pageShown(page.pageId)` und `registry.environmentOf(page)` | Takt ohne Aufrufer (`WorkContext`): `windows.shown(page)`, `windows.environmentOf(page)`. Das ist der Fall der zweiten Probe (E218, erweiterungen/95). |

Der Kontext ersetzt `registry.environmentOf(sender)` (alle 11 Erweiterungen; gelesen werden `.path`, in der Inbox und im Studio auch `.name`, in pull-requests `.sandbox`) und `scopes.scopeOf(sender)` (git, system-monitor, canvas, design-studio, inbox, interactions; studio-assistants über das Bündel). Zustand je Fenster hängt heute an `WindowPart.of(scope)`; dafür reicht `scope` als Schlüssel.

### `windows`

```ts
interface WindowsService {
  /** Die Fenster, die einen Ordner zeigen. */
  environmentPages(): { page: PageRef; environment: AbsolutePath }[]
  /** Alle Fenster, auch die Startseite (nur git: Stand der Git-Installation melden). */
  pages(): PageRef[]
  focused(): PageRef | null
  shown(page: PageRef): boolean
  /** Die Umgebung einer fremden Seite; `null`, wenn sie keine zeigt oder geschlossen ist. */
  environmentOf(page: PageRef): { path: AbsolutePath; name: string } | null
}
```

Nutzer: git (`pages`, `environmentPages`), system-monitor (`shown`, `environmentOf`), design-studio (`environmentPages`, `focused`), inbox (`environmentPages`, `focused`), interactions (`environmentPages`). Git und das Studio brauchen die Listen nur, um an Fenster zu melden (`publish`, `broadcaster` aus `src/main/page/publish`, direkt importiert); als Ereignis der Erweiterung fiele `pages` ganz weg (erweiterungen/88, 91).

Für Nutzer-Plugins bleibt `environment.active()` der API v1; „alle offenen Umgebungen“ sind nach E163 nur für den Kern.

### `files` und der Typ `Root`

```ts
/** Eine Wurzel, die der Host ausgestellt hat. Ein Objekt gleicher Form, das die Erweiterung selbst baut, weist der Dienst ab. */
type Root =
  | { readonly kind: 'environment'; readonly path: AbsolutePath }
  | { readonly kind: 'worktree'; readonly path: AbsolutePath; readonly environment: AbsolutePath }
  | { readonly kind: 'chosen'; readonly path: AbsolutePath; readonly target: 'file' | 'folder' }

interface FilesService {
  /** Die Wurzel der Umgebung des Aufrufers; ohne Umgebung `no-environment`. */
  root(context: RequestContext): Root | Refused<'no-environment'>
  /** Die Wurzel einer Umgebung, die im Kern offen ist; für Arbeit ohne Aufrufer. Nur Kern. */
  rootOf(environment: AbsolutePath): Root | Refused<'outside'>
  /** Ein Worktree der Umgebung; der Host prüft gegen die Liste der Worktrees. Nur Kern. */
  worktree(environment: Root, path: AbsolutePath): Promise<Root | Refused<'outside'>>

  readText(root: Root, entry: EntryPath, options?: { maxBytes?: number; follow?: boolean }): Promise<{ text: string; version: string } | Refused<FileReason>>
  readBytes(root: Root, entry: EntryPath, limit: number): Promise<FileBytes | Refused<FileReason>>
  list(root: Root, folder: EntryPath): Promise<Entry[] | Refused<FileReason>>
  kind(root: Root, entry: EntryPath): Promise<'file' | 'folder' | 'missing' | Refused<FileReason>>
  stat(root: Root, entry: EntryPath): Promise<FileStat | Refused<FileReason>>
  /** Schreibt nur, wenn die Fassung noch die erwartete ist. */
  update(root: Root, entry: EntryPath, text: string, options: { expect: { version: string } | 'absent' }): Promise<{ version: string } | Refused<FileReason>>
  createExclusive(root: Root, entry: EntryPath, data: string | Uint8Array): Promise<{ version: string } | Refused<FileReason>>
  makeFolder(root: Root, entry: EntryPath, options?: { parents?: boolean }): Promise<'created' | 'exists' | Refused<FileReason>>
  remove(root: Root, entry: EntryPath, options?: { recursive?: boolean; expect?: { version: string } }): Promise<void | Refused<FileReason>>
  removeEmptyFolder(root: Root, entry: EntryPath): Promise<void | Refused<FileReason>>
  /** Welche der genannten Kinder eines Ordners es gibt (inbox); im Port heute optional. */
  childNames(root: Root, folder: EntryPath, children: readonly string[]): Promise<Set<string> | Refused<FileReason>>
  /** Prüft einen Verweis, der noch nicht ganz existieren muss, und gibt ihn als Eintrag zurück (inbox). */
  checkReference(root: Root, path: string): Promise<EntryPath | undefined>
  hash: { sha1OfBytes(bytes: Uint8Array): string; sha256OfText(text: string): string }
  watch(root: Root, rule: WatchRule, on: (event: WatchEvent) => void): { close(): void }
  /** Eine Bildadresse für das Fenster des Aufrufers; endet mit `revoke` oder dem Bereich. */
  imageUrl(scope: RequestContext['scope'], root: Root, entry: EntryPath): { url: string; revoke(): void }
}
```

**Felder und Lebensdauer von `Root`**

| Art | Wer stellt aus | Lebt bis | Nach einem Neustart |
| --- | --- | --- | --- |
| `environment` | `files.root(context)` für die Umgebung des Aufrufers; `files.rootOf(path)` für eine Umgebung, die im Kern offen ist (Fenster, `serve --folder` oder Token; agenten-zugriff/47) | Der Dienst prüft bei jedem Aufruf, dass die Umgebung noch offen ist; sonst `outside`. | Neu ausstellen; die Umgebung ist wieder offen oder nicht. |
| `worktree` | `files.worktree(environment, path)`; der Host prüft gegen die Liste der Worktrees der Umgebung (heute `worktrees.rootsOf`) | Der Dienst prüft bei jedem Aufruf, dass der Pfad noch in der Liste steht; ein entfernter Worktree antwortet `outside`. | Die Erweiterung speichert den Pfad als Text und lässt ihn neu prüfen. So wird die gebundene Arbeitskopie von pull-requests wieder Wurzel: ein Worktree, angelegt mit `git worktree add --lock` in `src/main/adapters/git-cli/personal.ts:108`. |
| `chosen` | nur `system.chooseFolder`, `chooseFile`, `chooseSaveFile` als Antwort | bis der Bereich des Aufrufers endet, der gewählt hat | Nie. Eine gewählte Wurzel wird nicht gespeichert und nicht wiederhergestellt; der Nutzer wählt neu. Bei `target: 'file'` ist die Datei selbst die Wurzel, der Eintrag ist leer. |

`path` darf die Erweiterung lesen (Anzeige, Vergleich), aber keinen `Root` bauen: Der Dienst hält die ausgestellten Werte in einer `WeakSet` und weist jeden anderen ab.

**Gespeicherte Ordner.** Drei Stellen speichern heute einen Ordner außerhalb der Umgebung:

- **Entwicklungsordner** (`extension-development`): Die Erweiterung liest dort nur einmal, gleich nach der Wahl (`readText(chosen, 'extension.json')`), also mit der Wurzel `chosen`. Der gespeicherte Pfad ist eine Einstellung, die Rechte trägt (E88, E165, E193) und die nur die Ordnerwahl setzt (E213); danach liest dort der Lader des Kerns, nicht die Erweiterung. Kein gespeicherter Ordner wird Wurzel.
- **Persönliche Arbeitskopie** (`pull-requests`): ein Worktree der Umgebung, siehe Tabelle.
- **Arbeitsordner einer Session** (`inbox`, `design-studio`): der `cwd` aus dem Session-Register. Er wird nur Wurzel, wenn er ein Worktree der Umgebung ist (`files.worktree`).

**Keine vierte Wurzel in den App-Daten.** Die erste Fassung brauchte sie für die Vorlagen in den Nutzerdaten und nannte dafür `folderAt`. Beides stimmt am Code nicht:

- `folderAt` der Inbox steht in `src/main/ipc/plugins/inbox/autopilot.ts:75` (`knownWorktree`). Die Funktion prüft für einen Lauf des Autopiloten vier Dinge: Die Session hat einen Arbeitsordner in der Umgebung (`cwdInEnvironment`), er ist der des Laufs, er liegt in keinem entfernten Worktree, und es gibt ihn noch (`folderAt(cwd)`). Der Arbeitsordner ist also die Umgebung oder einer ihrer Worktrees. Das wird `files.worktree(environment, cwd)` und danach `files.kind(wurzel, '')`: `outside` heißt „kein Worktree der Umgebung“, `missing` heißt „es gibt ihn nicht mehr“.
- Die Vorlagen liest `src/main/ipc/plugins/inbox/turn-context.ts:38` mit `readTemplateLists(files, root, localTemplates({ appFiles }))`. `localTemplates` (`src/main/workflow/follow.ts:46-50`) nimmt den ganzen Nutzerdatenordner als Wurzel. Es sind die Session-Vorlagen des Boards; der Fenstervertrag liest sie schon mit `workflow.templates` (`src/shared/contract/workflow.ts:504`, Gruppe B1, workflow-board/71). Die Inbox ruft künftig diese Operation; `files` der Inbox braucht nur Umgebung und Worktrees, und der Import aus `src/main/workflow` fällt (erweiterungen/89).
- Was die Erweiterungen sonst in den App-Daten halten (Aufnahmen, Pakete, Journale), erreichen sie über `appFiles` und ihre eigenen Ports, nicht über `files`.

**Zwei Methoden des Ports mit freiem Pfad fallen:**

- `readTextAt(target, maxBytes, { follow })` (`environment-files.ts:394`), zwei Aufrufe im Studio: `studio-design-systems.ts:214` liest die Datei gleich nach `chooseFile`, `:135` liest später eine Datei, die im Bereich des Fensters als gewählt vermerkt ist (`chosen.find(scopeOf(sender))`). Beides wird `readText(root, '', { follow: true })` mit der Wurzel `chosen`; die Liste je Bereich hält dann die Wurzeln statt der Pfade.
- `folderAt(path)` (`:396`): siehe oben.

`childNames` und `checkReference` bleiben eigene Methoden; sie arbeiten schon auf Wurzel und Eintrag. `writeText` (pull-requests) fällt mit kern-und-ports/09 mit `update` zusammen und steht deshalb nicht in der Skizze.

**Zwei Breiten (E163, E212)**

| | Nutzer-Plugin | Kern-Erweiterung |
| --- | --- | --- |
| Weg | die Operationen des Bereichs Dateien, gerufen als `plugin` hinter `files.read`, `files.update`, `files.follow`, `files.poll` der API v1 (erweiterungen/62). Der Dienst `files` hat für Nutzer-Plugins keine Methode: je Methode ein Weg (E212). | der Dienst `files`, alle Methoden der Skizze |
| Wurzeln | die aktive Umgebung | `environment`, `worktree`, `chosen` |
| Inhalt | nur Text | Text und Bytes |
| Schreiben | `update` mit `expect` (`updateRefusal`: `expect-required`); kein Anlegen von Ordnern, kein Löschen | dazu `createExclusive`, `makeFolder`, `remove`, `removeEmptyFolder` |
| Sperre | an der Operation, für jeden Aufrufer der Art `plugin` (E212) | am Dienst, für jede Kern-Erweiterung (E191); an der Operation auch für ihren Weiterruf, gleich welchen Aufrufer er trägt (E237) |
| `calls` | Nennt ein Manifest eine Dateioperation über diese Breite hinaus (Bytes, Anlegen, Löschen, Verzeichnisse, Worktrees), lädt es nicht (E212). | frei, was die Daten nennen |

Die Sperre aus `src/shared/extension-api/guards.ts` hat sieben Namen (E191): die Ordner `.claude` und `.claude-plugin` an jeder Stelle des Pfads (`BLOCKED_FOLDERS`, `:26`), die Dateien `claude.md`, `claude.local.md` und `.mcp.json` ohne Rücksicht auf Groß- und Kleinschreibung (`BLOCKED_FILES`, `:29`), dazu `.minimap/extensions` und `.minimap/extension-settings` (`CORE_FOLDERS`, `:32-35`). Keine Kern-Erweiterung schreibt heute über `files` auf einen dieser Pfade: Die Suche nach `.claude`, `mcp.json` und `CLAUDE.md` unter `src/main/ipc/plugins/*/`, `src/main/agent-inbox`, `src/main/interaction-mcp` und `src/main/studio` findet keinen Schreiber. `.mcp.json` schreibt nur der Kern (`src/main/mcp-endpoint/project/mcp-json.ts`); der Skill der Interaktionen ist im Haupt-Teil nur ein Schalter (`interactions/index.ts:117`).

**Die Sperre für die neuen Methoden (E191, E212)**

`blockedWrite` ist für eine Methode gebaut, `update` auf eine Datei. Für Anlegen und Löschen hält es nicht: Es prüft die gesperrten Ordner nur an den Gliedern vor dem letzten (`parts.slice(0, -1)`, `guards.ts:56`), also sind `makeFolder(root, '.claude')` und `remove(root, '.claude', { recursive: true })` nicht gesperrt. Das aufgelöste Ziel eines Links prüft nur die Route der API v1 (`blockedTarget`, `src/main/ipc/routes/extension-api.ts:66-70,93`), nicht `guards.ts`. Die Sperre des Dienstes und der Dateioperationen ist deshalb eine eigene Funktion in `src/shared/extension-api/guards.ts`, die beide rufen, mit diesen Regeln:

| Fall | Regel | Heute |
| --- | --- | --- |
| Gesperrter Ordner selbst | Ein Eintrag ist gesperrt, wenn irgendein Glied seines Pfads ein gesperrter Ordnername ist, auch das letzte. Das gilt für `update`, `createExclusive`, `makeFolder`, `remove` und `removeEmptyFolder`. | Das letzte Glied wird nur als Dateiname geprüft (`guards.ts:55-56`). |
| Rekursives Löschen | `remove(root, entry, { recursive: true })` wird abgewiesen, wenn unter dem Eintrag ein gesperrter Pfad liegt; der Dienst sieht vor dem Löschen nach. So fällt weder `.claude/` mit seinem Elternordner noch `.minimap/extensions` mit `.minimap`. | Keine Methode der API v1 löscht. |
| Links | Geprüft werden der Eintrag, wie er genannt ist, und sein aufgelöstes Ziel relativ zur Wurzel. Ein Ziel außerhalb der Wurzel antwortet wie heute mit `outside`. | Nur in der Route (`blockedTarget`). |
| Wurzel `environment` | Der Pfad zählt relativ zur Umgebung. Ein Schreiben unter `.claude/worktrees/…` über die Wurzel der Umgebung bleibt gesperrt. | gleich |
| Wurzel `worktree` | Der Pfad zählt relativ zur Wurzel des Worktrees, nicht zur Umgebung. Worktrees von Sessions liegen unter `<Ordner>/.claude/worktrees/<Name>` (`src/shared/git/worktrees.ts:85`); gegen die Umgebung gezählt wäre jedes Schreiben dort gesperrt. | Die API v1 kennt keine Worktrees. |
| Wurzel `chosen`, Ordner | Der Pfad zählt relativ zum gewählten Ordner. | Die API v1 kennt keine gewählten Ordner. |
| Wurzel `chosen`, Datei | Der Eintrag ist leer; geprüft wird der Name der gewählten Datei gegen die gesperrten Dateien. Ein Export in eine Datei namens `.mcp.json` oder `CLAUDE.md` wird abgewiesen. | – |
| (a) Wurzel `chosen` in einem gesperrten Ordner (E237) | Ist der gewählte Ordner selbst ein gesperrter Ordner oder liegt er unter einem (ein Glied seines absoluten Pfads ist `.claude` oder `.claude-plugin`, oder er liegt unter `.minimap/extensions` oder `.minimap/extension-settings`), ist jedes Schreiben in dieser Wurzel gesperrt. Für eine gewählte Datei gilt dasselbe für den Ordner, in dem sie liegt. Test am Dienst: erweiterungen/66, Kriterium 3. | Die API v1 kennt keine gewählten Ordner. |
| (b) Dateioperation des Katalogs, Pfad in einem Worktree (E237) | An einer Dateioperation zählt der Pfad immer relativ zur Umgebung, auch wenn er in einem Worktree liegt: Ein Schreiben unter `.claude/worktrees/…` ist dort gesperrt. In einen Worktree schreibt eine Kern-Erweiterung nur über den Dienst `files` mit der Wurzel `worktree`. Test: erweiterungen/74, Kriterium 4. | Für Nutzer-Plugins gleich: Die Route der API v1 kennt nur die Umgebung. |
| (c) Weiterruf einer Kern-Erweiterung auf eine schreibende Dateioperation (E237) | Die Sperre der Operation gilt für jeden Aufruf, der aus einer Erweiterung kommt: für die Art `plugin` und für jeden Weiterruf über `context.call`, auch mit dem Aufrufer `owner`. So ist dieselbe Datei nicht über den Dienst gesperrt und über den Weiterruf offen. Das Tor kennt beim Weiterruf die rufende Erweiterung (Regel 2 prüft ihr `calls`). Test: erweiterungen/74, Kriterium 4. | Keine Erweiterung schreibt heute so. |
| Lesen | Nicht gesperrt, wie heute. | gleich |

Alle Fälle antworten mit `blocked`. Die Funktion und ihren Unit-Test je Zeile baut erweiterungen/57. Die Methoden, die die Zeilen am Dienst treffen, kommen später und bringen je einen Test am Dienst mit: Anlegen, Löschen und Worktrees mit erweiterungen/67, gewählte Ordner und Dateien mit erweiterungen/66. Seit #79 bringt erweiterungen/57 Anlegen und Löschen in der Umgebung schon mit, weil die Whiteboard-Bibliothek beides ruft. Die Dateioperationen für `plugin` prüft erweiterungen/74. Die Zeilen (a) bis (c) kommen aus Befund 8 der dritten Prüfung. Keine Entscheidung nennt ihre Regel; der Entwurf wählt je Fall die strengere (gesperrt) und führt sie als Vorschlag V19, der beim Nutzer liegt. Kein Ticket hängt an seiner Antwort: Lockert er eine Regel, fällt der Satz aus dem Kriterium.

Nutzer: canvas (`readText`, `kind`, `stat`, `readBytes`, `update`, `hash.sha1OfBytes`, `imageUrl`; seit #79 dazu `list`, `makeFolder`, `remove`, `checkReference`), design-studio (dazu `createExclusive`, `makeFolder`, `remove`, `removeEmptyFolder`, `list`, `watch` an 8 Stellen), studio-assistants (`list`, `readText`, `makeFolder`, `createExclusive`, `update`), extension-development (`readText` mit `maxBytes`), inbox (dazu `childNames`, `checkReference`, `watch`), interactions (`list`, `readText`, `update`, `makeFolder`, `createExclusive`, `remove`), pull-requests (`list`, `readText`, `kind`, `makeFolder`, `createExclusive`, `update`).

### `appFiles` (nur Kern)

```ts
interface AppFilesService {
  /** Ein Pfad unter den App-Daten. */
  file(...names: string[]): AbsolutePath
  /** Ein Pfad im App-Ordner (mitgelieferte Programme und Vorlagen). */
  bundled(...names: string[]): AbsolutePath
  info(): { packaged: boolean }
}
```

Nutzer: extension-development (`file('extensions')`, `file('extension-tools')`, `bundled('packages', 'extension-api', 'template')`), design-studio (`file('studio-captures', …)`, `file('studio-tool')`), inbox (`file()`, `bundled(…minimap-inbox)`, Journale unter `agent-inbox/`, `inbox-roots`, `inbox-identities`, `inbox-owners/`), interactions (`file('interaction-packages')`, `file('interactions-tool')`). `logFolder` nutzt keine Erweiterung. `file()` ohne Namen (der ganze Nutzerdatenordner, heute für die Vorlagen) fällt mit der Operation des Boards.

### `profile`

```ts
interface ProfileService {
  /** Ein eigenes Dokument der Erweiterung; `per` sagt, ob es je App oder je Ordner gilt. */
  document<T>(name: string, schema: v.GenericSchema<T>, per: 'app' | 'environment'): {
    /** Fehlt die Datei: die Vorgabe des Schemas. Nicht lesbar oder neuer: ein Grund, nie die Vorgabe. */
    read(environment?: AbsolutePath): T | Refused<StoredFailure>
    /** Schreibt nicht, wenn der Inhalt nicht lesbar oder neuer ist, und antwortet mit demselben Grund. */
    update(environment: AbsolutePath | undefined, change: (current: T) => T): void | Refused<StoredFailure>
  }
}
```

**Unlesbar und neuer (Befund 4 der dritten Prüfung; Vorschlag V20).** „Nicht lesbar heißt nicht leer“ (`src/main/ports/stored-content.ts:5`). Die dritte Fassung ließ `read` immer `T` liefern; ein nicht lesbarer Bestand wäre damit still neu begonnen worden. Jetzt gilt: Fehlt die Datei, liest `read` die Vorgabe des Schemas; ein ungültiger Teil eines lesbaren Inhalts fällt auf seine Vorgabe. Ist der Inhalt nicht lesbar (`corrupt`, `io`) oder von einer neueren Fassung der App (`unsupported-version`), antwortet `read` mit dem Grund, und `update` schreibt nicht und antwortet mit demselben Grund. Die Gründe sind die des Ports (`StoredFailure`, `stored-content.ts:9`); `storage` der dritten Fassung geht in `io` auf. Das Register der Erteilungen der Inbox antwortet in beiden Fällen weiter mit `unavailable` und schreibt nicht, wie heute (`src/main/agent-inbox/access.ts:42-46`); eine Datei neuerer Fassung weist der Adapter darunter schon beim Schreiben ab (`src/main/adapters/app-data/index.ts:83-89`). Was `data.loadData` und `data.saveData` der API v1 einer Erweiterung in diesen Fällen antworten, bleibt, wie es heute ist (erweiterungen/75, Kriterium 5). Kriterium 1 in erweiterungen/68.

Abgeleitet aus `FolderDocument` und `ProfileDocument` in `src/main/ports/interaction-profile.ts:14`. Der Dienst ist nur für Dokumente, die allein die Erweiterung liest und schreibt (E165). Das sind vier Einträge:

| Erweiterung | Glied | Was es hält |
| --- | --- | --- |
| design-studio | `studioProfile` | Zuordnungen, Journal, Regel, gemerkte Sessions. `interactions` liest die Zuordnung künftig über eine Operation des Studios (L10). |
| studio-assistants | `research` | Interviews, Recherche, Entwürfe, Belege (ältere Form mit `.value` und `.save()`, geht im Dienst auf) |
| inbox | `inboxProfile` | Einrichtung, Vorlagen, Ansicht, Zurückgestelltes, Entwürfe, Sicherungen (12 der 18 Methoden). Nicht: Rolle, Vertrauen, Hintergrund (E214, E125). |
| interactions | `interactionProfile` | fünf Dokumente: Vorlagen, Komponenten, Sessions, Pins, Verknüpfungen. Nicht: die Wahl je Umgebung (E214). |

Seit #79 kommt `canvas` mit zwei Dokumenten dazu (Index und Ansichten der Whiteboards, `per: 'app'`). Diesen Teil des Dienstes baut erweiterungen/57, den Rest erweiterungen/68; Gründe unter [Stand nach #79](#stand-nach-79).

**Was nicht hinter `profile` liegt (E214).** Rolle und Vertrauen der Inbox und der Schalter der Interaktionen tragen Rechte (E88, E132). app-rahmen/140 (Schritt 7, vor Schritt 10) macht `inbox-roles-<id>.json`, `trust` aus `inbox-access-<id>.json` und `interaction-settings.json` zu Definitionen der Einstellungsschicht und zieht die Dateien in deren Ablage ([Profildateien](d-profildateien.md), Zeilen zu diesen drei Dateien). Der Hintergrund der Inbox (`inbox-background.json`) ist nach E125 dieselbe Art; ihn zieht app-rahmen/139. Für diese vier Werte gilt:

- Die Erweiterung liest sie über den Dienst `settings` (`get`, `watch`), wie jeden eigenen Schlüssel; unlesbar heißt der strengste Wert.
- Vertrauen, Hintergrund und der Schalter der Interaktionen werden nur vom Besitzer geschrieben: Der Handler ruft `context.call('settings.set', …)` mit dem Aufrufer seiner Anfrage. Ein Takt der Erweiterung ruft als `plugin` und wird abgewiesen.
- **Die Rolle (E233, ergänzt E214; Befund 17 der dritten Prüfung).** `settings.set` schreibt die Rolle für keinen Aufrufer, auch nicht für `owner`. Sie setzt nur der Handler von `inbox.reviewRoles`, mit dem Wert, den der Kern rechnet: Heute nimmt die Route nur Kennung und Token, und den Stand mit Fingerabdruck rechnet der Hauptprozess (`src/main/agent-inbox/role-authority.ts:73-78`). So lässt sich keine Rolle ohne den Vergleich bestätigen, den der Nutzer sieht. Das ist dieselbe Form wie beim Entwicklungsordner (E213). Wie der Handler in die Schicht schreibt, legt app-rahmen/140 fest (Kriterium 7 dort); die Operation baut agent-inbox/65. Kriterium 8 in erweiterungen/68.
- erweiterungen/68 baut für diese Werte kein Dokument und sucht ihre Dateien nicht mehr am alten Ort.
- Die Schreibstellen sind `src/main/agent-inbox/role-authority.ts:76` (`saveRole`), `src/main/agent-inbox/access.ts:50` (`saveAccess`) und `src/main/agent-inbox/background.ts:84` (`setBackground`). Die dritte Prüfung hat sie verfolgt: Rolle, Vertrauen, Hintergrund und Wahl schreibt heute nur eine Anfrage des Fensters (`src/main/ipc/routes/inbox.ts:121-140`, `inbox-access.ts:99`, `interaction-access.ts:36`). „Arbeit ohne Anfrage wird abgewiesen“ ändert also kein Verhalten.

**Die Erteilungen der Inbox (Vorschlag V7).** `entries` in `inbox-access-<id>.json` sind Erteilungen an Clients der Inbox. Die [Einordnung der Profildateien](d-profildateien.md) führt sie als Register nach E136, und app-rahmen/143 hält für sie die drei Regeln: nur im Profil, erteilen und erweitern nur der Besitzer, unlesbar heißt nichts erteilt. Wer erteilen darf, entscheidet also das Tor an den Operationen der Inbox, nicht der Dienst. `saveAccess` schreibt heute Vertrauen und Erteilungen in einem Zug (`src/main/agent-inbox/access.ts:50`); nach E214 zieht `trust` in die Einstellungsschicht, und `saveAccess` schreibt nur noch die Erteilungen. Vorschlag: Das Register bleibt ein Dokument des Dienstes `profile` ohne eigenes Merkmal; ein Schreiben aus einem Takt der Inbox gibt es dafür nicht. Die dritte Prüfung hat das am Code bestätigt: `entries` schreibt außer dem Fenster nur die Anfrage eines Agenten (`register_agent`, `src/main/agent-inbox/mcp-scope.ts:63`), kein Takt; ein Ablauf der Frist wird beim Lesen gerechnet und nicht geschrieben.

Fünf Dokumente bleiben Ports des Kerns, weil der Kern sie mitliest (E165): `reviewProfile` (Workflow, Prüfung), `extensionProfile` (Lader, Vertrauen, API-Routen), `autopilotDecisions` und `autopilotQuestions` (`src/main/autopilot/deciding-sessions.ts`), `prProfile` (`src/main/app/autopilot-parts.ts:60-66`). Die Erweiterung erreicht sie über Operationen (Abschnitt 9).

**`InteractionStore` bleibt ein Port.** `interactionProfile.questions(sameEnvironment)` (`src/main/ports/interaction-profile.ts:22`, gerufen in `interactions/parts.ts:165`) liefert kein Dokument, sondern den `InteractionStore` (`src/main/ports/interaction-store.ts`): ein Journal mit Prüfpunkten, Antworten und Zustellaufträgen, Aufbewahrungsfrist und sechs Gründen (`unavailable`, `corrupt`, `unsupported-version`, `conflict`, `missing`, `invalid`). Das passt nicht hinter `read` und `update`. Er wird ein weiterer eigener Port der Interaktionen (`ports.interactionStore`; auf diesem Branch der zehnte, auf #351 der achte), mit dem Adapter `src/main/adapters/app-data/interaction-store.ts`. Ihn nutzt auch `src/main/interaction-mcp/stored-controller.ts`; der Ordner `src/main/interaction-mcp` steht nicht in `scripts/quality/plugin-removal.json` und gilt deshalb heute als Kern (auf #351 liegen dort weiter 18 Dateien, darunter `stored-controller.ts`). Wohin der Ordner gehört, entscheidet erweiterungen/90 mit einem eigenen Kriterium: Er kommt in die Liste eigener Dateien der Erweiterung, oder er bleibt Kern, und die Erweiterung erreicht den Speicher dann über Operationen statt über einen eigenen Port. Empfehlung dieser Fassung: zur Erweiterung, weil der Speicher nur Interaktionsseiten hält.

Für Nutzer-Plugins ist `profile` genau `data.loadData` und `data.saveData`: ein Dokument, höchstens 1 MB.

### `settings`

```ts
interface SettingsService {
  get<K extends OwnKey>(key: K, environment?: AbsolutePath): OwnSettings[K]
  /** Ein Schlüssel, der Rechte trägt, ist hier nicht schreibbar (E88): `owner-only`. */
  set<K extends OwnKey>(key: K, value: OwnSettings[K], environment?: AbsolutePath): void | Refused<'owner-only'>
  /**
   * Nur für einen Schlüssel, dessen Wert ein gewählter Ordner ist (Vorschlag V6). `context` ist der Kontext der Anfrage:
   * Ist ihr Aufrufer nicht `owner`, antwortet der Dienst `owner-only`; hat `system.chooseFolder(context)` die Wurzel
   * nicht in dieser Anfrage ausgestellt, `not-chosen`.
   */
  setChosen<K extends OwnKey>(context: RequestContext, key: K, root: Root): void | Refused<'owner-only' | 'not-chosen'>
  watch<K extends OwnKey>(key: K, on: (value: OwnSettings[K]) => void): Disposable
}
```

Nur eigene Schlüssel. Geprüft, wem die gelesenen Schlüssel gehören:

| Erweiterung | Schlüssel | Erklärt in | Eigener Schlüssel? |
| --- | --- | --- | --- |
| harness-details | `harnessRules`, `alwaysSaveLogs` | `src/shared/plugins/harness-details/index.ts:11-12` | ja |
| interactions | `interactionsDefault`, `interactionsSkill` | `src/shared/plugins/interactions/index.ts:40-41` | ja |
| inbox | `mcpServerInbox` | `src/shared/settings.ts:307` (Kern) | nein; entfällt mit dem eigenen Server (ADR `0047`), deshalb „eigene Operation“ |

`watch` ersetzt `onSet` (interactions, inbox). Der Dienst schreibt keine Einstellung, die Rechte trägt (E88): `set` auf einen solchen Schlüssel antwortet mit einem geschlossenen Grund. Geschrieben wird sie über die Operation `settings.set` mit dem Aufrufer der Anfrage, also nur vom Besitzer; gelesen wird sie am Dienst wie jede eigene (Rolle, Vertrauen und Hintergrund der Inbox, der Schalter der Interaktionen, `interactionsDefault`; E132, E214). Zwei Werte schreibt auch `settings.set` nicht: den Entwicklungsordner (E213, unten) und die Rolle der Inbox (E233; Abschnitt `profile`).

**Der Entwicklungsordner (E193, E213).** Er ist auch über die Operation `settings.set` nicht schreibbar: Als Einstellung nähme sie einen freien Pfad von jedem `owner`, nach E86 auch vom Fenster-Teil einer vertrauten Erweiterung. Heute kommt der Ordner nur aus dem Ordnerdialog, und „kein Pfad kommt über den Vertrag“ (`src/main/ipc/plugins/extension-development/development.ts:15-16`; Route ohne Pfad in `routes.ts:22-31`). So bleibt es:

- Gesetzt wird der Wert nur im Handler der Ordnerwahl, der Operation `extension-development.chooseFolder` mit dem Merkmal „nur der Mensch“: Dialog (`system.chooseFolder`), Prüfung der `extension.json` in der gewählten Wurzel (`files.readText(chosen, 'extension.json')`), dann Schreiben. Die Operation nimmt keinen Pfad als Eingabe.
- Wie der Handler schreibt, ist Vorschlag V6: Der Dienst `settings` bekommt für einen Schlüssel, dessen Wert ein gewählter Ordner ist, die Methode `setChosen(context, key, root)`. Sie nimmt nur eine Wurzel der Art `chosen`, die `system.chooseFolder` in derselben Anfrage ausgestellt hat, und nur in einer Anfrage der Art `owner`. Am Typ einlösbar ist das so (Befund 14 der dritten Prüfung): Die drei Dialoge, die eine Wurzel ausstellen, nehmen den Kontext der Anfrage statt nur ihrer Seite; der Host vermerkt an der ausgestellten Wurzel die Anfrage (`context.request`), und `setChosen` vergleicht sie mit der Anfrage seines `context` und liest die Art aus `context.caller`. Die Wurzel selbst lebt weiter bis zum Ende des Bereichs (Tabelle zu `Root`); nur das Recht, mit ihr den Entwicklungsordner zu setzen, endet mit der Anfrage. Die Wurzel ist ein Objekt des Hosts im selben Prozess und geht durch keinen Vertrag.
- Die Definition der Einstellung trägt die Erweiterung `extension-development` bei (E213), der Lader des Kerns beobachtet den Wert (E193). Ist die Erweiterung aus, gibt es die Definition nicht, und es gilt keine Ausnahme von der Vertrauensfrage; ein gespeicherter Ordner bleibt liegen und gilt wieder, sobald sie an ist. Heute ist es dasselbe: Die Ausnahme „gilt nur, solange die Erweiterung läuft“ (`development.ts:14`), weil sonst niemand die Fähigkeit `trust-exemption` anbietet (`src/main/ipc/plugins/trust-exemption.ts:10-25`).
- Baut: app-rahmen/140 zieht den Wert in Schritt 7 aus `extension-development.json` in die Ablage der Schicht und legt die Definition bis dahin im Kern an; erweiterungen/82 zieht die Definition in die Daten der Erweiterung und baut das Schreiben nur aus der Ordnerwahl. Die Ordnerwahl als Operation baut erweiterungen/55 in Schritt 9.

### `log`

```ts
interface LogService {
  error(operation: string, error: unknown): void
}
```

Alle fünf Nutzer rufen nur `error(vorgang, fehler)`. Nutzer-Plugins behalten `logger.error`, `warn`, `info`, `debug` der API v1, nur Text.

### `platform`

```ts
interface PlatformService {
  readonly id: 'darwin' | 'win32' | 'linux'
}
```

Vier Erweiterungen lesen nur `id` und bilden daraus Pfadregeln (`pathPlatformFor`). Git nutzt dazu drei Methoden, die Wissen über Git sind und in einen eigenen Port gehören:

```ts
/** Eigener Port von Git (`ports.gitHost`); Adapter aus `HostPlatform` (`src/main/ports/host-platform.ts:43-48,108`). */
interface GitHost {
  check(refresh?: boolean): Promise<GitInstallation>
  onChange(listener: (installation: GitInstallation) => void): Disposable
  /** Das Programm `git` samt Shell-Umgebung für sichtbare Läufe. */
  terminal(): Promise<ShellCommand | undefined>
}
```

Aufrufer: `gitTerminal()` in `routes/git-actions.ts:75`, `gitSupport.check(refresh)` in `:106`, `gitSupport.onChange` in `routes/git-bar-routes.ts:22`. Den Port baut erweiterungen/66, das den Eintrag `platform` von Git entfernt.

### `system` (vorerst nur Kern)

```ts
interface SystemService {
  message(page: PageRef | null, message: { kind: string; message: string; detail?: string; buttons: string[]; cancelId?: number; defaultId?: number }): Promise<number>
  /** Die drei Dialoge stellen eine Wurzel der Art `chosen` aus; der Host vermerkt an ihr die Anfrage des Kontexts (V6). */
  chooseFolder(context: RequestContext): Promise<Root | null>
  chooseFile(context: RequestContext, filter: { name: string; extensions: string[] }): Promise<Root | null>
  chooseSaveFile(context: RequestContext, options: { suggestedName: string; extension: string }): Promise<Root | null>
  openPath(root: Root, entry: EntryPath): Promise<string | null>
}
```

Nutzer: git (`message` in der Route der Rückfrage nach E215, `openPath`), worktrees (`openPath`), extension-development (`chooseFolder`), design-studio (`chooseFile`), interactions (`chooseSaveFile`), studio-assistants über das Bündel (`message`). Die drei Dialoge, die eine Wurzel ausstellen, nehmen den Kontext der Anfrage statt ihrer Seite (Vorschlag V6, Befund 14 der dritten Prüfung): Das Fenster des Dialogs ist `context.page`, die Wurzel endet mit `context.scope`, und `settings.setChosen` erkennt an ihr die Anfrage. Die drei Erweiterungen, die sie nutzen, rufen sie heute im Handler einer Anfrage des Fensters (`src/main/ipc/plugins/extension-development/routes.ts:25`, `design-studio/studio-design-systems.ts:212`, `interactions/export.ts:23`). E137 nannte die Dialoge „für beide gleich“; E163 nimmt Meldedialoge und gewählte Ordner für Nutzer-Plugins vorerst aus. Damit bleibt für sie kein Teil von `system`.

### `pty` (nur Kern)

```ts
interface PtyService {
  spawn(request: PtySpawnRequest): {
    readonly started: Promise<void>
    write(data: string): void
    resize(cols: number, rows: number): void
    kill(mode: 'terminate'): void
    onData(listener: (text: string) => void): Disposable
    onExit(listener: (exit: PtyExit) => void): Disposable
  }
}
```

Ein Nutzer: git, nur für `git` selbst (fetch, pull, push, `ls-remote`, Tag-Push, Löschen eines fernen Branches, commit) im Hauptordner.

### `guests` (nur Kern)

Das Studio hält heute `Pick<PreviewGuests, 'register' | 'studio' | 'isChat'>` (`design-studio/index.ts:70`); `studio` ist das ganze `GuestTabs`. Der Dienst reicht nur, was das Studio ruft:

```ts
interface GuestsService {
  /** Meldet das Studio bei den Gästen an; `dispose` schließt die Tabs der Art `studio`. */
  register(registration: {
    activeMarking?(root: AbsolutePath): Promise<number | undefined>
    resolve: Dependencies['resolve']
    captureStore: CaptureStore
  }): Disposable
  /** Ob der Tab mit dieser Kennung ein Chat-Tab ist. */
  isChat(id: string): boolean
  checkTab(tabId: TabId): CheckTabView | undefined
  navigate(
    owner: PageRef,
    tabId: TabId,
    action: { kind: 'load'; source: TabSource } | { kind: 'reload' | 'stop' },
    allowed?: () => boolean
  ): Promise<Opened>
  closeTab(owner: PageRef, tabId: TabId): Promise<void>
  discardCapture(root: Root, captureId: string): Promise<void>
  linkCapture(root: Root, captureId: string, noteId: string): Promise<void>
  removeNoteCaptures(root: Root, noteId: string): Promise<void>
  /** Ein Schritt des Studio-Werkzeugs im Prüftab. */
  runCheck: CheckRun['run']
  /** Schließen und Absturz der Gäste, für die Freigabe des Prüftabs. */
  onHostEvent: BrowserHost['on']
}
```

Quellen: `register` und `isChat` in `src/main/chat-preview/preview-guests.ts:21-25,276,299`; die acht übrigen in `src/main/chat-preview/guest-tabs.ts:91-99,126-138`. Das Studio meldet sich in `design-studio/sources.ts` an und ruft `linkCapture` und `removeNoteCaptures` in `studio-notes.ts:30,69,78`. Nicht im Dienst: `history`, `restore`, `save`, `isGuest` und der Rest von `GuestTabs`. Die Interaktionen haben für ihre Gäste den eigenen Port `interactionGuests` (`BrowserHost`); er bleibt eigener Port, der Dienst trägt nur den Weg des Studios.

### `attention` (nur Kern)

```ts
interface AttentionService {
  notice(notice: { title: string; body: string }): void
  tray: { available(): boolean; refresh(): void }
  /** Wartendes eines Ordners an Titel und Dock melden. */
  show(environment: AbsolutePath, ids: readonly string[]): void
}
```

Ein Nutzer: inbox (`ports.systemNotice`, `tray`, `registry.showPluginAttention`). Der Abschnitt im Tray selbst bleibt der Beitrag `tray` der Erweiterung.

### Eigene Ports

Heute steht ein eigener Port im `Core` der Erweiterung unter `ports`; der Zusammenbau reicht das Bündel aus `AppParts.pluginPorts` durch (`src/main/ipc/plugins/define.ts:153-159`, Adapter in `src/main/app/host-parts.ts:220,290`). Die Lint-Regel zählt ihn als Glied `ports.<name>` von `core` (`tests/lint/core-glieder.test.ts:44-48,90-93`). Deshalb bleiben sieben Einträge in der Liste, solange es `core` gibt.

Nach dem Umbau:

- Die Erweiterung nennt ihre Ports in ihren Daten unter `ports`, neben `services` und `calls`. Ihr Haupt-Teil bekommt sie als `context.ports`, nicht unter `core`. Den Weg bringt erweiterungen/57, zusammen mit `services`.
- Ein Port, der im Umbau neu entsteht (`ports.gitHost`, `ports.interactionStore`, `ports.gitCli`, `ports.gitFiles`, `ports.whiteboardStore`, der Zugang des Systemmonitors), hängt von Anfang an an `context.ports`. Er ist nie ein Glied von `core` und nie ein Eintrag der Liste.
- Der Adapter bleibt im Zusammenbau (`pluginPorts`), bis die Grenzprüfung dem Ordner einer Erweiterung den Import von Electron oder Node erlaubt.
- `CoreContext.core` wird entfernt, nicht geleert. Die Nachfolge-Regel vergleicht je Erweiterung die Namen unter `ports` mit den Adaptern in `pluginPorts`: Ein genannter Port ohne Adapter scheitert, ein Adapter ohne Nennung auch. Die sieben Einträge der Liste ziehen in erweiterungen/93 von `core.ports` nach `context.ports` um und fallen dort mit der Liste.

Eigene Ports nach dem Umbau: die sieben der Liste, die neun der Interaktionen (auf #351 sieben; Abschnitt 8), dazu `ports.interactionStore`, `ports.gitCli`, `ports.gitFiles`, `ports.gitHost`, `ports.whiteboardStore` (seit #79) und der Zugang des Systemmonitors zur Diagnose (erweiterungen/73).

### Die API v1 im Dienstmodell (E128, E162, E183)

`ExtensionApi` (`src/shared/extension-api/api.ts`) bleibt die Fläche, die jedes Nutzer-Plugin ohne Nennung bekommt.

| API v1 | Wird | Gurt |
| --- | --- | --- |
| `data.loadData`, `data.saveData` | Host-Dienst `profile`, ein Dokument | 1 MB (`too-large`) |
| `logger.*` | Host-Dienst `log` | nur Text |
| `events.publish` | Teil der Grundfläche, gedeckt vom Feld `events` des Manifests; der Host prüft Kennung und Manifest wie heute | nur `ext.<id>.*` |
| `events.on`, `events.since` | Der Strom der Ereignisse des Katalogs (agenten-zugriff/42), abonniert als `plugin` mit der Kennung der Erweiterung; die Verbindung `extension-host` hat dafür keinen eigenen Weg mehr (erweiterungen/62, Kriterium 8; das Fenster hängt erweiterungen/54 an den Strom). Teil der Grundfläche wie `publish`: kein Eintrag in `calls`. | die Ereignisse des Kerns, die eigenen `ext.<id>.*` und die der Erweiterungen aus `uses` |
| `files.read`, `files.update`, `files.follow`, `files.poll` | Operationen des Bereichs Dateien, gerufen als `plugin` (`extensionApi.readFile`, `updateFile`; erweiterungen/62). Das ist der eine Weg (E212): Der Dienst `files` hat für Nutzer-Plugins keine Methode. | nur Text, `expect`, gesperrte Pfade an der Operation (E212), aktive Umgebung. `files.follow` folgt dem Ereignis `files.changed` aus dem Strom der Zeile darüber (`src/shared/extension-api/api.ts:83-86`). |
| `settings.get`, `settings.set` | Operationen `settings.get`, `settings.set`, gerufen als `plugin` (`extensionApi.settings`, `setSetting`; erweiterungen/62). `settings.watch` ist die eine Methode des Dienstes `settings` für Nutzer-Plugins (E189; erweiterungen/74). | nur eigene Schlüssel |
| `environment.active` | Anfragekontext (`extensionApi.active`) | |
| `sessions.list`, `sessions.status` | Operation `sessions.list` (`extensionApi.sessions`) | lesend |
| `sessions.start` | Operation mit Wirkung `navigate`: öffnet den Dialog „Neue Session“ (`extensionApi.startSession`) | braucht ein Fenster |
| `tickets.list`, `tickets.read`, `tickets.writeTicket` | Operationen des Boards (`extensionApi.tickets`, `writeTicket`) | |
| `git.state` | Operation von Git (`extensionApi.gitState`) | lesend |
| `commands.run` | bleibt ein Dienst der Plugin-API am Fenster (`extensionApi.runCommand`) | `EXTENSION_COMMANDS` |
| `workflows.intercept` | bleibt; Feld `intercepts`, Freigabe je Lauf (ADR `0040`) | |
| `status.set`, `diagnostics`, `ext` | bleiben, wie sie sind | |

Die zehn `extensionApi.*`-Einträge hängt erweiterungen/62 auf den Katalog um; `loadData`, `saveData` und `log` baut erweiterungen/75 als Dienste `profile` und `log`, `publish` ebenfalls, aber nicht als Dienst (E190); das Lesen von Ereignissen (`on`, `since`; `EventsApi`, `api.ts:288-294`) hängt erweiterungen/62 an den Strom des Katalogs (Befund 13 der dritten Prüfung: Die dritte Fassung nannte dafür keinen Weg). Damit hat jede Methode der API v1 genau einen Weg: Operation oder Strom (62) oder Dienst (75), nie zwei.

**Regel für das Manifest:**

- Ohne `services` und ohne `calls` bekommt ein Nutzer-Plugin genau die Tabelle oben, nicht mehr und nicht weniger (E162). Bestehende Erweiterungen laufen unverändert, eine neue Vertrauensfrage kommt für sie nicht.
- `calls` nennt Operationen des Katalogs über die Tabelle hinaus. Die Operationen aus der Tabelle muss niemand nennen. Aus dem Bereich Dateien darf ein Nutzer-Plugin nichts über die Breite der API v1 hinaus nennen: Ein Manifest mit einer solchen Operation lädt nicht (E212). Maßgeblich ist eine feste Liste in erweiterungen/74: die Dateioperationen des Katalogs ohne die zwei, auf die `files.read` und `files.update` fallen.
- `services` nennt Dienste über die Tabelle hinaus. Es gibt genau zwei: `settings` (für `watch`) und `platform` (E189); jeder andere Name lässt das Manifest nicht laden.
- Nennt eine Erweiterung aus den Nutzerdaten `calls` oder `services`, kommt die Vertrauensfrage auch für sie (E164). Der Entwicklungsordner bleibt ausgenommen, solange `extension-development` an ist (E213).
- Eine Kern-Erweiterung nennt `services`, `calls` und `ports` in ihren Daten. Für sie gibt es keine Grundfläche: Was sie nicht nennt, erreicht sie nicht.

E128 nennt `publish` einen Host-Dienst, E137 zählt elf Dienste ohne ihn. Diese Fassung führt keinen zwölften Dienst ein: `publish` hängt wie `intercept` an einem eigenen Feld des Manifests (E190).

### Was für Nutzer-Erweiterungen gefährlich wäre

| Dienst | Gefahr | Stand |
| --- | --- | --- |
| `pty` | Startet beliebige Programme mit den Rechten des Nutzers, sichtbar im Fenster und mit dessen Shell-Umgebung. | nur Kern (E137) |
| `files` mit freier Wurzel | Liest und schreibt außerhalb des offenen Ordners, auch `.claude/`, `.mcp.json`, `CLAUDE.md`. | Wurzeln nur ausgestellt; für Nutzer-Plugins nur die aktive Umgebung; Sperre am Dienst für alle (E191) und an den Dateioperationen für `plugin` (E212) |
| `appFiles` | Nennt Pfade in den App-Daten: Tokens, `extension-trust.json`, Profile anderer Erweiterungen. | nur Kern (E137) |
| `system.openPath` | Öffnet eine Datei mit dem Programm des Systems, also auch ein ausführbares. | nur Kern (E137); nimmt Wurzel und Eintrag statt eines freien Pfads |
| `system`, Dialoge | Eine Erweiterung kann eine Meldung zeigen, die wie eine Frage von Minimap aussieht. | vorerst nur Kern (E163) |
| `guests` | Eingebettete Webinhalte mit Aufnahmen und Navigation. | nur Kern (E137) |
| `attention` | Zeigt Systemhinweise, verändert Tray und Dock. | nur Kern (E137) |
| `profile`, `settings` | Nur im eigenen Namensraum harmlos; fremde Dokumente wären ein Leck. | eigener Namensraum; fremdes nur über Operationen (E165) |

Der Rahmen dazu: Der Haupt-Teil einer Nutzer-Erweiterung läuft im Erweiterungs-Host mit Node; `node:fs` und `child_process` erreicht er ohne jeden Dienst. Die Gurte der API v1 sind ausdrücklich „kein Sicherheitsrand“. „Nur Kern“ heißt deshalb: Minimap bietet es nicht an und lädt ein Manifest nicht, das es nennt. Es heißt nicht, dass die Erweiterung es nicht könnte.

### Wie API v1 heute Rechte benennt und wie der Nutzer sie erteilt

- **Im Manifest** (`src/shared/extension-api/manifest.ts:146-213`) stehen `capabilities`, `intercepts` (`{ run?, task?: { reasons } }`), `events`, `settings`, `uses`, `activation.events`, `diagnostics` und `contributes`. `services` und `calls` kommen dazu.
- **Vertrauen** gilt je Ordner und Inhalts-Hash: `ExtensionTrust` hält je Umgebung Kennung → Hash (`src/main/ipc/plugins/extension-trust.ts:38-47`, Datei `userData/extension-trust.json`); gefragt wird nur für eine Erweiterung aus dem Ordner einer Umgebung (`place === 'folder'`, `src/main/ipc/plugins/user-extensions.ts:185`), einmal und nach jeder Änderung neu. Eine Erweiterung in `userData/extensions/` startet heute ohne Frage; mit `calls` oder `services` fragt sie künftig auch (E164). Die Erweiterung im Entwicklungsordner ist ausgenommen; heute über die Fähigkeit `trust-exemption`, künftig über die Einstellung, die der Lader beobachtet (E193) und die nur gilt, solange `extension-development` an ist (E213).
- **Woran das Vertrauen für eine Erweiterung aus den Nutzerdaten hängt (E227, war Vorschlag V10).** Entschieden ist: Es wird gefragt (E164), das Vertrauen gilt profilweit je Kennung und Hash, und ohne Fenster lädt eine unvertraute nicht (E227). Die Form dazu: Kennung → Hash über den Ordner der Erweiterung, mit derselben Funktion wie heute (`contentOf`), in derselben Einstellung, die app-rahmen/140 in die Schicht zieht, mit der Geltung `app` statt `folder`. Die Frage stellt das erste Fenster, das nach dem Laden offen ist. Ohne Fenster (`minimap serve`) lädt eine solche Erweiterung nicht, bis ein Fenster gefragt hat: Unlesbar oder fehlend heißt nicht vertraut (`extension-trust.ts:1-12`).
- **Gurte statt Rechte** (`guards.ts`): gesperrte Pfade beim Schreiben, eine Liste erlaubter Befehle (`EXTENSION_COMMANDS`), `files` nur in offenen Ordnern und nur Text, `data` höchstens 1 MB.
- **Eine einzige Freigabe je Vorgang:** Eingriffe in Workflows. Das Manifest nennt `intercepts`, die Liste zeigt „greift in Workflows ein“, und der Supervisor gibt die Eingriffe je Lauf frei (ADR `0040`; `Interceptor.authorize(environment, run)`, Grund `permission`).
- **Wörter in der Vertrauensfrage (Vorschlag V11).** Eine Operation hat im Katalog nur eine englische `description` für das Modell (`AgentOperation`, `src/shared/agent-api/define-operation.ts:94-140` auf #351), kein Wort in zwei Sprachen. Die Frage zeigt deshalb je Dienst ein Wort (es sind zwei: `settings`, `platform`) und je Operation zwei Wörter und die Kennung: das Wort ihres Bereichs (der Präfix der Kennung, E146) und das Wort ihrer Wirkung (lesen, ändern, zeigen), dahinter die Kennung als Kennung. Alle Wörter stehen deutsch und englisch in `src/shared/i18n/`; Bereiche und Wirkungen sind geschlossene Mengen, und ein Regeltest scheitert, wenn ein Präfix des Katalogs kein Wort hat. Die Frage bekommt keinen erklärenden Satz. Texte und Regeltest legt erweiterungen/74 an.

## 4 · Die Slots mit einem Zweck

E139 legt das Ziel der drei Plätze fest. Die Plätze der Oberfläche entwirft Pull Request #357 (sein Ticket 13, E147); erweiterungen/86 übernimmt das Ergebnis und baut danach nur die zwei Plätze des Fensters aus E139, erweiterungen/87 den Platz des Hauptprozesses. So entwirft niemand dieselben Plätze zweimal.

### `studioFrame` (Fenster)

- **Erklärt** in `src/renderer/src/frame/plugin-slots.ts:106-114` (Typ `StudioFrame`, nicht exportiert) und `:155` (`PluginSlots.studioFrame`, der erste Anbieter gewinnt, `:189`); Feld der Erweiterung in `src/renderer/src/plugins/define.ts`; Speicher `src/renderer/src/stores/plugin-slots.ts:128,147`.
- **Form:** `prototype(id)`, `reveal(id, source)`, `devVersion(prototypeId)`, `sidebar() → { state, switches, stop() }`, `draft()`, `showChat()`, `designStart()`. Sieben Dinge, die nur das Studio kennt.
- **Füllt:** `src/renderer/src/plugins/design-studio/index.ts:32-63`.
- **Liest:** `components/browser/BrowserModeBar.vue:29` (`devVersion`), `components/interactions/InteractionToStudio.vue:59,69` (ob es das Studio gibt), `components/interactions/StudioOfferDialog.vue:23` (`prototype().session`), `stores/studio-exchange.ts:32-38` (`reveal`), `composables/use-design-system-request.ts:13,16` (`designStart`, für `NewSessionDialog.vue:89`), `composables/use-right-draft.ts:23` (`draft`), `stores/right-sidebar.ts:39-201` (`sidebar`, `showChat`).
- **Entschieden (E139):** Fähigkeit des Fensters `design-studio.frame`, Regel „einer“, neben der bestehenden `design-studio.tabs`. Die Leser sind Rahmen und andere Erweiterungen, die fragen, ob das Studio da ist und was es zeigt; das ist die Richtung „Kern fragt Erweiterung“. `reveal` und `showChat` sind Befehle an das Studio und könnten Operationen sein (`studio.prototype.reveal`); solange sie nur das Fenster betreffen, reicht die Fähigkeit. Die Geschwister `studioOffer`, `studioProposals`, `nativeChat` und `terminalSession` stehen im selben Typ und sind derselbe Fall; sie zählen nicht zu den dreien, gehören aber in denselben Entwurf.

### `openQuestion` (Fenster)

- **Erklärt** in `src/renderer/src/frame/plugin-slots.ts:136` (`type OpenQuestion = (question: RunQuestion) => Promise<boolean>`, der erste gewinnt, `:180`).
- **Füllt:** `src/renderer/src/plugins/inbox/index.ts:39` (`openInboxQuestion`).
- **Liest:** `components/dialogs/AutopilotDialog.vue:72-74,116` und `AutopilotWorkingRow.vue:28`: Der Autopilot-Dialog öffnet die Rückfrage eines Laufs in der Inbox.
- **Entschieden (E139):** Operation der Inbox, die das Fenster ausführt (`inbox.question.show`, Wirkung „Ansicht“). „Zeige diese Rückfrage“ ist ein Befehl mit Antwort ja oder nein; als Operation erreicht sie auch ein Agent mit der Stufe Ansicht, und der Rahmen braucht kein Feld dafür. Ist die Inbox aus, antwortet das Tor mit `extension-off`; der Dialog zeigt den Knopf dann nicht.

### `askAutopilotQuestion` (Hauptprozess, kein Slot des Fensters)

- **Erklärt** in `src/main/ipc/plugins/contributions.ts:64` (`MainContributions`), gesammelt `:175-178` (der erste Beitrag, sonst `'unavailable'`), `asksAutopilotQuestions()` `:173` sagt nur, ob jemand beiträgt; Fassade `service-contributions.ts:20-29` (ein Aufruf startet die Inbox).
- **Trägt bei:** die Inbox, `inbox/index.ts:270-278` über `autopilotAsks` (`inbox/autopilot-asks.ts:35`), angeboten `:359-360`.
- **Liest:** der Autopilot, `src/main/app/autopilot-parts.ts:84,199,205` → `autopilot/ask-questions.ts:61`; verdrahtet in `src/main/app/phases/work.ts:107` (`questionAsks: contributions`).
- **Entschieden (E139):** Fähigkeit im Hauptprozess `autopilot-questions`, Regel „einer“, Methode `ask(question) → { value } | { reason: 'unavailable' | … }`, Anbieter vorerst nur Kern. Der Autopilot (Kern, E98) fragt eine Erweiterung; genau dafür ist der Katalog `capabilities` da, und er kennt schon die Regel „einer“ und den Grund „niemand bietet an“. Eine Operation der Inbox ginge auch, hieße aber, dass der Kern eine Erweiterung beim Namen ruft. Der Name steht im Namensraum des Kerns; Fähigkeiten im eigenen Namensraum erklären nur Kern-Erweiterungen (E166).

Im selben Behälter stehen vier Geschwister mit demselben Muster: `handoverInbox`, `decisionWaits` (von der Inbox, gelesen von den Interaktionen), `workflowDecisions`, `interactionSessions` (von den Interaktionen, gelesen von der Inbox). Sie sind die Abhängigkeit in beide Richtungen; daraus werden Operationen und ein Ereignis (E139, erweiterungen/84).

## 5 · Die Abhängigkeit des Plugin-Hosts von `workflows`

**Wo sie steht**

- `src/main/ipc/plugins/define.ts:19`: `import { localInterceptor, type Interceptors } from '../../workflows'`. `StartOptions.interceptors?: Interceptors`; die Funktion `workflows(id, plugin, scope)` baut `PluginWorkflows.intercept(level, handler)` mit `localInterceptor(entry, handler)` und `interceptors.add(local, rank)`; der Rang ist die Stelle in der Liste der Kern-Erweiterungen. Eine Erweiterung mit `intercepts` in den Daten startet sofort.
- `src/main/ipc/plugins/extension-host.ts:47`: `import type { Interceptor, InterceptReply } from '../../workflows'`; `interceptors()` (um Zeile 428) baut für jede Nutzer-Erweiterung mit `intercepts` im Manifest einen `Interceptor` mit `authorize` (Freigabe je Lauf) und `appliesTo`.
- `src/main/ipc/routes/all.ts:147`: `createInterceptors(() => extensionHost.interceptors?.() ?? [], extensionHost.checksReady)`; das Register geht an `switchMainPlugins(…, { interceptors })` und an `routeWorkflowRuns`.
- Das Register selbst: `src/main/workflows/intercept/registry.ts` (`Interceptor { id, level, reasons, authorize?, appliesTo?, handle(step) }`, `InterceptReply`, `Interceptors { ready?, add(interceptor, rank), list(level, environment?) }`, `createInterceptors`, `localInterceptor`). Leser in `workflows`: `intercept/gate.ts`, `monitor/index.ts`.
- Die benannte Ausnahme in der Grenzprüfung: `.fallowrc.main.jsonc:340`, `{ "from": "plugin-host", "allow": ["lifecycle", "page", "platform", "quit", "settings", "workflows"] }`.
- Die geteilten Typen liegen schon außerhalb von `workflows`: `src/shared/extension-api/intercept.ts` (`InterceptLevel`, `RunStep`, `TaskStep`, `InterceptHandler`) und `src/shared/workflows/intercept.ts`.

**Wie daraus ein Host-Dienst wird**

1. Die Schnittstelle des Registers (`Interceptor`, `InterceptReply`, `Interceptors`) wandert in einen Port, `src/main/ports/interceptors.ts`. Sie nennt nur Typen aus `src/shared`.
2. `createInterceptors` und `localInterceptor` wandern in den Plugin-Host; sie kennen keinen Workflow, nur Rang, Ebene und Gründe.
3. `workflows` bekommt das Register als Port im Zusammenbau, wie heute schon über `routeWorkflowRuns(router, { …, interceptors })`. Die Richtung dreht sich: `workflows` liest einen Port, der Plugin-Host importiert `workflows` nicht mehr, und `"workflows"` fällt aus der Zeile in `.fallowrc.main.jsonc`.
4. Für die Erweiterung ändert sich nichts: `workflows.intercept(level, handler)` bleibt im Kontext und in API v1, das Manifest nennt weiter `intercepts`. Im Dienstmodell ist es der eine Dienst, den es für Kern und Nutzer schon gleich gibt, samt Freigabe je Lauf.

Das ist ein eigenes kleines Ticket (erweiterungen/69) und hängt an keinem anderen Dienst.

## 6 · Was eine neue Kern-Erweiterung heute braucht

Aus `docs/howto/neue-kern-erweiterung.md` und den Listen selbst. Das Rezept spricht von „drei Listen“; es sind vier, dazu zwei Dateien mit einem Eintrag je Erweiterung.

**Dateien (drei Teile)**

1. Daten: `src/shared/plugins/<id>/index.ts` (`definePlugin`) und `src/shared/plugins/<id>/contract.ts` (`withContract`), dazu die Vertragsbereiche unter `src/shared/contract/`.
2. Haupt-Teil: `src/main/ipc/plugins/<id>/index.ts` (`defineMainPlugin`, Schnittstelle `Core` und `fields`).
3. Renderer-Teil: `src/renderer/src/plugins/<id>/index.ts` (`defineRendererPlugin`).

**Listeneinträge**

| Nr. | Liste | Datei | Was einzutragen ist |
| --- | --- | --- | --- |
| 1 | `corePlugins` | `src/shared/plugins/index.ts` | Import und Element |
| 2 | `corePluginsWithContract` | `src/shared/plugins/contracts.ts` | Import und Element, selbe Reihenfolge |
| 3 | `mainPlugins(traces, gitMain)` | `src/main/ipc/plugins/index.ts` | Import und Schlüssel; `satisfies MainPartsById<…>` verlangt ihn |
| 4 | `rendererPlugins` | `src/renderer/src/plugins/index.ts` | Import und Schlüssel; `satisfies RendererPartsById<…>` |
| 5 | Liste eigener Dateien | `scripts/quality/plugin-removal.json` | die drei Ordner und was sonst nur der Erweiterung gehört (`tests/lint/plugin-removal-list.test.ts`; der CI-Job „Probe Entfernen“ läuft je Eintrag von `corePlugins`) |
| 6 | `ALLOWED[<id>]` | `tests/lint/core-glieder-erlaubt.ts` | jedes genutzte Glied mit Grund (der Test verlangt einen Schlüssel für jede Erweiterung mit Haupt-Teil) |

**Nur bei Bedarf**

- Eigener Port: Typ in der Erweiterung, Adapter in `src/main/app/host-parts.ts` unter `pluginPorts`, Fake in `tests/unit/main/app/compose-fakes.ts`.
- Fähigkeit: Name in `src/shared/capabilities/names.ts` und Eintrag in `index.ts`.
- Ereignisse: in den Daten mit `ORIGINS`, dazu `docs/ereignisse.md` und `docs/breaking-changes.md`.
- Texte: `messages: { de, en }` in den Daten. Beispiel für `dev:web`: `tests/web/plugins/<id>/` (wird ohne Liste gefunden).

**Was schon aus dem Ordner folgt:** die Zonen der Grenzprüfung (`autoDiscover` in `.fallowrc.jsonc`: `core-plugin-shared/<id>`, `core-plugin-main/<id>`, `core-plugin-renderer/<id>`; `tests/lint/zone-der-erweiterungen.test.ts`).

**Was aus dem Ordner folgen könnte**

- Die vier Listen (1 bis 4): ein Skript liest die Ordner und schreibt je Prozess ein Verzeichnis; ein Lint-Test vergleicht (E140, erweiterungen/59). Die Reihenfolge braucht dann ein Feld in den Daten, weil sie heute den Rang der Interceptors und die Reihenfolge im Fenster trägt.
- Die Liste eigener Dateien (5): die drei Ordner sind Regel; nur was außerhalb liegt (Adapter, Fixtures, Tests), bräuchte noch einen Eintrag. Liegen Adapter und Tests im Ordner der Erweiterung, entfällt die Datei.
- `ALLOWED` (6): entfällt mit erweiterungen/93.
- Die drei Teile selbst: ein Ordner `plugins/<id>/` mit `data.ts`, `main.ts`, `renderer.ts` ist möglich, verlangt aber, dass die drei Bundler und die Zonen der Grenzprüfung nach Datei statt nach Ordner trennen. E182 entscheidet es: Der eine Ordner trägt Daten und Haupt-Teil, der Fenster-Teil bleibt im Renderer.
- Der Adapter eines eigenen Ports unter `pluginPorts` in `host-parts.ts`: könnte die Erweiterung selbst mitbringen, sobald die Grenzprüfung einem Ordner der Erweiterung den Import von Electron oder Node erlaubt.

## 7 · Bestehende Tickets

Stand der ersten Fassung (21. Dezember 2026), nicht neu erhoben. Seither gilt: 38 ist ersetzt (E166), und 57 bis 59 sind im zweiten Schnitt in erweiterungen/62 bis 93 aufgegangen; die Tabelle der Tickets steht im Plan unter „Tickets des Umbaus“. Wo `stage` im Kopf und `Status` voneinander abweichen, stehen beide.

**`.scratch/erweiterungen/issues/`**

| Ticket | Verlangt | Stand |
| --- | --- | --- |
| 35 · Fähigkeiten im Hauptprozess für Nutzer-Erweiterungen über den Erweiterungs-Host | Nutzer-Erweiterungen bieten Fähigkeiten im Hauptprozess über den MessagePort an (zuerst nur `message-delivery`). | `stage: verify`, Status `ready-for-agent`; 6 von 6 Kriterien abgehakt |
| 38 · Glieder von `core` in die API heben | Tabelle Glied × Erweiterung × Grund, jedes Glied in die API v1 heben oder als „bleibt Kern“ begründen, dazu die Entscheidung zu Fähigkeiten im eigenen Namensraum. | `stage: backlog`, Status `ready-for-agent`, blockiert von 31; 0 von 7 Kriterien (Kommentar vom 21.12.2026) |
| 48 · Aktivierung, Filter und Pflichtprüfungen im Host verbinden | Ein Weg im Host für Aktivierung, Filter und Pflichtprüfungen; Abschalten und Startfehler beenden Beiträge, Abos und Timer. | Status `needs-triage`; 2 von 3 Kriterien, offen das Beenden bei Abschalten und Startfehler |
| 49 · Anbieter und Aktivierungsstatus im Fenster angleichen | Das Fenster zeigt Anbieter und Aktivierung so, wie der Host sie führt. | Status `needs-triage`, blockiert von 48; 0 von 3 |
| 50 · Lesen und Eingreifen für Erweiterungen verbindlich abgrenzen | Grilling: wer nur liest und wer eingreift; Ergebnis ist ADR `0040`. | `stage: verify`, Status `needs-triage`; 3 von 3 |
| 51 · Reine Anzeigen ohne Eingriffsmöglichkeit anbinden | Anzeigen lesen Workflow-Ereignisse, ohne eingreifen zu können. | `stage: verify`, Status `needs-triage`, blockiert von 48 und 50; 3 von 3 |
| 56 · Entwurf der Host-Dienste | Der Plan nennt jeden Dienst mit Schnittstelle, wie das Manifest ihn anfordert und wer ihn erteilt, die Rechte auf Operationen (Art `plugin`), Slots, Interceptors und je Eintrag der 122 das Ziel; geprüft mit `review-plan loesung`. | Status `ready-for-human` (Grilling) |
| 57 · Host-Dienste bauen | Kern- und Nutzer-Erweiterung fordern denselben Dienst gleich an; nicht Angefordertes ist unerreichbar; Nutzer-Erweiterung erst nach Freigabe; Typenpaket und Doku. | Status `needs-info`, blockiert von 56 und workflow-board/68 |
| 58 · Kern-Erweiterungen rufen Fachliches über den Katalog | Fachliche Einträge je Erweiterung entfernt, `probe:remove` je Erweiterung, betroffene E2E. | Status `needs-info`, blockiert von 56, agenten-zugriff/48, workflow-board/72, git/09, agent-inbox/63, design-studio/31, sessions/73, app-rahmen/122 |
| 59 · Die Erlaubnisliste ist leer | 0 Einträge oder Entscheidung des Nutzers; `CoreContext.core` weg; Beispiel-Erweiterung in einem Ordner ohne Listeneintrag; Doku. | Status `needs-info`, blockiert von 57, 58, 38 |

Welche Operation welches Ticket baut und welche Blocker fehlten, steht in Abschnitt 9. erweiterungen/40 („Port `autopilotQuestions` der Inbox prüfen oder entfernen“) berührt erweiterungen/81.

**`.scratch/kern-und-ports/issues/`**

| Ticket | Verlangt | Stand |
| --- | --- | --- |
| 02 · `GitFiles` ohne optionale Methoden | Zehn optionale Methoden des Ports werden Pflicht. | `needs-triage`; 0 von 4 |
| 03 · Explorer liest Ordner als Ergebnis | Ordner lesen liefert ein Ergebnis statt einer Ausnahme. | `needs-triage`; 0 von 3 |
| 04 · Umgebung öffnen ohne `node:fs` | Ein eigener kleiner Port statt `node:fs` beim Öffnen. | `needs-triage`; 0 von 4 |
| 05 · Einrichtung ohne Ausnahmen als Kontrollfluss | Setup liefert Ergebnisse statt Ausnahmen. | `needs-triage`; 0 von 3 |
| 06 · Marken (`AbsolutePath`) in der Git-Naht | Recherche und Schnitt, wo Marken in der Git-Naht stehen sollen. | `needs-triage`; 0 von 3 |
| 07 · `workflows` in Architektur und Glossar beschreiben | Doku für den Bereich `workflows`. | Status `wontfix` (doppelt zu geteilte-domaene/07); 0 von 3 |
| 08 · Schnitt des Ordners `git` entscheiden | Grilling zum Schnitt des Ordners. | `needs-triage`; 0 von 3 |
| 09 · `claimReplace` im Datei-Port | Schließt das Fenster zwischen Prüfen und Ersetzen in `EnvironmentFiles.update`. | `needs-triage`; 0 von 7 |

Berührungen: 02 und 06 ändern `GitFiles`, das erweiterungen/73 zu einem eigenen Port von Git macht; 09 ändert die Naht, aus der der Dienst `files` entsteht (erweiterungen/57 reicht die Typen des Ports durch, die Reihenfolge ist deshalb frei); 08 entscheidet mit, wo die Ports von Git liegen und ob `src/main/git` der Erweiterung gehört (für die Handler gilt E192: beim Fachcode im Kern).

## 8 · Fläche außerhalb der 122

Die Lint-Regel liest nur `src/main/ipc/plugins/<id>/index.ts` und löst nur Schnittstellen auf, die in derselben Datei stehen. Was sie nicht sieht:

| Was | Wo | Warum es zählt |
| --- | --- | --- |
| Neun Ports der Interaktionen (`InteractionPorts`): `canonicalPath`, `interactionsTool`, `interactionGuests`, `interactionPackages`, `interactionSnapshots`, `interactionFileCopies`, `networkTransport`, `interactionExportRenderer`, `interactionExportFiles`. Auf #351 sind es sieben: `canonicalPath` und `interactionsTool` gibt es dort nicht (`interactions/parts.ts:66-98` auf #351). | erklärt in `src/main/ipc/plugins/interactions/parts.ts`, also außerhalb von `index.ts` | Sie fehlen in der Liste; die wahre Zahl ist 131 statt 122, auf #351 130 statt 123. Für `networkTransport` gibt es keinen Adapter. erweiterungen/63 trägt ein, was `main` dann hat, erweiterungen/72 meldet sie unter `ports` an. |
| `operationsOn: interactionsOn` (nur auf #351) | `interactions/index.ts:300`, `interactions/operations.ts:83-98` auf #351 | Liest das Profil-Dokument `settings` und zwei Einstellungen aus `core`, um dem Tor zu sagen, für welche Umgebung die Operationen der Erweiterung an sind. Kein eigenes Glied der Liste; nach E214 liest es über den Dienst `settings` (erweiterungen/72). |
| `bindGit(internals)` mit `GitInternals = { cli, files, worktrees, setupApprovals, reviews }` | `src/main/ipc/plugins/git/service.ts:174` (Typ) und `git/index.ts:55` → `src/main/ipc/plugins/git-assembly.ts:9` → `src/main/app/phases/work.ts:35-48` | Der Haupt-Teil von Git bekommt den rohen `GitCli` und `GitFiles` als Argument, an `core` vorbei. |
| `systemMonitorMain(traces.openMonitor)` | `src/main/ipc/plugins/index.ts` | Ein Zugang zur Diagnose als Closure. |
| Das Bündel `assistants` | `src/main/ipc/routes/all.ts:133-138` | Zehn Teile des Kerns unter einem Eintrag: Anbieter, `registry`, `files`, `dialog`, `scopeOf`, Leasing, Prompts, `providers`, `policy`, Konten. |
| Ganze Objekte statt Teile | `core-fields.ts` | Ein Blatt `true` reicht das ganze Objekt durch; `Pick` im Typ gilt zur Laufzeit nicht. Beispiel: `guests.studio` ist das ganze `GuestTabs`. |
| Direkte Importe von Kern-Modulen in Haupt-Teilen | u. a. `publish` und `broadcaster` (`src/main/page/publish`), `WindowPart`, `environmentPathIn` (`ipc/routes/window`), Vorschau-Funktionen aus `src/main/explorer` (canvas), seit #79 `createCanvasFile`, `findBoards` und `whiteboardLocation` aus `src/main/whiteboards` (canvas), `src/main/studio` (interactions: `createPrototype`, `prototypeEntry`), `src/main/workflow` (inbox), `windowQuestions`, `startCancels` (git) | Kopplung ohne Glied; die Probe „Entfernen“ sieht sie nicht, weil der Kern bleibt. |
| Der Behälter `contributions` | `src/main/ipc/plugins/contributions.ts` | Inbox und Interaktionen hängen über ihn in beide Richtungen aneinander. |
| Zustand des Kerns, den eine Erweiterung ohne Methode ändert | harness-details kürzt Einträge, die `nativeSessions.relations()` liefert | Schreiben am Tor vorbei. |
| `createPullRequests` an drei Stellen außerhalb der Erweiterung | `ipc/routes/pr-automation.ts:9`, `app/autopilot-parts.ts:65`, `app/pr-removal.ts:71`, dazu `project-map.ts:45` | Der Kern baut Fachliches der Erweiterung selbst; abgeschaltet lebt es weiter. |

E140 zählt diese Fläche zu A10. Es bauen: erweiterungen/63 (die Ports der Interaktionen in der Liste), erweiterungen/64 (Regel für direkte Importe mit Ausnahmeliste), erweiterungen/73 (`bindGit`, `openMonitor`), erweiterungen/79 (das Bündel `assistants`), erweiterungen/84 (`contributions`), erweiterungen/88 bis 92 (die Importe je Erweiterung) und erweiterungen/93 (ganze Objekte fallen mit `coreFields`). Für `createPullRequests` außerhalb der Erweiterung gibt es kein Ticket und braucht es keines: Nach E192 liegt der Handler von `pullRequests.*` beim Fachcode im Kern, die drei Stellen sind dann Fachcode des Kerns und kein Zugang einer Erweiterung. Was gilt, wenn die Erweiterung aus ist, steht in Abschnitt 9 („Erweiterung aus“, E228).

## 9 · Die Operationen je Eintrag

48 Einträge haben das Ziel „Operation“ (nach #351 49), 7 das Ziel „eigene Operation“. Die Tabelle nennt je Eintrag die Kennung, das Ticket, das die Operation baut, und das Ticket, das den Eintrag entfernt. Die Kennungen stehen so in den genannten Gruppentickets (mit `grep` je Kennung geprüft), außer wo „Vorschlag“ dabeisteht. Wo ein Gruppenticket noch den Namen des Fenstervertrags führt (`workflow.show`, `autopilot.state`, `preview.show`), steht dieser; den Namen unter dem Präfix des Bereichs (E146: `board.*`, `autopilots.*`) legt das Gruppenticket fest.

Spalte „Weg“: **ruft** heißt, der Haupt-Teil ruft die Operation eines anderen Bereichs durch das Tor, mit dem Aufrufer seiner Anfrage (E161) und genannt in `calls` (E183). **Handler** heißt, die Kennung ist heute eine Route der Erweiterung selbst, die an einen Dienst des Kerns weiterreicht; der Eintrag fällt, wenn der Handler der Operation dort liegt, wo der Zustand liegt (E192: beim Fachcode im Kern). **Lücke** verweist auf die Liste darunter.

| Erweiterung · Glied | Operation | Weg | Baut | Entfernt den Eintrag |
| --- | --- | --- | --- | --- |
| harness-details · `nativeSessions` | `sessions.read`, `sessions.list`; `sessions.retainLogs`, `sessions.pruneLinks` (Lücke L5) | ruft | sessions/72; erweiterungen/76 | erweiterungen/76 |
| git · `nativeSessions` | `sessions.claimFolder` (Lücke L1; Ablauf nach E215 in Abschnitt 3, „Belegen und Leihen“) | ruft | sessions/92 (neu) | erweiterungen/76 |
| git · `list` | `sessions.list` | ruft | sessions/72 | erweiterungen/76 |
| git · `reviewProfile` | `git.fileReview`, `git.saveFileReview` | Handler | git/12, git/18 | erweiterungen/58 |
| git · `worktreeHolds` | `git.prepareWorktree`; die Halteprüfung liegt dahinter | Handler | git/18 | erweiterungen/58 |
| git · `setupAllowed` | keine eigene: Die Prüfung liegt hinter `git.prepareWorktree` (Lücke L8) | Handler | git/18 | erweiterungen/80 |
| git · `previews` | `preview.show` | ruft | dateien/97 | erweiterungen/85 |
| git · `unattendedAccount` | `providers.preferences` | ruft | kosten/21 | erweiterungen/80 |
| git · `claudeCalls` | `sessions.runTurn` (Vorschlag V9, Lücke L12): ein Lauf mit einem Turn für den Commit-Vorschlag. agent-harness/14 baut den Lauf über den Harness und nennt keine Kennung. | ruft | agent-harness/14 (Lauf); erweiterungen/77 (Operation) | erweiterungen/80 |
| git · `prompts` | `prompts.texts`, gefüllt mit `viewTexts` aus `src/shared/prompts/text-of.ts:42` | ruft | app-rahmen/128 | erweiterungen/80 |
| system-monitor · `terminals` | `sessions.processes` (lesend, profilweit, nur für den Besitzer und `system-monitor`; E225) und `sessions.showTerminal` (nur der Mensch, E231; Lücke L3) | ruft | sessions/95 (neu) | erweiterungen/95 (neu, zweite Probe) |
| worktrees · `worktrees` | `git.watchWorktrees`, `worktrees.worktreeCommit`; `worktrees.cleanUp`, `worktrees.removeWorktree`, `worktrees.removeEntries`, `worktrees.deleteKeptBranch` | Handler | git/12, git/18 | erweiterungen/58 |
| worktrees · `worktreeHolds` | dieselben; die Halteprüfung liegt hinter `worktrees.cleanUp` und `worktrees.removeWorktree` | Handler | git/18 | erweiterungen/58 |
| worktrees · `git` | `git.watchWorktrees`; die Kennung eines Worktrees trägt der Strom heute nicht (L9, Feld `id`) | ruft | git/12; erweiterungen/58 (Feld) | erweiterungen/58 |
| worktrees · `gitFiles` | keine eigene: Ob der Ordner der Umgebung noch da ist, sagt der Strom `git.watchWorktrees` mit einem Grund (L9) | ruft | git/12; erweiterungen/58 (Grund) | erweiterungen/58 |
| extension-development · `extensionProfile` | `settings.get` auf den Entwicklungsordner; die Ordnerwahl `extension-development.chooseFolder` (nur der Mensch, setzt den Wert, E213), der Stand `extension-development.state` | ruft | app-rahmen/122 (`settings.get`), app-rahmen/140 (Wert in der Schicht), erweiterungen/55 (Ordnerwahl); erweiterungen/82 (Definition bei der Erweiterung, Schreiben nur aus der Ordnerwahl) | erweiterungen/82 |
| extension-development · `userExtensions` | keine eigene: Der Lader des Kerns beobachtet die Einstellung (E193) | – | app-rahmen/140; erweiterungen/82 | erweiterungen/82 |
| extension-development · `extensionHost` | keine eigene: derselbe Wechsel | – | app-rahmen/140; erweiterungen/82 | erweiterungen/82 |
| design-studio · `studioInventory` | `app.inventory` (Lücke L6) | ruft | erweiterungen/85 | erweiterungen/85 |
| design-studio · `list` | `sessions.list`, `sessions.get` | ruft | sessions/72 | erweiterungen/76 |
| design-studio · `terminals` | `sessions.typePrompt`, nur `owner` (E194, E211), und `sessions.withdrawPrompt` mit `control` (V16), mit Halten im Kern ohne Aufrufer (E216, E226; Lücke L3, Abschnitt 10); dazu der Strom der Ereignisse für „Gesendet“ und „Zurückgehalten“ (agenten-zugriff/42) | ruft | sessions/93 (neu); design-studio/39 baut in Schritt 9 noch mit dem heutigen Weg | erweiterungen/78 |
| studio-assistants · `assistants` | `sessions.runTurn` (Vorschlag V9, Lücke L12); `providers.targets`, `providers.offer`, `providers.preferences`; `prompts.texts`; Leihen: `sessions.lease` (Lücke L2) | ruft | agent-harness/13, design-studio/35 (Läufe); erweiterungen/77 (Operation); kosten/21; app-rahmen/128; sessions/92 (neu) | erweiterungen/79 |
| inbox · `policy` | `providers.preferences`; die Regeln um einen Turn prüft das Tor | ruft | kosten/21 | erweiterungen/80 |
| inbox · `reviewProfile` | `workflow.reviewNotes`; `workflow.reviewLinks`, `workflow.linkReview` (Lücke L7) | ruft | workflow-board/79; erweiterungen/81 | erweiterungen/81 |
| inbox · `gitFiles` | keine der heutigen: der Hauptordner des Repositories zu einem Ordner und ob das Programm der Inbox da ist (L9) | ruft | git/08; erweiterungen/58 (Felder) | erweiterungen/58 |
| inbox · `git` | `git.watchCheckout`, `git.watchWorktrees`; fester HEAD, verfolgte Dateien der Inbox und die volle Liste der Worktrees fehlen dort heute (L9) | ruft | git/12; erweiterungen/58 (Felder) | erweiterungen/58 |
| inbox · `agentProvider` | `sessions.start` (mit Kennung auch das Fortsetzen, E114), `sessions.stop`, `sessions.list`, `sessions.get`; der Zug der Zustellung: `sessions.runTurn` (Vorschlag V9, Lücke L12) | ruft | sessions/73, sessions/85, sessions/72; agent-harness/13 (Lauf); erweiterungen/77 (Operation) | erweiterungen/77 |
| inbox · `providers` | `providers.targets` | ruft | kosten/21 | erweiterungen/80 |
| inbox · `unattendedAccount` | `providers.preferences` | ruft | kosten/21 | erweiterungen/80 |
| inbox · `terminals` | `sessions.lease`, `sessions.takeOver` (Lücke L2) | ruft | sessions/92 (neu) | erweiterungen/78 |
| inbox · `sessionTools` | geht in `sessions.start` mit Kennung auf (E114): Das Fortsetzen frischt die Werkzeugsätze selbst auf | ruft | sessions/85; erweiterungen/77 | erweiterungen/77 |
| inbox · `list` | `sessions.list`, `sessions.get`, `sessions.read`; das Auffrischen der Liste fällt in die Operationen (Lücke L2) | ruft | sessions/72 | erweiterungen/76 |
| inbox · `contributions` | `interactions.decision` (Lücke L10) | ruft | erweiterungen/84 | erweiterungen/84 |
| inbox · `autopilot` | `autopilot.state` | ruft | always-on-agents/32 | erweiterungen/81 |
| inbox · `autopilotDecisions` | `autopilots.decisions.list`, `autopilots.decisions.record` (Lücke L4) | ruft | always-on-agents/35 (neu) | erweiterungen/81 |
| inbox · `autopilotQuestions` | `autopilots.questions.list`, `autopilots.questions.record` (Lücke L4) | ruft | always-on-agents/35 (neu) | erweiterungen/81 |
| inbox · `prompts` | `prompts.texts`, gefüllt mit `viewTexts` | ruft | app-rahmen/128 | erweiterungen/80 |
| interactions · `studioProfile` | `design-studio.sessionOf` (Lücke L10) | ruft | erweiterungen/83 | erweiterungen/83 |
| interactions · `opener` | nur dieser Branch: `environments.recent`. Auf #351 entfallen | – | – | fällt mit #351 |
| interactions · `worktrees` | nur dieser Branch: `git.watchWorktrees`. Auf #351 entfallen | – | – | fällt mit #351 |
| inbox · `sessionServerFiles` (auf #351) | geht in `sessions.start` mit Kennung auf: Das Fortsetzen stellt das Token der Datei für `--mcp-config` selbst frisch aus | ruft | sessions/85; erweiterungen/77 | erweiterungen/77 |
| interactions · `agentRuns` (auf #351) | `agentAccess.runs` (Vorschlag V9, Lücke L11): die Läufe mit gültigem Token einer Umgebung, lesend | ruft | erweiterungen/85 | erweiterungen/85 |
| interactions · `sessionServerFiles` (auf #351) | `core.status`, Feld `sessionServer` (Vorschlag V9, Lücke L11) | ruft | erweiterungen/85; agenten-zugriff/34 | erweiterungen/85 |
| interactions · `contributions` | `inbox.list` (Empfänger), `inbox.sendMessage` (zustellen); das Warten ist ein Ereignis der Interaktionen | ruft | agent-inbox/62, agent-inbox/63; agenten-zugriff/42 | erweiterungen/84 |
| pull-requests · `git` | `git.watchWorktrees`, `git.watchBranch`, `native.folders`, `newSession.packageWorktree`; Arbeitskopie belegen: Lücke L1 | ruft | git/12; sessions/81, sessions/88; sessions/92 (neu) | erweiterungen/58 |
| pull-requests · `prProfile` | `pullRequests.list`, `pullRequests.inspect`, `pullRequests.change`, `pullRequests.personal` | Handler | git/14, git/19 | erweiterungen/81 |
| pull-requests · `machine` (seit #333) | `pullRequests.claim`, `pullRequests.releaseClaim`, `pullRequests.claims` (Vorschlag V23) | Handler | git/14 nennt sie unter `## Comments`; für `releaseClaim` noch kein Ticket | erweiterungen/81 |
| pull-requests · `workflows` | `workflowRuns.list` | ruft | workflow-board/88 | erweiterungen/81 |
| pull-requests · `workContexts` | `workContexts.read`, `workContexts.create`, `workContexts.assign`, `workContexts.assignments`, `workContexts.links` | ruft | native-agent-sessions/104, 105, 108 | erweiterungen/81 |
| pull-requests · `board` | `workflow.show` | ruft | workflow-board/71 | erweiterungen/81 |
| pull-requests · `boardConfig` | `workflow.config` | ruft | workflow-board/71 | erweiterungen/81 |
| pull-requests · `autopilot` | keine Operation: Ereignis `pull-requests.changed`, das der Autopilot abonniert | Ereignis | erweiterungen/81; agenten-zugriff/42 | erweiterungen/81 |

Die sieben mit dem Ziel „eigene Operation“ (die Erweiterung trägt die Operation selbst zum Katalog bei, im einen Server `minimap`):

| Erweiterung · Glied | Operation | Baut | Entfernt den Eintrag |
| --- | --- | --- | --- |
| extension-development · `ports.extensionTools` | Werkzeuge „extensions“ als Operationen unter `extension-development.*`; `events.since` für das Lesen der Ereignisse | erweiterungen/82; erweiterungen/54 | erweiterungen/82 |
| extension-development · `extensionToolAnswers` | die Handler dieser Operationen | erweiterungen/82 | erweiterungen/82 |
| design-studio · `ports.studioTool` | `design-studio.reportResult` (das Werkzeug `report_result`) | erweiterungen/83 | erweiterungen/83 |
| design-studio · `cli` | entfällt: Das Tor kennt den Aufrufer am Token | erweiterungen/83; agenten-zugriff/41 | erweiterungen/83 |
| inbox · `ports.inboxHttpServer` | die Werkzeuge der Inbox als Operationen `inbox.*` (agent-inbox/62 bis 64 ordnen sie ein) | agent-inbox/63; erweiterungen/84 | erweiterungen/84 |
| inbox · `mcpEndpoint` | entfällt mit dem eigenen Server | agenten-zugriff/41 | erweiterungen/84 |
| inbox · `settings` | entfällt: Den Schalter `mcpServerInbox` liest der Server `minimap` im Kern | app-rahmen/133; agenten-zugriff/41 | erweiterungen/84 |

`extension-development.*` und `design-studio.reportResult` sind Vorschläge dieser Fassung nach E146 (V9); kein Gruppenticket nennt sie. Drei Stufen aus V9 hat der Nutzer entschieden (E232): `agentAccess.runs` und `app.inventory` ab `see`, `sessions.runTurn` mit `control`; die Kennungen bleiben Vorschlag. Dasselbe gilt für jede Kennung, die in den Tabellen neben einer Lücke oder dem Wort „Vorschlag“ steht. Die zweite Fassung schrieb `extensionDevelopment.*`, `studio.reportResult` und `studio.sessionOf`. Das übersetzt auf #351 nicht: Eine Operation, die eine Kern-Erweiterung beiträgt, muss mit der Kennung der Erweiterung beginnen (`PluginOperation` mit `` id: `${Id}.${string}` ``, `src/shared/plugins/define.ts:255` auf #351). `interactions.decision` passt schon.

**Erweiterung aus (N19).** Eine Operation, die eine Kern-Erweiterung selbst beiträgt, antwortet mit `extension-off`, wenn die Erweiterung global oder für die Umgebung aus ist (`src/main/agent-api/contributed-operations.ts:1-7`, `gate.ts:127,210,264` auf #351). Für eine Operation nach E192 (Präfix einer Kern-Erweiterung, Handler beim Fachcode im Kern, etwa `pullRequests.*` oder `git.fileReview`) sagt heute niemand `extension-off`: Der Kern antwortet auch, wenn die Erweiterung aus ist. **Entschieden mit E228 (war Vorschlag V8):** Das Tor antwortet für eine solche Operation mit `extension-off`, wenn ihre Kern-Erweiterung global oder für die Umgebung aus ist; der Kern nutzt den Fachcode intern weiter (der Autopilot liest `prProfile` über seinen Port, E165). So bleibt Fachliches einer abgeschalteten Erweiterung über den Katalog nicht erreichbar, auch nicht für ein Gerät (`pullRequests.list`, E200). Welcher Erweiterung eine solche Operation gehört, steht am Katalogeintrag. Das Kriterium trägt erweiterungen/83 (Kriterium 7), mit einem Regeltest: Eine Operation des Kerns mit dem Präfix einer Kern-Erweiterung und ohne Zuordnung scheitert. Die Operationen selbst bauen erweiterungen/58 (`git.fileReview`, `git.saveFileReview`) und erweiterungen/81 (`pullRequests.*`); die dritte Prüfung fand dafür kein Kriterium (Befund 12). Die Form der Zuordnung legt erweiterungen/83 fest. Nicht entschieden ist, ob bei abgeschalteter Erweiterung `git` auch die übrigen Operationen `git.*` des Bereichs Git so antworten; erweiterungen/83 trägt je Eintrag ein, wem er gehört, und nennt offene Fälle.

### Die zweite Probe (E218)

Der Pilot `canvas` (erweiterungen/57) prüft Dienste und Anfragekontext. Er prüft nicht den Weiterruf, nicht die Arbeit ohne Aufrufer und nicht die Wurzeln `worktree` und `chosen`: `canvas` nennt keine `calls`, hat keinen Takt und nutzt nur die Wurzel der Umgebung. Nach E218 läuft deshalb `system-monitor` als zweite Probe, bevor die übrigen Tickets von Schritt 10 starten. Das Ticket ist erweiterungen/95 (neu).

| Was die Probe zeigt | Woran |
| --- | --- |
| Weiterruf durchs Tor im Auftrag einer Anfrage | Der Handler von „Zeigen“ (eine Anfrage des Fensters, `src/main/system-monitor/monitor.ts:130-138`) ruft über `context.call` die Operation `sessions.showTerminal` mit dem Aufrufer `owner`. Heute holt er das Fenster selbst nach vorn (`registry.focusPage`, Zeile 134) und meldet `terminal.show` oder `shell.show` an die Seite des Terminals (Zeilen 135-136). Mit einem `PageRef` geht das Melden nicht: `publish` braucht die Verbindung der Seite (`src/main/page/publish.ts:7-14`). Das Zeigen zieht deshalb in den Kern: `sessions.showTerminal`, nur der Mensch und darum nicht an der CLI (A4; E231, war Vorschlag V14; ändert E137 und A2). sessions/95, Kriterium 3; erweiterungen/95, Kriterium 1. |
| Takt ohne Aufrufer | „Das Messen gehört zu keiner Anfrage“ (`monitor.ts:140`): Der Takt (`monitor.ts:92-117`, `src/main/system-monitor/measure.ts:58-59` mit `terminals.processTrees()`) ruft die Operation `sessions.processes` über `WorkContext.call` als `plugin` mit `environment: null`. Der Monitor misst die Terminals aller Fenster, die Operation ist profilweit (E80, E217). Sie erreicht nur der Besitzer und `system-monitor`; der Kern kürzt jede Befehlszeile auf 1 000 Zeichen (E225, war Vorschlag V13). sessions/95, Kriterium 2; erweiterungen/95, Kriterium 2. |
| Ein Aufruf außerhalb von `calls` | Ein Test ruft aus dem Haupt-Teil eine Operation, die `calls` nicht nennt, und bekommt den Grund aus Regel 2. |
| Dienst `windows` ohne Anfrage | `windows.shown(page)` und `windows.environmentOf(page)` für eine fremde Seite; den `PageRef` je Terminal liefert `sessions.processes`. |
| Bereich und Protokoll ohne Anfrage | Der Takt endet mit `WorkContext.scope`, wenn die Erweiterung abgeschaltet wird; Fehler gehen über den Dienst `log`. |
| Probe „Entfernen“ | läuft für `system-monitor`. |

Was sie nicht zeigt:

- `system-monitor` wird nur von `owner` und als `plugin` gerufen. Die Prüfung der Stufe eines Agenten und die Regel „keine Zugriffsanfrage“ (Regel 3) zeigt sie nicht; das bleiben Tests am Tor in agenten-zugriff/48.
- Den Takt mit Umgebung (E217): Die Probe ruft als `plugin` nur mit `environment: null`. Dass ein Aufruf ohne Anfrage mit der Umgebung des Aufrufs ankommt und für eine Umgebung, die nicht offen ist oder für die die Erweiterung aus ist, mit einem geschlossenen Grund endet, prüft agenten-zugriff/48 (Kriterium 1).
- Den Strom über `call` (Vorschlag V15): Die Probe ruft keine Operation der Art Strom. Den Test trägt erweiterungen/57 (Kriterium 3); der erste Nutzer ist Git (erweiterungen/58).
- Die Wurzeln `worktree` und `chosen`; sie prüfen erweiterungen/67 und erweiterungen/66.

Reihenfolge: erweiterungen/63 und 57, dann sessions/95 (`sessions.processes`, `sessions.showTerminal`), dann erweiterungen/95, dann der Rest. erweiterungen/95 hängt an erweiterungen/57, agenten-zugriff/48, agenten-zugriff/54 und sessions/95; jedes andere Ticket des Schritts 10 hängt an erweiterungen/95. E218 sagt „bevor die übrigen Tickets von Schritt 10 starten“; vor der Probe laufen aus Schritt 10 deshalb nur der Entwurf (erweiterungen/56), die Berichtigung der Liste (erweiterungen/63), der Pilot (erweiterungen/57) und sessions/95, weil die Probe eine Operation braucht, die sie rufen kann. sessions/95 schreibt in kein Terminal und ruht auf keinem offenen Vorschlag mehr: Wer `sessions.processes` erreicht, ist entschieden (E225), „Zeigen“ auch (E231); `sessions.typePrompt` (sessions/93) läuft nach der Probe. Die Ticketdaten rechnen die Ausnahmen aus den Blockern aus; 36 Tickets hängen danach neu an der Probe. Die Probe entfernt vier der sechs Einträge von `system-monitor` (`terminals`, `registry`, `scopes`, `log`); die zwei Ports fallen mit erweiterungen/93, `openMonitor` mit erweiterungen/73.

### Lücken

Für diese Methoden gibt es weder einen Eintrag des Fenstervertrags noch ein Kriterium in einem Gruppenticket.

| Nr. | Was fehlt | Wer braucht es | Beleg am Code | Vorschlag | Ticket |
| --- | --- | --- | --- | --- | --- |
| L1 | Eine Arbeitskopie für die Dauer einer schreibenden Aktion belegen | git, pull-requests | `claimWriter(path, path, { kind: 'git', confirmGitWrite })` in `git/routes/git-writer.ts:60` | `sessions.claimFolder`, schreibend: belegt bis zum Ende der Anfrage; bei einer schreibenden Session Grund mit den Haltern, zweiter Aufruf mit `confirmed: true` (E215, Abschnitt 3). sessions/71 reserviert je Session, nicht je Ordner. | neu: sessions/92 |
| L2 | Eine Session für Hintergrundarbeit leihen und ein Terminal übernehmen | inbox, studio-assistants | `withBackgroundLease` (`inbox/parts.ts:93`), `stopSession` mit `closeTerminal` und `forgetLocation` (`inbox/take-over.ts:22-30`), `isAttached` (`parts.ts:174`) | `sessions.lease` (leihen bis zum Signal des Aufrufs, spätestens bis die Erweiterung endet; Abschnitt 3) und `sessions.takeOver` (Terminal trennen, Prozess beenden, Liste auffrischen), beide schreibend. `pushNow`, `forgetLocation` und `schedulePush` fallen in den Handler. | neu: sessions/92 |
| L3 | Prozessbäume und Ort der Terminals lesen, ein Terminal zeigen; einen Auftrag in die Eingabe einer Terminal-Session tippen | system-monitor; design-studio | `processTrees()`, `terminalToShow(id)`; `terminalForInput(id)`, `beginPrompt`, `endPrompt` (`studio-handoffs.ts:116-119`) | `sessions.processes` (lesend, kein Strom, profilweit, je Terminal Kennung, Art, Beschriftung, Prozesse und `PageRef`; sie erreicht nur der Besitzer und `system-monitor`, der Kern kürzt jede Befehlszeile auf 1 000 Zeichen, E225) und `sessions.showTerminal` (holt das Fenster eines Terminals nach vorn und zeigt sein Feld, nur der Mensch, nicht an der CLI; E231); `sessions.typePrompt` mit dem Merkmal „nur der Mensch“ (E194, E211), der Tippsperre und dem Halten im Kern ohne Aufrufer (E216, E226), dazu `sessions.withdrawPrompt` zum Zurücknehmen (Vorschlag V16). design-studio/39 baut in Schritt 9 mit `terminals.beginPrompt`, erweiterungen/78 ersetzt den Weg. | neu: sessions/95 (`sessions.processes`, `sessions.showTerminal`), sessions/93 (`sessions.typePrompt`, `sessions.withdrawPrompt`) |
| L4 | Entscheidungen und Rückfragen der Autopilot-Läufe lesen und fortschreiben | inbox | `list`, `register`, `find`, `update` in `inbox/autopilot.ts`, `inbox/autopilot-asks.ts`; der Kern liest dieselben Bestände in `src/main/autopilot/deciding-sessions.ts` | `autopilots.decisions.list`, `autopilots.decisions.record`, `autopilots.questions.list`, `autopilots.questions.record` im Katalog des Kerns (E165) | neu: always-on-agents/35 |
| L5 | Aufbewahrung der Protokolle anmelden, gespeicherte Diffs aufräumen | harness-details | `logBusy`, `retainRunLogs`, `saveLinks` | `sessions.retainLogs` (meldet die Regel an) und `sessions.pruneLinks` (räumt gespeicherte Diffs auf), beide schreibend, neben `harnessDetails.storage` (sessions/88) | erweiterungen/76 (Kriterium vorhanden) |
| L6 | Laufzeiten und Wächter einer Umgebung lesen | design-studio | `studioInventory(root)`; im Fenstervertrag nur die eigene Route `studio.inventory` (design-studio/33) | `app.inventory`, lesend, ab Stufe `see` (E232) | erweiterungen/85 (Kriterium neu) |
| L7 | Prüfnotiz und Inbox-Chat verknüpfen | inbox | `reviewProfile.links`, `saveLink`, `documents.journals` | `workflow.reviewLinks` (lesend) und `workflow.linkReview` (schreibend) neben `workflow.reviewNotes` | erweiterungen/81 (Kriterium vorhanden) |
| L8 | Ob „Vorbereiten“ Befehle aus dem Repo ausführen darf | git | `setupPolicy` in `src/main/ipc/routes/setup-policy.ts:7-16`: Richtlinie für Stamm und Ordner, dazu der Anbieter | Die Prüfung wandert hinter `git.prepareWorktree`; Git liest sie nicht mehr selbst. | erweiterungen/80 (Kriterium vorhanden, berichtigt) |
| L9 | Einzelne lesende Felder: Kennung eines Worktrees, Art eines Pfads, `trackedInbox`, fester HEAD, `tip`, `projectId`, `providers.agent(id)`, Anmeldestand, `hold` und `stopIn` am Konto | worktrees, inbox, pull-requests, git | Spalte „Genutzte Methoden“ in Abschnitt 1 | Die zweite Fassung nannte sie „Felder der genannten lesenden Operationen“. Am Vertrag geprüft trägt keine der genannten Operationen alle; die Tabelle „L9 je Feld“ unten nennt je Feld den Stand und den Vorschlag. | erweiterungen/58, 80, 81 (je Feld im Kriterium) |
| L10 | Zwei Operationen zwischen Erweiterungen ohne Kennung: die Entscheidung einer Interaktionsseite, die Session eines Prototyps | inbox, interactions | `contributions` (`workflowDecisions`), `studioProfile` | `interactions.decision` und `design-studio.sessionOf`, beide lesend | erweiterungen/84, erweiterungen/83 (Kriterium vorhanden) |
| L11 | Läufe mit gültigem Token lesen; ob der Build den Server `minimap` für eigene Sessions startet (auf #351) | interactions | `agentRuns` und `sessionServerFiles` in `interactions/index.ts:67-69,118,135` auf #351 | `agentAccess.runs` (lesend, ab Stufe `see` nach E232, je Lauf Session, Anbieter, Arbeitsordner, Lauf-Kennung, letzter Aufruf; kein Tokenwert) und ein Feld `sessionServer` in `core.status` (V9) | erweiterungen/85 (Kriterien neu) |
| L12 | Einen Lauf mit einem Turn über den Katalog starten | git, studio-assistants, inbox | `claudeCalls.start('claude.commit-suggestion', …)`, `provider.turns.startTurn`, `agentProvider.turns.startTurn` | `sessions.runTurn` (schreibend, Stufe `control` nach E232; Anbieter oder Konto, Prompt, Ordner; antwortet mit Ergebniswort und Text; der Lauf steht im Session-Register, agent-harness/13) (V9) | erweiterungen/77 (Kriterium neu); es rufen erweiterungen/79 und 80 |

**L9 je Feld.** Die Einträge `git.watchWorktrees`, `git.watchCheckout` und `git.watchBranch` des Fenstervertrags sind Meldungen ohne Antwort; die Daten kommen als Ereignisse `git.worktrees`, `git.checkout` und `git.branch` (`src/shared/contract/git.ts:238,245,258`). „Ticket“ nennt, wer das Feld ergänzt oder die Lücke benennt; ein Feld ohne Antwort hält den Eintrag an (Kriterium im Ticket).

| Feld | Wer liest es | Trägt es eine Operation heute? | Vorschlag | Ticket |
| --- | --- | --- | --- | --- |
| Kennung eines Worktrees | worktrees (`git.checkout.idOfWorktree`) | nein: `git.worktrees` hat `path`, `branch`, `base`, `owner`, `state`, `since`, `head` und weitere, keine Kennung (`git.ts:42-67`) | Feld `id` je Worktree im Strom | erweiterungen/58 |
| Ordner der Umgebung noch da | worktrees (`gitFiles.kind(environmentPath)`, `src/main/ipc/plugins/worktrees/events.ts:84`) | nein | Der Strom der Worktrees endet mit einem geschlossenen Grund, wenn der Ordner fehlt | erweiterungen/58 |
| Hauptordner des Repositories zu einem Ordner | inbox (`gitFiles.kind`, `readText` auf `.git`, `src/main/agent-inbox/inbox-root.ts:30-70`) | nein; `explorer.linkTarget` (`src/shared/contract/explorer.ts:50-54`) kennt nur Einträge der Umgebung | Feld `mainRoot` in `git.checkout` | erweiterungen/58 |
| Ob das Programm der Inbox da ist | inbox (`gitFiles.kind(server.command)`, `src/main/ipc/routes/inbox-access.ts:69`) | nein, und es ist kein Wissen über Git | keine Operation: der eigene Port `inboxHost` sagt es | erweiterungen/58 |
| Verfolgte Dateien der Inbox (`trackedInbox`) | inbox | nein (`git ls-files --cached` in `src/main/adapters/git-cli/git-cli.ts:225`) | lesende Operation `git.tracked` mit einem Pfadpräfix | erweiterungen/58 |
| Fester HEAD (`checkout.settled`) | inbox | nein: `git.checkout` hat `changes`, `conflicts`, `ahead`, `behind`, `operation` (`git.ts:25-33`) | Feld `head` in `git.checkout` | erweiterungen/58 |
| Liste der Worktrees (`inbox.listWorktrees`) | inbox | zum Teil: ohne Hauptordner, `bare` und `prunable` | die drei Angaben im Strom | erweiterungen/58 |
| `currentBranch` | pull-requests | ja, für die Umgebung des Aufrufers (`git.branch`, `git.ts:238`) | für eine andere Arbeitskopie ein Argument `folder` | erweiterungen/58 |
| `tip` | pull-requests | nein (lokal nur über `gitBar.compare`, `src/shared/contract/git-bar.ts:154-160`) | Feld `tip` in `git.branch` | erweiterungen/58 |
| `projectId` | pull-requests (`workContexts.projectId(environment)`) | ja, aber nur über die Kennung eines Arbeitsstands (`workContexts.read`, `src/shared/contract/work-contexts.ts:123`) | Feld `projectId` in `workContexts.assignments` | erweiterungen/81 |
| `providers.agent(id)` | inbox | zum Teil: `providers.targets` liefert `instanceId` und `kind` (`src/shared/contract/providers.ts:15-19`), keine Fähigkeiten | fällt: Den Zug startet `sessions.runTurn` mit der `instanceId` (L12) | erweiterungen/80 |
| Anmeldestand (`authStatus`) | inbox | ja, mit anderen Wörtern (`app.providersStatus`, `src/shared/contract/app.ts:117,128`) | die Inbox bildet die Wörter ab | erweiterungen/80 |
| Standardkonto (`of`) | git, inbox | ja, unaufgelöst (`providers.preferences`; `defaultAccountOf` in `src/shared/provider-settings.ts:28-59`) | Auflösen mit der Funktion aus `src/shared` | erweiterungen/80 |
| `stopIn` | git | ableitbar (`accountStopOf`, `src/shared/accounts/instance.ts:55`), nicht für einen abweichenden Arbeitsordner | Argument `folder` | erweiterungen/80 |
| `hold` | inbox | nein: Limit und Gründe des Kontos fehlen (`src/main/providers/unattended-account.ts:25-33`) | Feld `hold` je Konto in `providers.preferences` | erweiterungen/80 |

Alle Feldnamen der Spalte „Vorschlag“ sind Vorschläge (V9). Selbst nachgeschlagen habe ich die Zeilen in `git.ts`, `explorer.ts`, `providers.ts`, `git-cli.ts` und `worktrees/events.ts`; die übrigen stammen aus dem Bericht eines lesenden Unteragenten.

Die erste Prüfung nannte zwei Lücken beim Namen. Das Leihen ist L2. `prompts.texts` ist keine Lücke mehr: Der zweite Schnitt baut sie in app-rahmen/128, und `viewTexts` (`src/shared/prompts/text-of.ts:42-49`) liefert dasselbe wie `prompts.filled` heute: Beide nehmen die Abweichung des Nutzers, sonst die Vorgabe (`promptTextViews` und `effectivePromptText` in `src/shared/prompts/prompt-file.ts:81-116`), und setzen die Bausteine mit `withBlocks` ein.

### Blocker, die fehlten

| Ticket | Fehlte | Warum |
| --- | --- | --- |
| erweiterungen/58 | sessions/92 (neu), sessions/81, sessions/88 | `claimWriter` und die Ordner der Sessions in `pull-requests` |
| erweiterungen/57 | agenten-zugriff/54 | Der Anfragekontext nimmt Aufrufer und Umgebung aus dem Auflöser |
| erweiterungen/71 | erweiterungen/67, agenten-zugriff/48, workflow-board/71 | Worktree als Wurzel statt `folderAt`; Vorlagen über `workflow.templates` |
| erweiterungen/74 | agenten-zugriff/48 | das Feld `calls` |
| erweiterungen/76 | sessions/92 (neu) | `claimWriter` in `git` |
| erweiterungen/78 | sessions/92 und sessions/93 (neu), design-studio/39 | Leihen, Tippen |
| erweiterungen/79 | sessions/92 (neu) | Leihen im Bündel `assistants` |
| erweiterungen/80 | git/18 | die Prüfung für „Vorbereiten“ hinter `git.prepareWorktree` (L8) |
| erweiterungen/81 | always-on-agents/35 (neu), erweiterungen/40, git/14, git/19, agenten-zugriff/42 | Bücher des Autopiloten, `prProfile`, Ereignis `pull-requests.changed` |
| erweiterungen/82 | app-rahmen/122, app-rahmen/140 | Entwicklungsordner als Einstellung |
| erweiterungen/68, erweiterungen/72 | app-rahmen/122, app-rahmen/140; für 68 auch app-rahmen/139 | Rolle, Vertrauen, Hintergrund und die Wahl je Umgebung werden über `settings.set` geschrieben und liegen in der Schicht (E214) |
| erweiterungen/95 (neu) | sessions/95 (neu) | `sessions.processes` und `sessions.showTerminal` für die Probe |
| sessions/95 (neu) | sessions/69, sessions/77, agenten-zugriff/44, agenten-zugriff/48, agenten-zugriff/54 | Register der Terminals, „nur der Mensch“, Aufrufer `plugin` und Aufrufer ohne Umgebung |
| sessions/93 | erweiterungen/95 (neu) | läuft nach der Probe (E218) |
| erweiterungen/85 | agenten-zugriff/34 | das Feld `sessionServer` in `core.status` (L11) |
| erweiterungen/84 | app-rahmen/133 | Schalter `mcpServerInbox` |
| erweiterungen/85 | (app-rahmen/127 entfällt) | Das Inventar ist lesend. `environments.recent` ruft nach #351 keine Erweiterung mehr; stattdessen baut das Ticket die lesende Operation der Läufe und das Feld in `core.status` (L11). app-rahmen/127 sind Operationen nur für den Menschen, die keiner der Einträge ruft. |
| erweiterungen/58, 76 bis 85 und alle übrigen des Schritts 10 | erweiterungen/95 (neu), darüber erweiterungen/57 | `context.call` steht im Kontext, den 57 baut (N11); die zweite Probe läuft vor ihnen (E218) |
| erweiterungen/79, erweiterungen/80 | erweiterungen/77 | `sessions.runTurn` (L12) |

Befund 11 nannte `app-rahmen/122` gegen `127`: `app-rahmen/122` (die Operationen der Einstellungen) braucht nur erweiterungen/82, `app-rahmen/127` keines der Tickets des Schritts 10.

## 10 · Zwei Zeilen nach E161

Die zweite Fassung gab dem Auftrag des Studios ein Feld `queuedBy` und ließ `opener.recentEnvironments()` mit dem Aufrufer des Starts laufen. Beides ist überholt: Einen gespeicherten Aufrufer gibt es nicht (E216), und `opener` gibt es nach #351 nicht mehr (E209).

**Das Studio stellt über `sessions.typePrompt` zu; der Kern hält den Auftrag ohne Aufrufer (E194, E211, E216, E226).**

- **Heute:** Die Warteschlange des Studios (`src/main/studio/handoff-queue.ts:162-180`, `typeReference`) prüft, ob die Session frei ist und die Eingabe leer, und tippt den Verweis mit `terminal.write(prompt)` (`:175`) und `terminal.write('\r')` (`:178`), „wie der Nutzer: kein zweiter Prozess, keine Hook“ (`:1-4`). Es gibt höchstens einen wartenden Auftrag je Session, und was wartet, hält nur dieser Lauf der App: Ein „Wartet“ im Journal aus einem früheren Lauf gilt als „Zurückgehalten“ und geht nie von selbst (`:5-9`, `:117`). `send` antwortet sofort, bei einer belegten Session mit `waiting` (`:347-354`); ein Takt stellt später zu (`:256-258`), auch wenn das sendende Fenster zu ist. „Zurückhalten“ nimmt einen wartenden Auftrag zurück (`:405-406`). Aufträge entstehen nur aus dem Fenster: `send` und `apply` in `design-studio/studio-handoffs.ts:150-158` sind die einzigen Aufrufer von `queue.send`.
- **Wer tippt (E211):** `sessions.typePrompt` erreicht, wer nach E86 Besitzer ist: das Fenster samt der Fenster-Teile vertrauter Erweiterungen. Nie erreichen sie `minimap-agent` und `external` (E92, ADR `0034`), der Haupt-Teil eines Nutzer-Plugins (Art `plugin`), die Arbeit ohne Anfrage einer Kern-Erweiterung (auch `plugin`) und ein Gerät; das Gerät hat `remote.input`.
- **Ablauf (E226):** Das Fenster ruft `studioHandoffs.send`, `apply` oder `deliver` (nur aus dem Fenster, E127). Der Handler des Studios schreibt den Auftrag als „Wartet“ ins Journal und ruft `context.call('sessions.typePrompt', { session, text })` mit dem Aufrufer seiner Anfrage, also `owner`. Ist das Terminal frei, tippt der Kern sofort mit der Tippsperre, und die Antwort ist „gesendet“. Ist die Session belegt, antwortet die Operation sofort mit „Wartet“, und der Handler antwortet dem Fenster damit sofort, wie heute; keine Anfrage bleibt offen, solange der Kern hält. Ein Feld `wait` und einen gehaltenen Aufruf gibt es nicht.
- **Was der Kern hält (E216, E226):** Text und Session, keinen Aufrufer. Das Recht ist bei der Annahme geprüft; das spätere Tippen ist kein Aufruf am Tor. Der Kern hält, solange er läuft, auch wenn das Fenster schließt, das gesendet hat: höchstens einen Auftrag je Session (ein zweiter bekommt einen geschlossenen Grund), geprüft wird unmittelbar vor dem Tippen wie heute. Eine längste Wartezeit gibt es nicht und braucht es nicht, weil kein Aufruf wartet. Was „belegt“ heißt, sagt E226 nicht; der Entwurf nimmt das Verhalten von heute (Vorschlag V22): Der Auftrag wartet, solange die Session nicht frei ist, ein anderer tippt oder die Eingabe nicht leer ist (`handoff-queue.ts:169-175,194`). Von selbst meldet der Kern „Zurückgehalten“ in einem Fall: Der Text wurde getippt, aber Enter ging nicht hinaus; dann tippt er kein zweites Mal (`:178,205`). Endet die Session, während er hält, wartet der Auftrag heute weiter (`src/shared/studio/handoff.ts:304-309`); der Kern hält ihn dann weiter (sessions/93, Kriterium 4). Ein erneuter Aufruf mit demselben Text versucht sofort zuzustellen, wie „Fortsetzen und senden“ heute (`handoff-queue.ts:392-399`; sessions/93, Kriterium 5).
- **Wie „Gesendet“ ins Journal kommt (E226):** Der Kern meldet „Gesendet“ und „Zurückgehalten“ als Ereignis des Katalogs zur Umgebung der Session, mit Session und Ergebnis und ohne den Text. Der Haupt-Teil des Studios abonniert den Strom der Ereignisse (agenten-zugriff/42) über `WorkContext.call` (V15) als `plugin` je offener Umgebung (E217) und schreibt sein Journal; die Daten von `design-studio` nennen den Strom unter `calls`. Das Schreiben des eigenen Journals ist kein Aufruf am Tor und braucht kein Recht des Besitzers. Das gilt auch, wenn das sendende Fenster zu ist. Kennung und Form des Ereignisses legt sessions/93 nach E146 fest. Nicht geprüft: Der Strom liefert nach agenten-zugriff/42 (Kriterium 1) nur die Arten, die der Ereigniskatalog für Aufrufer von außen freigibt. Dass der Strom einen Abonnenten der Art `plugin` trägt, baut sessions/93 (Kriterium 6), nicht agenten-zugriff/42: Die Art `plugin` gibt es erst mit agenten-zugriff/48. Schließt das letzte Fenster einer Umgebung, endet das Abo des Studios; bei der nächsten Anfrage eines Fensters dieser Umgebung holt sein Beobachter Verpasstes mit der Folgenummer nach (erweiterungen/78, Kriterium 2).
- **Zurücknehmen (Vorschlag V16):** Hält der Nutzer einen wartenden Auftrag zurück oder verwirft er ihn, ruft der Handler von `studioHandoffs.hold` oder `discard` die Operation `sessions.withdrawPrompt({ session })` mit dem Aufrufer seiner Anfrage. Sie verlangt `control` und trägt das Merkmal „nur der Mensch“ nicht: Sie schreibt in kein Terminal, und `studioHandoffs.hold` und `discard` bleiben so für einen Agenten mit `control` erreichbar (E127; berichtigt nach der schmalen Nachprüfung). Danach tippt der Kern den Auftrag nicht mehr; hält er keinen, antwortet sie mit einem geschlossenen Grund (heute `gone`, `handoff-queue.ts:405`). Die Daten von `design-studio` nennen beide Operationen und den Strom der Ereignisse unter `calls`. Kleiner geht es nicht: Ein Signal, das die Anfrage überdauert, gibt es nach Regel 5 nicht.
- **Kein Takt des Studios:** `typeReference`, `terminalOf`, `beginTyping` und `listedAfresh` wandern in den Handler von `sessions.typePrompt`. Das Studio hat danach keine Arbeit ohne Anfrage, die tippt, und braucht keinen Weg, als `owner` zu rufen; agenten-zugriff/43 bleibt ohne Ausnahme. Seine einzige Arbeit ohne Anfrage ist der Beobachter, der das Ereignis ins Journal schreibt.
- **Nach einem Neustart:** Gespeichert ist nur das Journal. Ein „Wartet“ aus einem früheren Lauf gilt als „Zurückgehalten“, bis der Mensch im Fenster zustellt (`studioHandoffs.deliver`), wie heute (E216). `HandoffRecord` bekommt kein Feld für den Aufrufer.
- **„Auftrag anlegen“ mit `control` (E127):** Ein Agent kann einen Auftrag anlegen, aber nicht zustellen. Der Auftrag steht im Journal, bis der Mensch ihn im Fenster zustellt.
- **Vorschlag V12 ist ersetzt (E226):** Die dritte Fassung ließ den gehaltenen Auftrag mit dem Fenster enden, das ihn gesendet hat. Der Nutzer hat anders entschieden: Es bleibt, wie es heute ist. Der Lauf der App hält, nicht das Fenster (`handoff-queue.ts:5-9`), und „Verhalten im Fenster unverändert“ (erweiterungen/78, Kriterium 6) gilt ohne Ausnahme.
- **Baut:** sessions/93 (beide Operationen, Halten, Tippsperre, Ereignis; Kriterien 1 und 3 bis 8), erweiterungen/78 (das Studio ruft sie, liest das Ereignis, das Glied fällt; Kriterien 1 und 2), agenten-zugriff/48 (kein Aufrufer am gehaltenen Auftrag; Kriterium 5). design-studio/39 (Schritt 9) baut vorher mit dem heutigen Weg `terminals.beginPrompt` und bleibt, wie es ist.

**Die Umgebung eines Laufs nach #351.**

- **Dieser Branch:** `placesOf` (`interactions/parts.ts:121-127`) nimmt die offenen Umgebungen und die zuletzt geöffneten (`opener.recentEnvironments()`) als Kandidaten für die Umgebung eines Laufs.
- **Auf #351:** `placesOf` liegt im Kern (`src/main/agent-api/environment-of.ts:77-84` auf #351, Quellen in `PlaceSources`, `:67-71`). `src/main/interaction-mcp/launch.ts` und `session-tool.ts`, die die zweite Fassung als Belege nannte, gibt es dort nicht. Die Erweiterung hat weder `opener` noch `worktrees`; die Umgebung eines Laufs steht an seinem Token (`Caller.environment`).
- **Folge:** Keine Kern-Erweiterung ruft `environments.recent`; erweiterungen/85 baut dafür nichts. An die Stelle der zwei entfallenen Einträge treten die drei neuen aus Abschnitt 1, „Stand nach #351“.

## Fragen an den Nutzer, entschieden am 25. Dezember 2026

| Nr. | Frage | Entscheidung |
| --- | --- | --- |
| 1 | Bekommen Nutzer-Plugins über `services` etwas über die API v1 hinaus? | E189: genau `settings.watch` für die eigenen Einstellungen und `platform.id`. |
| 2 | Ist `events.publish` ein zwölfter Dienst? | E190: nein. `publish` hängt am Feld `events` des Manifests, wie `intercept` an `intercepts`. |
| 3 | Wie breit ist die Sperre am Dienst `files`? | E191: die Breite von `src/shared/extension-api/guards.ts`, für jede Erweiterung, auch für den Kern. |
| 4 | Wo liegt der Handler einer Operation, deren Präfix eine Kern-Erweiterung ist, deren Fachcode aber im Kern liegt? | E192: beim Fachcode im Kern. |
| 5 | Wird der Entwicklungsordner eine Einstellung, die Rechte trägt? | E193, E213: ja. Nur die Ordnerwahl setzt sie, über `settings.set` ist sie nicht schreibbar; die Definition kommt von `extension-development`, der Lader des Kerns beobachtet sie. Die Fähigkeit `trust-exemption` entfällt. |
| 6 | Bekommt der Katalog eine Operation, die für `owner` in ein Terminal tippt? | E194, E211, E216, E226: ja, `sessions.typePrompt`, nur der Mensch, mit der Tippsperre; bei einer belegten Session antwortet sie sofort mit „Wartet“, und der Kern hält den Auftrag ohne Aufrufer, bis das Terminal frei ist. |

## Entscheidungen nach der zweiten Prüfung (E209 bis E218)

| Entscheidung | Kurz | Wo sie in dieser Fassung steht | Tickets |
| --- | --- | --- | --- |
| E209 | Die drei Einträge aus #351 werden Operationen; neu zählen gegen `main`; `machine` später | „Zahlen je Ziel“; Abschnitt 1, „Stand nach #351“; Abschnitt 9 (drei Zeilen, L11) | erweiterungen/63, 77, 85; Hinweis jedes Tickets mit Einträgen |
| E210 | Weiterruf: Bindung einmal am Eingang; je Weiterruf Stufe und `calls`; nie `own-runs`; nie eine Zugriffsanfrage | Abschnitt 3, „Weiterruf durchs Tor“ | agenten-zugriff/48 |
| E211 | `sessions.typePrompt` nur für den Besitzer nach E86 | Abschnitt 10 | sessions/93, erweiterungen/78 |
| E212 | Sperre für jeden `plugin` am Dienst und an den Dateioperationen; je Methode ein Weg | Abschnitt 3, „Zwei Breiten“, „Die Sperre für die neuen Methoden“, „Die API v1 im Dienstmodell“ | erweiterungen/57, 62, 74 |
| E213 | Entwicklungsordner nur über die Ordnerwahl; aus heißt keine Ausnahme | Abschnitt 3, `settings` | erweiterungen/82 |
| E214 | Rolle, Vertrauen und Schalter über die Einstellungsschicht | Abschnitt 1 (zwei Zeilen); Abschnitt 3, `profile` und `settings` | erweiterungen/68, 72 |
| E215 | Git-Schreiben antwortet mit den Haltern; `confirmed: true`; Belegung endet mit der Operation | Abschnitt 3, „Belegen und Leihen“ | sessions/92, erweiterungen/76 |
| E216 | Kein gespeicherter Aufrufer; der Kern hält in `sessions.typePrompt` | Abschnitt 10 | sessions/93, agenten-zugriff/48, erweiterungen/78 |
| E217 | Aufrufer ohne Umgebung; der Takt nennt die Umgebung je Aufruf | Abschnitt 3, „Aufrufer ohne Umgebung“, `WorkContext` | agenten-zugriff/48, 54 |
| E218 | `system-monitor` als zweite Probe | Abschnitt 9, „Die zweite Probe“ | erweiterungen/95 (neu), sessions/95 (neu); jedes übrige Ticket des Schritts 10 hängt an erweiterungen/95 |

## Offene Vorschläge

Was der Entwurf über die Entscheidungen hinaus festlegen musste. V8, V10, V12, V13 und V14 hat der Nutzer am 25. Dezember 2026 entschieden (Runde 21); sie stehen mit ihrer Nummer weiter in der Tabelle. V16 bis V22 sind in der vierten Fassung dazugekommen; V17 und V18 trugen in der dritten Fassung keine Nummer (Befund 11 der dritten Prüfung). Das Feld `wait` aus der dritten Fassung, auch ohne Nummer, entfällt mit E226. „Nutzer“ in der letzten Spalte heißt: Das ändert, was die App für den Nutzer tut, und braucht seine Antwort; „Entwurf“ heißt: eine Form, die das Bauticket ändern darf, solange das Kriterium hält.

| Nr. | Vorschlag | Geprüfte Tatsache | Stelle | Wer entscheidet |
| --- | --- | --- | --- | --- |
| V1 | Ein Aufruf außerhalb von `calls` antwortet mit `no-access` und einer Einzelheit, kein neuer Grund | `AGENT_API_REASONS` hat keinen eigenen Grund; `no-access` gibt das Tor schon dem, für den eine Operation nicht gedacht ist (`define-operation.ts:32-43`, `gate.ts:128,263` auf #351) | Abschnitt 3, Regel 2 | Entwurf |
| V2 | Der äußere Handler reicht Gründe des Tors unverändert weiter | Unbekannte Gründe macht das Tor zu `operation-failed` (`gate.ts:274` auf #351) | Abschnitt 3, Regel 4 | Entwurf |
| V3 | Operationen einer anderen Kern-Erweiterung ruft man als Text und liest die Antwort mit eigenem Schema | Die Probe „Entfernen“ löscht die Erweiterung und lässt die Typprüfungen laufen (`scripts/lib/plugin-removal-run.mjs:1-5`) | Abschnitt 3, Regel 6 | Entwurf |
| V4 | Ohne Umgebung antwortet eine Operation eines Ordners mit `outside-scope` | Das Tor hat keinen eigenen Grund dafür | Abschnitt 3, „Aufrufer ohne Umgebung“ | Entwurf |
| V5 | Belegung und Leihe leben bis zum Signal des Aufrufs; Grund `sessions-active` mit `holders` und `state` | Heute Rückruf und Objekt mit `dispose` (`git-writer.ts:31-44,60-84`) | Abschnitt 3, „Belegen und Leihen“ | Entwurf |
| V6 | `settings.setChosen(context, key, root)` für den Entwicklungsordner; die drei Dialoge von `system`, die eine Wurzel ausstellen, nehmen den Kontext der Anfrage, damit „dieselbe Anfrage“ und die Art `owner` prüfbar sind (Befund 14 der dritten Prüfung) | „kein Pfad kommt über den Vertrag“ (`extension-development/development.ts:15-16`); die drei Erweiterungen rufen die Dialoge heute im Handler einer Anfrage des Fensters | Abschnitt 3, `settings` und `system`; erweiterungen/82, Kriterium 2 | Entwurf |
| V7 | Die Erteilungen der Inbox bleiben ein Dokument von `profile`, ohne eigenes Merkmal am Dienst | Die drei Regeln aus E136 hält app-rahmen/143 an den Operationen der Inbox; `saveAccess` schreibt heute Vertrauen und Erteilungen in einem Zug (`src/main/agent-inbox/access.ts:50`) | Abschnitt 3, `profile` | Entwurf |
| V8 | Eine Operation nach E192 antwortet mit `extension-off`, wenn die Erweiterung ihres Präfixes aus ist | Heute baut der Kern `createPullRequests` an drei Stellen selbst (Abschnitt 8); abgeschaltet lebt es weiter | Abschnitt 9, „Erweiterung aus“; erweiterungen/83, Kriterium 7 | **entschieden: E228** |
| V9 | Kennungen: `sessions.runTurn`, `agentAccess.runs`, Feld `sessionServer` in `core.status`, `extension-development.*`, `design-studio.reportResult`, `design-studio.sessionOf`, die Feldnamen aus „L9 je Feld“. Die Stufen sind entschieden (E232): `agentAccess.runs` und `app.inventory` ab `see`, `sessions.runTurn` mit `control` | agent-harness/13 und 14 nennen keine Kennung; `PluginOperation` verlangt den Präfix (`plugins/define.ts:255` auf #351) | Abschnitt 9; erweiterungen/85, Kriterien 3 und 4; erweiterungen/77, Kriterium 7 | Entwurf (E146); Stufen entschieden: E232 |
| V10 | Vertrauen für eine Erweiterung aus den Nutzerdaten gilt profilweit je Kennung und Hash; ohne Fenster lädt sie nicht | Heute je Umgebung (`extension-trust.ts:38-47`), gefragt nur für Ordner einer Umgebung (`user-extensions.ts:185`) | Abschnitt 3, „Wie API v1 heute Rechte benennt“; erweiterungen/74, Kriterium 7 | **entschieden: E227** |
| V11 | Die Vertrauensfrage zeigt je Operation Bereich, Wirkung und Kennung | Eine Operation hat nur eine englische `description` (`define-operation.ts:94-140` auf #351) | ebenda | Entwurf |
| V12 | Ein gehaltener Auftrag endet mit dem Fenster, das ihn gesendet hat | Heute hält der Lauf der App (`handoff-queue.ts:5-9`) | Abschnitt 10 | **ersetzt: E226** (sofort „Wartet“; der Kern hält ohne Aufrufer, auch wenn das Fenster schließt; Ereignis; kein `wait`) |
| V13 | `sessions.processes` nennt dem Besitzer und einer Kern-Erweiterung ohne Umgebung die Terminals aller Fenster, einem Aufrufer mit Zugriffen je Ordner nur die seiner Ordner | So hält es app-rahmen/126 für `environments.recent`; heute sieht die Prozessbäume nur das Fenster (`src/main/system-monitor/measure.ts:58-59`). Ein Prozessbaum kann Befehlszeilen tragen; ein Agent mit `see` sähe damit mehr als heute | Abschnitt 9, L3; sessions/95, Kriterium 2 | **entschieden: E225**, enger als der Vorschlag: nur der Besitzer und `system-monitor`; der Kern kürzt jede Befehlszeile auf 1 000 Zeichen |
| V14 | „Zeigen“ des Systemmonitors wird die Operation `sessions.showTerminal` des Session-Kerns mit dem Merkmal „nur der Mensch“; der Dienst `windows` holt kein Fenster nach vorn | `publish` braucht die Verbindung der Seite (`src/main/page/publish.ts:7-14`), ein `PageRef` trägt nur die Kennung; der Kern zeigt eine Session in einem anderen Fenster schon selbst (`src/main/ipc/routes/terminal-focus.ts:86`); `monitor.show` ist als fensterprivat eingeordnet (`c-uebrige.md`) | Abschnitt 9, L3 und „Die zweite Probe“; sessions/95, Kriterium 3 | **entschieden: E231**, nur der Mensch, nicht an der CLI (A4); ändert E137 und A2 |
| V15 | `call` liefert für einen Strom Momentaufnahme und Änderungen als `AsyncIterable` | agenten-zugriff/38 beschreibt den Strom für Tür, CLI und Fenster, nicht für den Aufruf im Prozess | Abschnitt 3, „Weiterruf durchs Tor“; erweiterungen/57, Kriterium 3 | Entwurf |
| V16 | Einen gehaltenen Auftrag nimmt `sessions.withdrawPrompt({ session })` zurück, mit der Stufe `control` (nicht „nur der Mensch“, damit `studioHandoffs.hold` und `discard` nach E127 erreichbar bleiben); hält der Kern keinen, antwortet sie mit einem geschlossenen Grund | Heute nimmt „Zurückhalten“ einen wartenden Auftrag zurück und antwortet sonst mit `gone` (`handoff-queue.ts:403-406`); E226 nennt „Zurückgehalten“ als Ereignis, aber keinen Weg dorthin | Abschnitt 10; sessions/93, Kriterien 1 und 7; erweiterungen/78, Kriterium 2 | Entwurf |
| V17 | Der Weiterruf steigt über eine eigene Funktion `forward` neben `answer` ins Tor ein | `answer` beginnt bei `admitted` (`gate.ts:253` auf #351) | Abschnitt 3, Regel 1; agenten-zugriff/48 | Entwurf |
| V18 | Die Namen `WorkContext`, `request` und `GateReason` | `AGENT_API_REASONS` (`define-operation.ts:32-43` auf #351) | Abschnitt 3, Anfragekontext; agenten-zugriff/48, erweiterungen/57 | Entwurf |
| V19 | Drei Zeilen der Sperre, je die strengere Regel: (a) ein gewählter Ordner in einem gesperrten Ordner ist für jedes Schreiben gesperrt; (b) an einer Dateioperation des Katalogs zählt der Pfad immer relativ zur Umgebung, auch in einem Worktree; (c) die Sperre der Operation gilt auch für den Weiterruf einer Kern-Erweiterung, gleich welchen Aufrufer er trägt | Befund 8 der dritten Prüfung. (a) ändert für den Nutzer: Ein Export in einen Ordner unter `.claude` wird abgewiesen | Abschnitt 3, „Die Sperre für die neuen Methoden“, Zeilen (a) bis (c); erweiterungen/66, Kriterium 3; erweiterungen/74, Kriterium 4 | **entschieden: E237**, je Fall die strengere Regel |
| V20 | `profile`: `read` und `update` antworten bei unlesbarem oder neuerem Inhalt mit den Gründen des Ports (`corrupt`, `io`, `unsupported-version`) statt mit der Vorgabe; `storage` geht in `io` auf | `StoredFailure` (`src/main/ports/stored-content.ts:9`); das Register der Erteilungen antwortet heute mit `unavailable` (`src/main/agent-inbox/access.ts:42-46`) | Abschnitt 3, `profile`; erweiterungen/68, Kriterium 1 | Entwurf (die Namen; dass nicht still neu begonnen wird, ist Befund 4) |
| V21 | `events.on` und `events.since` der API v1 lesen aus dem Strom der Ereignisse des Katalogs, als `plugin`, ohne Eintrag in `calls` | `ExtensionEventsApi` (`src/shared/extension-api/api.ts:288-298`); erweiterungen/54 nennt den Umzug der Verbindung `extension-host`. Nicht geprüft: ob der Strom jede Art trägt, die `on` heute liefert; das Kriterium hält das Ticket sonst an | Abschnitt 3, „Die API v1 im Dienstmodell“; erweiterungen/62, Kriterium 8 | Entwurf |
| V22 | Was „belegt“ in E226 heißt und wann der Kern von selbst „Zurückgehalten“ meldet: wie heute. Der Auftrag wartet, solange die Session nicht frei ist, ein anderer tippt oder die Eingabe nicht leer ist; getippt, aber Enter ging nicht hinaus, heißt zurückgehalten | `handoff-queue.ts:169-178,194,205`; E226 nennt die Fälle nicht | Abschnitt 10; sessions/93, Kriterien 3 und 4 | Entwurf (Auslegung von E226 am heutigen Verhalten) |
| V23 | Ziele der zwei Glieder, die Pull Request #333 `pull-requests` gibt: `machine` geht in den Handlern im Kern auf, `settings` wird der Dienst `settings` | `pull-requests/index.ts:73,75,85`, `events.ts:71`; nur `createPullRequestClaims` liest den Rechner. E209 verlangt ein Ziel, nennt aber keines | Abschnitt 1, „Stand nach #333“; erweiterungen/81 | gilt (Art-Director, 25.12.; der Nutzer kann es bei der Abnahme ändern) |
| V24 | Ziele der elf Einträge, die Pull Request #336 bringt: sechs Host-Dienste und drei eigene Ports für `azure-devops`, für `pull-requests` `scopes` in den Anfragekontext und `capabilities` in die Handler im Kern | `src/main/ipc/plugins/azure-devops/index.ts`, `everyPlatform` in `pull-requests/index.ts` auf `main`. E209 verlangt ein Ziel, nennt aber keines | Abschnitt 1, „Stand nach #336“; azure-devops/19, erweiterungen/67, 81, 93 | Entwurf; der Nutzer kann ihn bei der Abnahme ändern |

## Befunde der zweiten Prüfung

[Bericht](m-zweite-pruefung-host-dienste.md). „Stelle“ nennt, wo der Befund in dieser Fassung oder in einem Kriterium steht.

| Nr. | Stufe | Stand | Stelle |
| --- | --- | --- | --- |
| N1 | P0 | erledigt | „Zahlen je Ziel“ mit beiden Ständen, Regel und Zählweise; Abschnitt 1, „Stand nach #351 (123)“ mit Kennung, Bereich und Ticket je neuem Eintrag; Abschnitt 8 (sieben Ports, `operationsOn`); Abschnitt 10 (kein `opener`). Tickets: erweiterungen/58, 63, 72, 77, 84 und 85 berichtigt; die Regel aus E209 ist Kriterium in erweiterungen/63 und steht im Hinweis jedes Tickets mit Einträgen |
| N2 | P0 | erledigt | E210; Abschnitt 3, „Abgleich mit dem Tor“ und „Weiterruf durchs Tor“, Regeln 1 bis 4; Kriterien in agenten-zugriff/48 |
| N3 | P1 | erledigt | E217; Abschnitt 3, `WorkContext` und „Aufrufer ohne Umgebung“; Kriterien in agenten-zugriff/48 und 54 |
| N4 | P1 | erledigt; V12 ersetzt durch E226 | E216, E226; Abschnitt 10: kein `queuedBy`, der Kern hält ohne Aufrufer; sessions/93, agenten-zugriff/48, erweiterungen/78 |
| N5 | P1 | erledigt | E211; Abschnitt 10, „Wer tippt“; sessions/93, Kriterium zu `sessions.typePrompt`; erweiterungen/78 |
| N6 | P1 | erledigt | E215; Abschnitt 3, „Belegen und Leihen“ (auch `sessions.lease`); sessions/92, erweiterungen/76 |
| N7 | P1 | erledigt | E212; Abschnitt 3, „Zwei Breiten“, „Die API v1 im Dienstmodell“ und „Regel für das Manifest“; erweiterungen/62 und 74 |
| N8 | P1 | erledigt | Abschnitt 3, „Die Sperre für die neuen Methoden“ (Ordner selbst, rekursives Löschen, Links, je Art von Wurzel); Funktion und Unit-Test je Zeile in erweiterungen/57, Tests am Dienst in erweiterungen/66 und 67, an den Dateioperationen in erweiterungen/74 |
| N9 | P1 | erledigt | E214; Abschnitt 1 (`inboxProfile`, `interactionProfile`); Abschnitt 3, `profile` und `settings`; Kriterien in erweiterungen/65 (der Dienst schreibt keinen Wert mit Rechten), 68 und 72 |
| N10 | P1 | erledigt | E213; Abschnitt 3, `settings`, „Der Entwicklungsordner“ mit dem Zustand „Erweiterung aus“; erweiterungen/82 |
| N11 | P1 | erledigt | Abschnitt 3: Signatur von `call` und `WorkContext.call`, Grund in Regel 2 (V1); Kriterien in agenten-zugriff/48 und erweiterungen/57; erweiterungen/58 und 76 bis 85 hängen über erweiterungen/95 an 57 |
| N12 | P1 | erledigt | Den Nachtrag zu ADR `0021` hat der Auftraggeber am 25. Dezember an E163 und E189 bis E191 angeglichen. E209 bis E218 widersprechen ihm nicht; drei Ergänzungen (E211, E212, E213) stehen im Bericht an den Auftraggeber |
| N13 | P1 | erledigt; V13 entschieden (E225), V14 entschieden (E231) | E218; Abschnitt 9, „Die zweite Probe“; erweiterungen/95 (neu) und sessions/95 (neu, die zwei Operationen, die die Probe ruft) |
| N14 | P1 | erledigt | Abschnitt 9: `sessions.runTurn` in drei Zeilen und L12 (erweiterungen/77 baut die Operation); Tabelle „L9 je Feld“; Kriterien in erweiterungen/58, 80, 81 |
| N15 | P2 | erledigt für Text und Hinweise | Kopf und Abschnitte führen keine entschiedene Frage mehr als offen. In den Tickets: Hinweise von erweiterungen/62, 74, 78, 82 und sessions/93 berichtigt, erweiterungen/56 nennt beide Zählstände, 62 nennt erweiterungen/75 und `publish` nicht mehr als Dienst, und der Absatz „Wartet auf die zweite Prüfung“ in 38 Tickets nennt jetzt die dritte. Das Feld Status der Tickets fasst diese Fassung nicht an; der Bericht an den Auftraggeber nennt die Stellen |
| N16 | P2 | erledigt | „Zahlen je Ziel“: 13 ohne Dienst, 18 nur Kern, 26 geteilt |
| N17 | P2 | erledigt; V10 entschieden (E227), V11 Vorschlag | V10 (Schlüssel des Vertrauens, ohne Fenster) und V11 (Wörter) in Abschnitt 3; Kriterien in erweiterungen/74 |
| N18 | P2 | erledigt | Abschnitt 3, Regel 6 (V3); Test in erweiterungen/84 |
| N19 | P2 | erledigt; V8 entschieden (E228) | Abschnitt 9: Kennungen `extension-development.*` und `design-studio.*`, Absatz „Erweiterung aus“; erweiterungen/82 und 83 (Kriterium 7) |
| N20 | P2 | erledigt | Die Prüfzeilen der Tickets des Schritts 10 nennen keinen Befehl mehr (Ticketdaten) |
| N21 | P2 | erledigt | E210; Abschnitt 3, Regel 3; Kriterium in agenten-zugriff/48 |

## Befunde der ersten Prüfung

| Nr. | Stufe | Stand | Wodurch |
| --- | --- | --- | --- |
| 1 | P0 | erledigt | E162 und E183 (Feld `calls`); Regel für das Manifest in Abschnitt 3; agenten-zugriff/48 baut es. Signatur und Grund des Aufrufs: Abschnitt 3, „Weiterruf durchs Tor“ (N11) |
| 2 | P0 | erledigt | E161, E210, E211, E216, E217: Abschnitt 3 (Weiterruf, Aufrufer ohne Umgebung) und Abschnitt 10 ohne gespeicherten Aufrufer und ohne `opener` (N1, N4, N5) |
| 3 | P1 | erledigt | E165; fünf Zeilen in Abschnitt 1 mit Ziel „Operation“. Unter `profile` bleiben vier Einträge, zwei davon ohne die Werte, die Rechte tragen (E214, N9) |
| 4 | P1 | erledigt | eigener Port `ports.gitHost` in Abschnitt 3 (`platform`); erweiterungen/66 baut ihn |
| 5 | P1 | erledigt | `RequestContext` mit `caller`, `page`, `request`, `current()` und `call`, dazu `WorkContext`; `windows.environmentOf(page)`; Tabelle der sieben Aufrufstellen; Abgleich mit dem Tor an den Zeilen von #351 (N2, N3) |
| 6 | P1 | erledigt | Typ `Root` mit Feldern, Lebensdauer und Neustart; keine vierte Wurzel (Vorlagen über `workflow.templates`); `folderAt` berichtigt; die Sperre je Art von Wurzel (N8) |
| 7 | P1 | erledigt | E163, E189, E212: Breite am Dienst und an den Dateioperationen, je Methode ein Weg; Tabelle „Zwei Breiten“ (N7) |
| 8 | P1 | erledigt | E164; Regel für das Manifest in Abschnitt 3; erweiterungen/74. Woran das Vertrauen hängt und was ohne Fenster gilt: E227 (war Vorschlag V10, N17) |
| 9 | P1 | erledigt | Der Auftraggeber hat den Nachtrag zu ADR `0021` am 25. Dezember an E163 und E189 bis E191 angeglichen (N12). Die Sätze des Plans, die sich mit E209 bis E218 ändern, stehen im Bericht an den Auftraggeber; den Plan fasst diese Fassung nicht an |
| 10 | P1 | erledigt | E190 und E212: Tabelle „Die API v1 im Dienstmodell“ mit einem Weg je Methode (Operation in erweiterungen/62 oder Dienst in erweiterungen/75) |
| 11 | P1 | erledigt | Abschnitt 9: Kennung und Ticket je Eintrag, auch für die drei aus #351; zwölf Lücken mit Ticket; `sessions.runTurn` (L12); „L9 je Feld“; fehlende Blocker; drei neue Tickets der zweiten Fassung und erweiterungen/95 (N1, N14) |
| 12 | P1 | erledigt | Signatur von `guests` und Verbleib von `InteractionStore` in Abschnitt 3; der Verbleib von `src/main/interaction-mcp` ist ein Kriterium in erweiterungen/90. Die Sätze im Abschnitt „Plugin-Modell“ des Plans stehen im Bericht |
| 13 | P1 | erledigt | E166; erweiterungen/59 hängt nicht mehr an 38 |
| 14 | P1 | erledigt | Tickets erweiterungen/62 bis 93 aus dem zweiten Schnitt; Kriterien nach E161 bis E166, E182, E183, E189 bis E194 und E209 bis E218 berichtigt; Zählung nach #351 (N1) |
| 15 | P2 | erledigt | Abschnitt 3, „Eigene Ports“: `context.ports`, Nachfolge-Regel, „entfernt“ statt „leer“. Den Weg bringt erweiterungen/57, damit die neuen Ports aus 66, 68 und 73 nie Einträge der Liste werden; erweiterungen/93 zieht die sieben alten um. |
| 16 | P2 | erledigt | E193 und E213: kein Signal an der Fähigkeit, der Lader beobachtet die Einstellung; Zustand „Erweiterung aus“ in Abschnitt 3, `settings` (N10) |
| 17 | P2 | erledigt | E165, E88 und E214: `extensionProfile` bleibt Port des Kerns; Rolle, Vertrauen und Hintergrund der Inbox und der Schalter der Interaktionen laufen über die Einstellungsschicht (N9) |
| 18 | P2 | erledigt als Vorschlag | V11: je Dienst ein Wort, je Operation Bereich, Wirkung und Kennung; erweiterungen/74 legt Texte und Regeltest an (N17) |
| 19 | P2 | erledigt | Ein Eigentümer: der Bereich Git (`src/main/git/worktree-holds.ts`, eine Instanz in `src/main/ipc/routes/all.ts:117`); beide Einträge fallen in erweiterungen/58 |
| 20 | P2 | erledigt | Abschnitt 4: erweiterungen/86 wartet auf Ticket 13 von Pull Request #357 (E147) und baut nur die zwei Plätze aus E139 |
| 21 | P2 | erledigt | E218: nach dem Piloten `canvas` läuft `system-monitor` als zweite Probe (erweiterungen/95, mit sessions/95 davor); Abschnitt 9, „Die zweite Probe“ (N13) |

## Was ich nicht vollständig gelesen habe

- **Aufrufstellen der Erweiterungen:** Die Spalte „Genutzte Methoden“ stammt für interactions, inbox, design-studio, studio-assistants, git, worktrees und pull-requests aus den Berichten lesender Unteragenten der ersten Fassung. Selbst gelesen und in dieser Fassung berichtigt sind die Stellen, die Abschnitt 3, 9 und 10 mit Zeile nennen.
- **Abschnitt 9:** Die Zuordnung Methode zu Kennung stammt aus dem Bericht eines Unteragenten. Geprüft habe ich, dass jede genannte Kennung im genannten Gruppenticket steht, nicht, dass die Antwort der Operation jedes Feld trägt, das die Erweiterung liest (das ist L9).
- **Nicht verfolgt:** die Interna der Adapter; welche Methoden von `internals.cli` und `internals.files` unter `src/main/git/*` genutzt werden; die Aufrufer der Fähigkeiten `message-delivery` und `review-threads`; `policy.turns` im Einzelnen; die einzelnen Operationen von `InteractionStore`; wie der eigene Port `inboxHost` Stämme in `inbox-roots` bindet.
- **Sperre am Dienst `files`:** gesucht mit `grep` nach den Namen, nicht jeder Schreibweg verfolgt; ein Pfad, der zur Laufzeit zusammengesetzt wird, fiele dabei nicht auf.
- **Pull Request #351:** Gelesen sind auf `origin/feature/ein-server-minimap` (`256db9c39`): `gate.ts`, `caller.ts`, `token-hold.ts`, `define-operation.ts`, `contributed-operations.ts`, `environment-of.ts`, der Kopf von `session-server-files.ts`, `ports/session-server-files.ts`, `plugins/define.ts` (Feld `operations`), `core-operations.ts`, die Erlaubnisliste und die Haupt-Teile von `inbox` und `interactions` an den genannten Zeilen. Nicht gelesen: die übrigen Haupt-Teile auf #351. Die Spalte „Genutzte Methoden“ der 120 unveränderten Einträge gilt für diesen Branch; welche Dokumente `interactionProfile` auf #351 noch trägt, habe ich nicht je Dokument nachgezählt.
- **Pull Requests #333 und #357:** nicht gelesen. Aus #333 sind nur die zwei neuen Glieder von `pull-requests` nachgetragen (`machine`, `settings`; Abschnitt 1, „Stand nach #333“).
- **L9 je Feld:** stammt aus dem Bericht eines lesenden Unteragenten, der die Verträge unter `src/shared/contract/` statisch gelesen hat. „Kein Eintrag trägt es“ ruht auf einer Suche nach Namen. Selbst nachgeschlagen habe ich `git.ts:25-33,42-67,238,245,258`, `explorer.ts:50-54`, `providers.ts:15-19`, `git-cli.ts:225` und `worktrees/events.ts:84`.
- **Nicht geprüft in dieser Fassung:** wer `sessionServerFiles.start` auf #351 ruft (gesucht nur unter `src/main/ipc/plugins` und `src/main/ipc/routes`); ob der Strom der Ereignisse (agenten-zugriff/42) jede Auswahl trägt, die `events.on` und `events.since` der API v1 heute kennen (V21); ob bei abgeschalteter Erweiterung `git` neben `git.fileReview` und `git.saveFileReview` weitere Operationen `git.*` unter E228 fallen. Drei Punkte der dritten Fassung sind geklärt: Die Schreibstellen von Rolle, Vertrauen und Hintergrund hat die dritte Prüfung verfolgt (Abschnitt 3, `profile`); die Prozessliste trägt unter macOS und Linux die ganze Befehlszeile (`src/main/adapters/node-pty/process-list.ts:31`), und der Kern kürzt sie künftig (E225); einen gehaltenen Auftrag meldet der Kern als Ereignis (E226). Die vierte Fassung hat #351 nicht neu gelesen; die dritte Prüfung fand den Zweig fünf Commits weiter auf `ea9aeed8d`, die genannten Dateien unverändert. Kein Test, keine Typprüfung und keine App sind für diese Fassung gelaufen.
- **Nur in Auszügen gelesen:** `src/shared/extension-api/manifest.ts`, `api.ts`; ADR `0047` (Kopf und Entscheidung); der Plan `zielarchitektur.md` (Abschnitte „Ein Tor, ein Rechtemodell“ und „Plugin-Modell“, die Zeilen der genannten Entscheidungen, die Tabelle der Tickets), nicht der ganze Text. Von E172 bis E188 habe ich die Zeilen der Tabelle gelesen.
- **Tickets anderer Bereiche:** je Gruppenticket nur die Zeile „Einträge“, nicht die Kriterien.
- **Nicht geprüft:** ob die Dateien der vier Profil-Dokumente sich ohne Migration unter den Dienst `profile` legen lassen. `git.setupApproval` (git/12) trägt L8 nicht: Die Route liefert die Befehle der Freigabe (`routes/git.ts:162-166`), nicht das Ja oder Nein.

## Stand nach der dritten Prüfung

[Bericht](o-dritte-pruefung-host-dienste.md): nicht bestanden, kein P0, drei P1 (Befunde 1 bis 3), vierzehn P2. Der Nutzer hat am 25. Dezember 2026 entschieden (Runde 21, E225 bis E233). Eine vierte volle Prüfung gibt es nicht; die schmale Nachprüfung geht nur gegen die Befunde 1 bis 3 (E230). „Kriterium“ zählt wie im Ticket ab 1.

**Die drei P1 für die Nachprüfung.**

- **Befund 1** (die Probe ruft, was `calls` nicht nennt): erweiterungen/95, Kriterium 3 nennt `sessions.processes` und `sessions.showTerminal` unter `calls`; Kriterium 2 und die Zeile „Takt ohne Aufrufer“ der Tabelle in Abschnitt 9 nennen `sessions.processes` beim Namen.
- **Befund 2** („Zeigen“ gegen E137 und A2): entschieden mit E231. `sessions.showTerminal` ist eine Operation nur für den Menschen und steht darum nicht an der CLI (A4, A23); der Dienst `windows` holt kein Fenster nach vorn. sessions/95, Kriterium 3; erweiterungen/95, Kriterium 1; erweiterungen/65, Kriterium 1; Abschnitt 9, „Die zweite Probe“, erste Zeile der Tabelle und der Absatz zur Reihenfolge. Die Probe ruht auf keinem offenen Vorschlag mehr: Wer `sessions.processes` erreicht, nennt E225 (sessions/95, Kriterium 2).
- **Befund 3** (gehaltener Auftrag): entschieden mit E226, V12 ist ersetzt. Abschnitt 10 nennt, was die Operation antwortet (sofort „Wartet“), was der Kern hält (Text und Session, keinen Aufrufer), wie „Gesendet“ ins Journal kommt (Ereignis) und wie zurückgenommen wird (V16). sessions/93, Kriterien 1, 3 und 4; erweiterungen/78, Kriterien 1 und 2, und Kriterium 6 gilt ohne Ausnahme; agenten-zugriff/48, Kriterium 5. Offen bleibt ein Punkt, den erweiterungen/78 als Haltepunkt trägt: ob der Strom der Ereignisse (agenten-zugriff/42) dieses Ereignis einem Abonnenten der Art `plugin` liefert.

| Befund | Stufe | Stand | Stelle im Entwurf | Ticket und Kriterium |
| --- | --- | --- | --- | --- |
| 1 | P1 | erledigt | Abschnitt 9, „Die zweite Probe“, Zeile „Takt ohne Aufrufer“ | erweiterungen/95, Kriterien 2 und 3 |
| 2 | P1 | erledigt, E231 | Abschnitt 9, „Die zweite Probe“ (erste Zeile, Reihenfolge), L3; „Offene Vorschläge“, V14 | sessions/95, Kriterium 3; erweiterungen/95, Kriterium 1; erweiterungen/65, Kriterium 1 |
| 3 | P1 | erledigt, E226; V16 Vorschlag | Abschnitt 10; „Offene Vorschläge“, V12 und V16 | sessions/93, Kriterien 1, 3 und 4; erweiterungen/78, Kriterien 1, 2 und 6; agenten-zugriff/48, Kriterium 5 |
| 4 | P2 | erledigt; die Namen der Gründe V20 | Abschnitt 3, `profile`, Signatur und „Unlesbar und neuer“ | erweiterungen/68, Kriterium 1 |
| 5 | P2 | erledigt | – | erweiterungen/95, Kriterium 2 (A26: der Aufschlag des Tors für den Weiterruf, gemessen) |
| 6 | P2 | erledigt vom Auftraggeber | „Befunde der zweiten Prüfung“, N12 | Nachtrag zu ADR `0021`; kein Ticket |
| 7 | P2 | erledigt | Abschnitt 9, „Was sie nicht zeigt“ (Takt mit Umgebung, Strom über `call`) | agenten-zugriff/48, Kriterium 1; erweiterungen/57, Kriterium 3; Hinweis von erweiterungen/95 |
| 8 | P2 | erledigt: E237 (war V19), je Fall die strengere Regel | Abschnitt 3, „Die Sperre für die neuen Methoden“, Zeilen (a) bis (c); „Zwei Breiten“, Zeile „Sperre“ | (a) erweiterungen/66, Kriterium 3; (b) und (c) erweiterungen/74, Kriterium 4 |
| 9 | P2 | erledigt | Abschnitt 3, Regel 5 (Ende spätestens mit der Anfrage) und Regel 2 (`device`: feste Liste auch im Weiterruf) | agenten-zugriff/48, Kriterium 4; die feste Liste selbst: agenten-zugriff/49 (Schritt 11) |
| 10 | P2 | erledigt, E232 | Abschnitt 9, Absatz zu V9, L6, L11, L12; „Offene Vorschläge“, V9 | erweiterungen/85, Kriterien 3 und 4; erweiterungen/77, Kriterium 7 |
| 11 | P2 | erledigt | „Offene Vorschläge“: V17 (`forward`), V18 (`WorkContext`, `request`, `GateReason`); `wait` entfällt mit E226; Abschnitt 3, Regel 1 und der Absatz nach dem Anfragekontext | – |
| 12 | P2 | erledigt, E228 | Abschnitt 9, „Erweiterung aus“; Abschnitt 3, Regel 2 | erweiterungen/83, Kriterium 7; Hinweise von erweiterungen/58 und 81 |
| 13 | P2 | erledigt; der Weg ist V21 | Abschnitt 3, „Die API v1 im Dienstmodell“, Zeile `events.on`, `events.since` und Zeile `files.*` | erweiterungen/62, Kriterium 8 (hängt neu an erweiterungen/54) |
| 14 | P2 | erledigt in V6; der Satz am `PageRef` ist gestrichen | Abschnitt 3, `settings` (`setChosen(context, key, root)`), `system` (Dialoge mit Kontext), Absatz nach dem Anfragekontext | erweiterungen/82, Kriterium 2 |
| 15 | P2 | erledigt | Abschnitt 3, „Abgleich mit dem Tor aus Pull Request #351“ (Bindung je nach `callers`), Regel 1; Kopf (Stand von #351) | Hinweis von agenten-zugriff/48 |
| 16 | P2 | erledigt; erweiterungen/40 trägt der Auftraggeber im Plan nach | – | erweiterungen/57, Kriterien 2 und 3 (geteilt), Kriterium 7 (Probe und Verhalten zusammen) |
| 17 | P2 | erledigt, E233 | Abschnitt 3, `profile` („Die Rolle“) und `settings`; Abschnitt 1, Zeile `core.inboxProfile` | erweiterungen/68, Kriterium 8; app-rahmen/140, Kriterium 7; erweiterungen/65, Kriterium 2 |

Die Entscheidungen der Runde 21 und ihre Stellen: E225 (sessions/95, Kriterium 2), E226 (Abschnitt 10), E227 (erweiterungen/74, Kriterium 7), E228 (erweiterungen/83, Kriterium 7), E231 (sessions/95, Kriterium 3), E232 (erweiterungen/85 und 77), E233 (erweiterungen/68, Kriterium 8; app-rahmen/140, Kriterium 7). E229 gehört zu Schritt 11, E230 ist die Nachprüfung selbst.

## Stand nach der schmalen Nachprüfung (25. Dezember 2026)

Die [schmale Nachprüfung](p-nachpruefung-host-dienste.md) nach E230 nennt die Befunde 1 und 2 der dritten Prüfung behoben und Befund 3 zum Teil, mit zwei neuen P1. Beide sind ohne neue Entscheidung behoben:

| Befund der Nachprüfung | Stufe | Erledigt in |
| --- | --- | --- |
| 1 · `sessions.withdrawPrompt` „nur der Mensch“ gegen `studioHandoffs.hold` und `discard` mit `control` | P1 | Die Operation verlangt `control` (V16, Abschnitt 10); sessions/93, Kriterien 1 und 7; erweiterungen/78, Kriterium 2 |
| 2 · agenten-zugriff/42 verlangt die Art `plugin` vor agenten-zugriff/48 | P1 | Der Satz steht jetzt in sessions/93, Kriterium 6; agenten-zugriff/42 ist unverändert |
| 3 · agenten-zugriff/42 fehlt als Blocker von sessions/93 | P2 | Blocker gesetzt |
| 4 · doppelter Test in erweiterungen/95 | P2 | Test gestrichen |
| 5 · `sessions.processes` und A4 | P2 | Ausnahme in A4 des Plans; sessions/95, Kriterium 4 |
| 6 · Terminal-Session ohne Fenster | P2 | sessions/95, Kriterien 1 und 3 |
| 7 · Hinweis gegen Kriterium (Session endet) | P2 | Der Kern hält weiter; Hinweis und Abschnitt 10 angeglichen |
| 8 · erneutes Zustellen desselben Auftrags | P2 | sessions/93, Kriterium 5 |
| 9 · überladenes Kriterium | P2 | sessions/93, Kriterium 4 geteilt in 4 bis 8 |
| 10 · Beobachter und schließende Umgebung | P2 | erweiterungen/78, Kriterium 2 |
| 11 · V19 | P2 | entschieden mit E237 |
| 12 · nicht prüfbarer Satz in agenten-zugriff/48 | P2 | als Verweis gekennzeichnet |
| 13 · Absatz im Plan | P2 | nachgeführt |
