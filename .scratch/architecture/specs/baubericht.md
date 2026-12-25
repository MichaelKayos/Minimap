# Baubericht: Umbau der Zielarchitektur (#369) und App-Rahmen als Hülle (#357)

Auftrag: [Gemeinsamer Bauauftrag](bauauftrag-umbau-und-rahmen.md). Ein Abschnitt je Meilenstein und je Ausgang.

## Vorflug (25. Dezember 2026)

- **Push:** `MichaelKayos/Minimap` weist Pushes der Cloud-Sitzung mit 403 ab (die Claude GitHub App hat dort keinen Zugriff). Der Nutzer hat entschieden, über den Fork zu gehen: Gesichert wird auf `pr-369/stand` und `pr-357/stand` in `Luis85/Minimap-Fork`.
- **CI im Fork:** Der Nutzer hat zwei Entwürfe als Prüfstand freigegeben, nur innerhalb von `Luis85/Minimap-Fork`: #2 (Umbau) und #3 (Rahmen). Sie werden nie bereit gesetzt und nie gemergt. `Entwurf grün` dort belegt ein Paket; #369 und #357 selbst haben den Stand noch nicht.
- **Arbeitsweise (Nutzer, 25. Dezember):** Pakete als vertikale Schnitte; Review und Entwicklung laufen parallel, ein Paket im Review hält das nächste nicht auf. Am Ende steht ein Gesamt-Review gegen die Zielarchitektur.
- **Installation:** Node 24 aus `/opt/node24`, voreingestellt ist 22; `npm ci`, 186 Unit-Tests und `npm run check:push` grün.
- **Budget:** 4 Kerne, 15 GB; Electron öffnet ein Fenster unter `xvfb-run`. Höchstens drei Schreiber zugleich.
- **`main`:** Stand `bd8fa8bdc` in beide Branches gemergt. Einziger Konflikt: Ticket 02 des Rahmens, Fassung von `main`.
- **Tore:** #352 liegt in `main`; #351 und #333 sind offen.

## M1

Zahl der CI-Läufe mit gebautem Code: 9. Umbau (#2): `f093c737e`, `84c76d0be`, `2432590ad`, `6cc51fc2f` und `d26c234ad`; Rahmen (#3): `f7e1724df`, `68afc9ecd`, `76be9f239` und `7e6ae43cb`; alle neun `Entwurf grün`. Davor je einer auf dem Stand von `main` und Doku:

- #3 (Rahmen): `Entwurf grün`.
- #2 (Umbau): rot, ein Fall von 34 (`ordner-oeffnen.e2e.mjs`), ohne Code dieses Umbaus. Ursache ist ein Wettlauf im Gerüst der E2E, der auch auf `main` steckt: Die App startet mit „claude fehlt“, das `beforeAll` von Nordlicht nimmt die Marke weg, und eine Abfrage, die davor scheiterte, galt danach als unerwartet. Behoben in `tests/e2e/support/logged-errors.mjs` mit Unit-Test; belegt im Lauf 51788858817, dort ist die ganze E2E-Stufe des Entwurfs grün.

### Pakete in M1

Stand vom 25. Dezember 2026, 17:30 UTC, geführt vom Merge-Koordinator. Im Umbau ist noch kein Paket freigegeben. Ein Lauf der CI meint `Entwurf grün`: nur Linux, nur Betroffenes.

| Paket | Tickets | Letzter Merge | Review | Lauf der CI |
| --- | --- | --- | --- | --- |
| Projekt ohne Minimap abfragen | geteilte-domaene/15, 10 | `8817b14c4` | kein P0 oder P1 offen | 51796534037 |
| Projekt-Kit, die Leser | geteilte-domaene/12, 13, 14, 16 | `704b591b3` | kein P0 oder P1 offen (KIT-1, 2, 13, 14 und Kit-Leser 1 bis 3 behoben) | 51810801170 |
| Projekt-Kit, die Befehle | geteilte-domaene/17 | `704b591b3` | kein P0 oder P1 offen | 51810801170 |
| Sichere Türen | mcp-server/18, agenten-zugriff/58, kosten/23 | `0f41309c5` | kein P0 oder P1 offen; `::1` ist in der CI belegt (Lauf 51788858817) | 51796534037 |
| Mitgelieferter Agent im Composer | agents-actors-and-personas/71, agenten-zugriff/22 | `052729db9` | kein P0 oder P1 offen (AGENT-1, 3, 24, 25, 35, 36 und REL-3 behoben) | der Lauf zum Schnitt |
| Auftrag in jedes Terminal, Kern abgesichert | sessions/94, erweiterungen/63, agenten-zugriff/37 | `72fea9733` | kein P0 oder P1 offen; Lauf `kern` in der CI: bereit nach 638 ms, 5,7 s im Ganzen | 51796534037 |
| ECS über den Katalog | studio-ecs/33, 35 | `6c9baade4` | kein P0 oder P1 offen | 51806474832 |
| `main` übernommen | #333, #378 (`a3f19d531`), #351 (`84c76d0be`), E259 (`0566cb374`), #79, #284 (`d26c234ad`), #336 (Azure DevOps) | Bezug `b26e44f0d` | #284 mergebar; Urteil zu #336 folgt mit dem Schnitt | 51816822153, ohne #336 |
| App-Rahmen, alle Pakete | oberflaechen-architektur/03, 04, 07, 16 bis 20, 73 bis 75 | `1e693326d` | **frei** (Zwischenstand M1): voll geprüft auf `68afc9ecd`, danach nur Dateien unter `.scratch`; keine offenen P0 oder P1 | 51795536321, auf `68afc9ecd` |

- **M1 des App-Rahmens ist frei, aber noch kein Übertrag:** Den gibt es erst nach dem Abgleich mit `main` (#333, #378, #351, #79) und nach dem freigegebenen Umbau (Release-Sitzung). Grenzen: nichts auf macOS und Windows; die CI fuhr nur das Betroffene unter Linux; im vollen lokalen Check waren 35 837 Tests grün und 13 rot, die 13 nur auf der Prüfmaschine. Wer in einer Liste des Rahmens Zahl und Zeile zusammen erhöht, fällt nur im Diff auf (17, Kriterium 4).
- **App-Rahmen mit `main` abgeglichen:** `pr-357/stand` enthält #333, #378, #351 und #79 (Lauf 51811967563 auf `7e6ae43cb`), dazu den angenommenen Entwurf G5 mit der ADR „App-Rahmen als reine Hülle“. #284 und #336 fehlen dort noch. Der freigegebene Zwischenstand M1 bleibt `1e693326d`.
- **Geänderte Erwartungen in bestehenden Tests (Abweichung 11), alle richtig und nicht schwächer:**
  - KIT-16 (`14a9b9429`), `tests/unit/shared/workflows/bpmn/exchange.test.ts`: Kaputtes JSON in `mm:settings` ergibt `{ reason: 'unsupported' }` statt `{ reason: 'xml' }`. Grund: Das XML ist lesbar, nur die Einstellung darin nicht; „unlesbares XML“ schickte auf die falsche Spur.
  - REL-49 (`4b52f551c`), `tool-gateway.test.ts`, `studio-tool.test.ts` und `ecs-operations.test.ts`: Das Werkzeug am Server `studio` heißt `ecs_draft` statt `ecs_edit`. Grund: Unter demselben Namen speichert der Server `minimap` das Produktmodell, das am Studio gibt nur eine Kopie zurück. Der Eintrag für Nutzer steht in `docs/breaking-changes.md`.
  - #336 (`3e8265055`), `pr-record-app.test.ts`: Eine Akte der Fassung 7 lehnt jetzt auch das Skript ab; vorher las es sie. Grund: Seit ADR 0058 liest das Skript keine neuere Fassung als 3, damit es eine Akte mit Azure DevOps nie zurückstuft. In `pull-request-record.test.ts` heißt `github` jetzt `platform`, wie in `main`.
- **Offen für den Schnitt von M1 im Umbau:** nur noch der CI-Lauf auf dem Schnitt und die Freigaben von Review und Release. Die Proben „Entfernen“ für `interactions` und `inbox` sind auf `7b67d62f4` grün; die Ausgabe zum Schnitt bekommt das Review. #79 (Whiteboards) ist in `pr-369/stand`; wie es eingeordnet ist, steht im nächsten Punkt. KIT-14 (P1, auch in `main`) ist behoben. CALM-1 (P1, auch in `main`: ein Agent wechselte die Ansicht, obwohl der Nutzer tippt) ist hier behoben (`4a5357722`).
- **Aus #79 eingeordnet (ABGLEICH79-1 und 2):** `main` brachte zwei `core`-Glieder für `canvas` mit (`ports.whiteboardProfile`, `appFiles`; 133 statt 131 Freigaben) und 21 aufrufbare Einträge im Fenstervertrag (18 Anfragen und 2 Nachrichten in `src/shared/contract/whiteboard-library.ts`, dazu `whiteboards.list-project`). Beides stand bis zum 25. Dezember in keinem Plan. Jetzt nennt `e-host-dienste.md` je Glied ein Ziel (gebaut in erweiterungen/57), und `c-whiteboards.md` ordnet die Einträge ein (whiteboards/12 und 13, app-whiteboards/08 und 09; E267). Der Umbau hat selbst keine Liste verlängert.
- **Aus #284 eingeordnet (Releases):** `main` brachte kein neues Glied von `core` und sechs aufrufbare Einträge im Fenstervertrag (`releases.*`). [`c-releases.md`](../research/einordnung/c-releases.md) ordnet sie ein; gebaut werden sie in releases/14 und 15 (E281, E282).
- **Aus #336 eingeordnet (Azure DevOps):** `main` brachte elf Glieder von `core` (144 statt 133 Freigaben: `scopes` und `capabilities` für `pull-requests`; `ports.azureDevOps`, `ports.azurePullRequestWrites`, `ports.azureOrigin`, `files`, `registry`, `watcher`, `log`, `appFiles` und `scopes` für `azure-devops`) und 16 aufrufbare Einträge (13 `azure-devops.*`, dazu `pull-requests.sync`, `fetch-commits` und `cancel`). [`c-azure-devops.md`](../research/einordnung/c-azure-devops.md) ordnet die Einträge ein, [`e-host-dienste.md`](../research/einordnung/e-host-dienste.md) nennt je Glied ein Ziel; gebaut werden sie in azure-devops/17 bis 19, git/14, 20 und 21 (E287, E288). Der Umbau hat selbst keine Liste verlängert.
- **Offene Fehler, die schon in `main` stecken (E279):** Drei P0 und fünf P1 sind auf `main` (`b26e44f0d`) gleich und hier nicht schlimmer. Sie halten den Schnitt nicht auf und haben eigene Tickets. „Kein P0 oder P1 offen“ in der Tabelle oben meint die Fehler, die der Umbau verursacht oder verschlimmert.
  - P0: native-pull-requests/27 (Skript verliert Felder der Akte), 28 (Skript stuft eine neuere Akte zurück), 29 (App speichert eine beschädigte Akte und verliert Felder).
  - P1: azure-devops/20, reliability/17, design-studio/41 und agent-inbox/66 (eine präparierte Datei hält Minimap an), agent-driven-interactions/82 (Quiz verliert Antworten).
- **Schon begonnen, nicht Teil von M1:** Der ADR zum Kern ohne Fenster (agenten-zugriff/31) ist in `pr-369/stand`; agenten-zugriff/32, 34, 38, 39 und 40 liegen in `pr-369/stand-m2` und kommen erst nach dem Schnitt.

- **Zweite Sitzung:** Seit dem 25. Dezember baut ein zweiter Orchestrator den Rahmen (17, 18, 19, 20, 07), auf Wunsch des Nutzers. Diese Sitzung führt zusammen und schreibt den Bericht.
- **Dritte Sitzung:** Seit dem 25. Dezember behebt ein dritter Orchestrator die bestätigten Befunde der Reviews, mit bis zu drei Schreibern zusätzlich zu den sechs des Bauauftrags (Nutzer). Befunde je Paket: `.scratch/architecture/reviews/`.
- **Vierte Sitzung:** Seit dem 25. Dezember prüft ein vierter Orchestrator alle Pakete, fährt die lokalen Prüfungen und erbringt die Belege. Diese Sitzung baut und führt zusammen.
- **Entschieden vom Nutzer während des Baus:** E246 (Sprache des Projekt-Kits); die vier Fragen aus oberflaechen-architektur/16 (Entscheidung 78 im Plan des Rahmens).
- **Typprüfung:** TYPEN-1 (drei neue Testdateien) und TYPEN-2 (der Einstieg des Kits zog Browser-Typen in die Prüfung der Skripte, 52 Fehler) sind behoben; `tsconfig.node.json` und `tsconfig.scripts.json` sind grün. Seitdem prüft jeder Schreiber vor der Abgabe die Typen.
- **Rahmen, Stand der zweiten Sitzung (`ae74ef905`):** Entscheidung 79 des Nutzers (`sandbox`, `app-commands`, `recent-items`, `use-recent-opens` sind Rahmen). Ausgangslisten 357 Importe und 13 Fachdateien. Paket „Rahmen 1“ geprüft: ein P1 (Deckel im Regeltest), sieben P2; Behebung in der dritten Sitzung.
- **Grenzen dieser VM:** kein IPv6 (echte Fälle mit `::1` zu mcp-server/18 stehen aus); Git 2.43, die App verlangt 2.45: ein Test in `tests/unit/main/pull-requests/service.test.ts` ist darum hier rot, auch ohne die Änderung.
- **E2E als root, nur diese VM (auf `main` genauso rot):** `eigene-komponente-beantworten:104`, weil Electron als MCP-Server ohne `--no-sandbox` als root abbricht; mit `ELECTRON_DISABLE_SANDBOX=1` in der Umgebung des Laufs grün. `dateien-loeschen:132`, `ticket-anlegen:79` und `ticket-weiterschieben:103` sperren einen Ordner mit `chmod`, was root nicht aufhält; hier zählt die CI.
- **Fragen und Folgearbeit, nichts davon hält etwas auf:** Soll `scripts/lib/pr-record.mjs` auf den Parser der App umziehen (geteilte-domaene/12)? Aus dem Studio geöffnete Dialoge verlieren den Fokus weiter, und 81 Angaben `return-focus` sind überflüssig (oberflaechen-architektur/74).
- **sessions/94, Kriterium 2 offen:** Es fehlen je drei Bildschirme von Codex und Gemini (leer, mit Text, laufender Zug), aufgenommen auf einem Rechner mit angemeldeten CLIs (`scripts/fixtures/record-prompt-screen.mjs`). Bis dahin tippt Minimap dort keine Aufträge; seit `3f5019993` gilt das auch für die Weitergabe von Prüfnotizen (TERMINAL-1, vom Review nachgeprüft).
- **Nebenfragen:** Workflows sperren Aufträge mit `!` und `/`, Remote Control auch `#`; unverändert gelassen, weil sonst jeder Auftrag mit einer Markdown-Überschrift ausfiele. Laut Review bleibt `#` bei Workflows frei. ADR `0033` verweist seit `300bab218` auf ADR `0040` (REL-37).
- **Skill `implement-large-pr`:** auf Wunsch des Nutzers angelegt; er macht diese Arbeitsweise wiederholbar und gehört zu keinem Ticket des Umbaus.
- **Push je Paket:** Auf den Prüfstand geht der letzte Merge-Commit, bis zu dem die Review-Sitzung jedes Paket freigegeben hat, nicht die Spitze.
- **Fünfte Sitzung, Release Readiness (Nutzer, 25. Dezember):** Ein Paket geht erst ins Hauptprojekt, wenn Produkt, UX und Architektur es für denselben Commit freigeben. Nur diese Sitzung pusht auf #369 und #357 im Hauptprojekt. Bereit setzen und mergen bleiben beim Nutzer.
- **Entschieden vom Nutzer:** E247 bis E251 (Big-Brain, Ansicht ohne MCP-Server, Ziel von `inboxBundling`, Umgebung des Agenten, Weitergabe von Prüfnotizen).
- **Tore, 25. Dezember, 11:08 UTC:** #351 und #333 sind offen, beide ohne Konflikt mit `main`. `main` hat seit dem Vorflug nichts Neues.
- **Rahmen, M1 gebaut (`pr-357/stand` `938fd3e47`):** 03, 04, 07, 16 bis 20, 73 bis 75. Paket 2 (19, 20) ohne P0 und P1; Paket 1 hält ein P1 zum Deckel der Listen, Paket 3 (18, Nacharbeit zu 03 und 74) wartet auf sein Review. Weiter geht es erst mit #351 und den Tickets 12 bis 15.
- **agenten-zugriff/37:** Review ohne P0 und P1. Kriterium 4 braucht die Dauer aus dem ersten Lauf auf dem Prüfstand. Bekannte Grenze der Regel: Sie meldet den Import von `electron` selbst, nicht den eines Moduls, das `app` weiterexportiert (Wortlaut von E15).
- **Git-Tests:** Die vier in dieser VM roten Dateien laufen mit Git 2.56 auf `main` und auf `26a9b9a3f` grün (vierte Sitzung).
- **Alle 17 Tickets des Umbaus in M1 sind gebaut** (Stand vom 25. Dezember). Was noch fehlt, steht oben unter „Pakete in M1“.
- **Entschieden zu KIT-1 (Haupt-Orchestrator, aus Kriterium 1 von geteilte-domaene/17):** Der Parser der Akten meldet Fehler im YAML mit. Das Kit führt eine solche Akte unter `problems` als `invalid-frontmatter`; die App nimmt weiter, was sich lesen ließ.
- **Folgefrage aus der Kopplung:** Scheitert das Speichern beim Erteilen eines Rechts, sagt der Dialog weiter „Remote Control ist nicht verfügbar.“; agenten-zugriff/59 ändert dieselbe Stelle.

- **SPUR-1 bis 3, KIT-3, KIT-4 gemergt (`de3d09fc5`):** `spur` liest präparierte Tickets in linearer Zeit; Bereiche über 1000 Kennungen je Ticket oder rückwärts sind die Lücke `bereich`. Die Nachprüfung steht aus. Offene Frage: Soll auch das Board einen Beleg mit stehen gebliebenem Platzhalter nicht zählen?
- **Skill (Nutzer, 25. Dezember):** Er heißt künftig `factory`, die ausführende Sitzung Art-Director, jede Untersitzung ist der Orchestrator eines Fachbereichs. Gedacht nur für größere Vorhaben, nicht für einzelne Tickets.

- **Übertrag ins Hauptprojekt (Nutzer, 25. Dezember):** Aus der Cloud gibt es keinen Zugriff. Die Release-Sitzung legt je freigegebenem Stand ein Übergabepaket im Fork ab: Branch `pr-<n>/freigegeben`, dazu auf `pr-369/release` Anleitung mit Prompt, fertige Beschreibung und die Liste der Prüfungen, die nur lokal gehen. Eine lokale Sitzung pusht danach.
- **TERMINAL-1 bis 5 (`3f5019993`), KERN-N1 und N2 (`a7224967b`) gemergt:** 3042 von 3043 Tests der berührten Ordner grün, einer rot, weil dieser VM `ssh-keygen` fehlt. Nachprüfung steht aus. Folgeticket: sessions/96 (falsche Session im selben Terminal). `quality:static` meldet noch 9 Befunde, alle bei der Improvement-Sitzung.

- **E2E, voller Lauf `--affected` auf `1780e4b0a`:** 247 von 254 grün. Sechs der sieben roten Fälle kommen vom root-Konto (Gegenprobe ohne `CAP_DAC_OVERRIDE` und mit `ELECTRON_DISABLE_SANDBOX=1`: alle 16 Fälle dieser Dateien grün); `erweiterungen-vertrauen:61` wackelt auch auf `main`. Aufruf hier: `ELECTRON_DISABLE_SANDBOX=1 setpriv --bounding-set -dac_override,-dac_read_search --inh-caps -dac_override,-dac_read_search node tests/e2e/run.mjs …`
- **#333 und #378 liegen in `main`** (Autopiloten, Ollama): Der Abgleich hat 23 Konflikte und läuft als eigenes Paket. #333 öffnet ein Tor für M3.
- **Leitstand:** `npm run leitstand -- zeigen` rechnet den Stand, aber nur in einem Checkout von `factory/zielarchitektur/art-director`: Dort liegt die Laufdatei `.scratch/architecture/factory/lauf.json`, auf dem Stand-Branch bewusst nicht. Von anderswo nennt sie `--lauf <datei>`. Die Seite dazu ist ein privates Artefakt.

- **Vorabprüfung der Release-Sitzung (15 Prüfer, Stand `683a70344`):** kein Paket frei. Neu gefunden: REL-3 (P0, mit angemeldetem Claude scheitert jede Nachricht an den mitgelieferten Agenten) und REL-4 (P1, kein Stand im Chat); beide baut die Umbau-Sitzung. AGENT-6 gilt wegen E250 als P1. Übersicht: `release-uebersicht.md` auf `pr-369/release`.

- **Entschieden vom Nutzer:** E252 bis E255 (Ordner des Agenten außerhalb von Git, Anbieter statt „Big-Brain“, Hinweis des Kits nur in `hilfe` und `stand`, sessions/94 ohne Aufnahmen übertragen).
- **Früher Lauf auf dem Prüfstand (Nutzer, 25. Dezember):** wo nötig auch mit offenen Befunden. Das weicht vom Bauauftrag ab („Ein Paket“, Schritt 5). Haken und Übertrag warten weiter auf null P0 und P1.
- **#351 liegt in `main`** (`50b7e5796`, 12:05 UTC). Damit ist das Tor für M2 im Umbau und die nächste Stufe des Rahmens offen.

- **Rahmen M1 grün:** `Entwurf grün` auf Prüfstand #3 für `f7e1724df`, Lauf [51783498278](https://github.com/Luis85/Minimap-Fork/actions/runs/51783498278), nur Linux: 34 504 Unit-Tests, E2E 254 von 254. Tickets 03, 04, 07, 16 bis 20, 73 und 75 in der Prüfspalte, 74 folgt. Belege: 356 Importe des Rahmens auf den Listen (R-A1, Ratsche), Klassen (R-A13), Listen der Rahmen-Stores (R-A17, Teil von M1), keine geänderte `expect`-Zeile (R-A21). Offen: macOS, Windows, Abdeckung; `frame/studio-layout.ts` hat noch kein Ticket. Das ist noch keine Freigabe der Release-Sitzung.

### Was der Skill unterwegs gelernt hat

| Anlass | Änderung in `implement-large-pr` |
| --- | --- |
| Push ins Hauptprojekt gab 403, Lesen ging | Vorflug verlangt einen echten Push |
| Schreiber konnten nicht in ihren Worktree wechseln | Schreiber arbeiten im eigenen isolierten Worktree, ohne `EnterWorktree` |
| Prüfung hielt den nächsten Schreiber auf | Bauen und Review sind eigene Läufe |
| 58 Typfehler und 22 Befunde der statischen Prüfung erst im Review entdeckt | Schreiber fahren `tsc` und `quality:static` vor der Abgabe |
| Vier Mal Leser fremder Dateien mit überlinearer Laufzeit | eigene Zeile in den Regeln für Schreiber und Prüfer |
| SPUR fast doppelt gebaut | Vor dem Beginn sagen, wer ein Bündel nimmt |
| `stand` läuft dem Review immer voraus | Gepusht wird der letzte freigegebene Merge-Commit |
| SPUR und KERN in zwei Sitzungen begonnen (Rückmeldung Improvement) | Eine Belegungsliste, geschrieben nur von der Review-Sitzung, die jeden Befund gleich zuteilt |
| Befunde ließen mehrere Wege offen (Rückmeldung Improvement) | Die Entscheidung steht im Befund, bevor er zugeteilt wird |
| Automatische Folgerunden hätten das Schreiberlimit gesprengt | Funde des zweiten Blicks gehen in den Eingang zurück |
| `vue-tsc` brach nach dem Zusammenführen am Speicher ab | Reicht der Speicher nicht, belegt es die CI des Prüfstands |
| Befunde liefen durch drei Sitzungen, bevor ein Besitzer feststand (Rückmeldung Rahmen) | bestätigt die Belegungsliste |
| Der Bauende prüfte seine Befunde noch einmal, obwohl das Review es schon tat (Rückmeldung Rahmen) | im neuen Skill `factory` entfällt diese Prüfung |
| Kein Zugriff aufs Hauptprojekt | im neuen Skill endet die Freigabe wahlweise in einem Übergabepaket |
