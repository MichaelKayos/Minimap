# Einordnung des Fenstervertrags: Azure DevOps und die Plattform der Pull Requests

Stand: 25.12.2026, gelesen auf `origin/main` `b26e44f0d` (Pull Request #336), Stand davor `2aa834abd`. Grundlage: Plan `.scratch/architecture/specs/zielarchitektur.md` (A2, A4, A5, A10, A11, A23, E86, E116, E122 bis E124, E126, E136 bis E138, E146, E161, E165, E186, E192, E209, E215, E228, E278, E287, E288), der Plan `.scratch/azure-devops/specs/azure-devops-lesen.md` (Entscheidungen 1 bis 44) und die ADRs `0057-azure-devops-lesen-ueber-die-az-cli` und `0058-pull-requests-ueber-eine-plattform`. Zahlen mit „A“ und „E“ ohne Zusatz meinen den Plan der Zielarchitektur.

## Vertragsdateien

- `src/shared/contract/azure-devops.ts`, neu: 11 Anfragen, 2 Nachrichten, 1 Ereignis. Bereich `azureDevOps` der Kern-Erweiterung `azure-devops`; Haupt-Teil `src/main/ipc/plugins/azure-devops/index.ts`, Dienste `src/main/azure-devops/`, Regeln und Schemas `src/shared/azure-devops/`. Aufrufer in der Oberfläche sind die Stores `azure-devops.ts`, `azure-backlog.ts` und `azure-backlog-list.ts`.
- `src/shared/contract/pull-requests.ts`: drei Anfragen mehr (`fetch-commits`, `sync`, `cancel`), `inspect` mit `call` und `local`; `change` verliert die Art `sync`. Der Bereich hat jetzt 15 Anfragen und 2 Ereignisse, davor 12 und 2.

**Wie gelesen:** beide Verträge, beide Haupt-Teile, die Stores zu Verbindung und Backlog, `index.ts`, `sync.ts`, `reads.ts`, `project-lock.ts`, `merged-records.ts`, `source-platform.ts`, `fastlane.ts` und `records.ts` unter `src/main/pull-requests/`, `pr-git.ts` und `pr-commits.ts`, von `src/main/azure-devops/` Verbindung, Backlog, Wächter, Rückfragen und Teams; der Adapter `azure-cli` nur in Einstieg und Programmsuche; die schreibenden Vorgänge an Pull Requests nach Vertrag, ADR und Tickets.

**Gezählt:** `contract` aus `src/shared/contract/index.ts` je Stand gebündelt, in Node geladen und nach `kind` gezählt.

| Stand | Anfragen | Nachrichten | aufrufbar | Ereignisse |
| --- | --- | --- | --- | --- |
| `main` vor #336 (`2aa834abd`) | 661 | 77 | 738 | 129 |
| `main` mit #336 (`b26e44f0d`) | 675 | 79 | 754 | 130 |
| Umbau vor dem Merge (`90e50b3f9`) | 663 | 77 | 740 | 130 |

Der Umbau zählt wegen `minimapAgents` zwei Anfragen und ein Ereignis mehr als `main`. Nach dem Merge sind 756 aufrufbare Einträge und 131 Ereignisse zu erwarten (gerechnet, nicht gezählt).

## Zusammenfassung

Neue aufrufbare Einträge: **16** (13 Azure DevOps, 3 Pull Requests); dazu 1 Ereignis. Zum Protokoll des Erweiterungs-Hosts gehört keiner.

| Einordnung | Azure DevOps | Pull Requests | Summe |
| --- | --- | --- | --- |
| lesend | 5 | 0 | 5 |
| schreibend | 2 | 2 | 4 |
| nur Mensch | 3 | 0 | 3 |
| fensterprivat | 2 | 0 | 2 |
| Strom-Ende oder Abbruch | 1 | 1 | 2 |
| **Summe** | **13** | **3** | **16** |

Daraus werden zwölf Operationen: zehn unter `azure-devops.*` (fünf lesend, davon eine ein Strom, zwei schreibend und drei nur für den Menschen) und zwei schreibende unter `pullRequests.*`.

## Beantwortete Fragen

Der Plan trug drei Antworten nicht. Der Nutzer hat sie am 25. Dezember gegeben (E287, E288); offen ist kein Eintrag mehr.

- **AD1 Darf ein Agent das Backlog abrufen (`azure-devops.fetch`)?** Nach A11 genügte `control`. ADR `0057` sagt aber: „Ein Abruf schreibt nur auf Klick“, und Inhalte fremder Work Items kommen ins Repository. **Empfehlung:** ja, mit `control`, nur über die Verbindung, die der Mensch bestätigt hat; von Hand geänderte Dateien bleiben dabei immer stehen. Der Abruf liest beim Dienst nur und ändert nur Dateien, die er selbst angelegt hat. **Entschieden (E287, Nutzer, 25.12.):** wie empfohlen. ADR `0057` bekommt dafür einen Nachtrag (azure-devops/18).
- **AD2 Darf ein Agent an einem Pull Request bei Azure DevOps schreiben (Branch pushen, veröffentlichen, kommentieren, Beschreibung senden)?** E124 gibt `push`, `publish` und die übrigen Arten mit `control` frei; das entstand, als nur GitHub ging. ADR `0058`, nach E124 angenommen, verlangt für jeden dieser Vorgänge die Rückfrage im Fenster und die bestätigte Verbindung; ebenso A7 im Plan „Azure DevOps lesen“ („nur nach der Rückfrage im Fenster“). **Empfehlung:** wie bei GitHub mit `control`; ein Pull Request verhält sich auf beiden Plattformen gleich (Entscheidung 26 dort), und die Prüfungen vor dem Schreiben (Konto, Repository, Commit, Verbindung) bleiben. **Entschieden (E288, Nutzer, 25.12.):** wie empfohlen, nur über die bestätigte Verbindung. ADR `0058` bekommt einen Nachtrag, und A7 verweist darauf (git/20). Mit den Git-Operationen aus git/16 schiebt ein Aufrufer mit `control` und `confirmed: true` jeden Branch auch zu Azure DevOps (E116); daran ändert die Antwort nichts. Genehmigen und Mergen bleiben auf beiden Plattformen beim Menschen (E124).
- **AD12 Darf ein Agent an Pull Requests bei Azure DevOps ohne Klick abrufen (`pullRequests.inspect` mit `see`; `sync`, `fetchCommits` und `remote` mit `pair` und `pull` mit `control`)?** Jeder dieser Aufrufe geht mit der Anmeldung der Person an den Dienst. Nach A11 genügten diese Stufen, und E124 nennt `sync` und `remote`; beides entstand, als nur GitHub ging. Der Plan „Azure DevOps lesen“ sagt aber in A10: „Abrufe beginnen nur mit einem Klick, bei einem PR auch mit seinem Öffnen“, seine Entscheidung 32: „holt Minimap sie auf Klick mit Git“, und ADR `0057` in den Folgen: „sie laufen auf Klick“. **Empfehlung:** ja, wie bei GitHub (A12 dort: gleiches Verhalten); `az` weiter nur über die bestätigte Verbindung. Ein Takt entsteht dadurch nicht: Regelmäßiges Lesen bleibt azure-devops/15. **Entschieden (E288, Nutzer, 25.12.):** Gefragt war, ob Abgleichen, Pushen, Veröffentlichen und Kommentieren dort genauso gelten wie bei GitHub; die Antwort ist ja, über die bestätigte Verbindung. Folgerung daraus, nicht eigens gefragt: `fetchCommits`, `pair` und `pull` mit `control` und `inspect` mit `see`. Die Verbindung gilt für andere als `owner` auch bei `fetchCommits`, das nur Git ruft (engere Lesart). A10 und ADR `0057` bekommen einen Nachtrag (git/14, git/20). Ein gekoppeltes Gerät liest weiter nach E200. `git.fetch` aus git/16 holt mit `control` auch von Azure DevOps (E116).

## Eingeordnet, mit Begründung

- **AD3 Verbinden nur der Mensch:** `connect` ist „die Bestätigung des Nutzers auf diesem Rechner“; danach geht seine Anmeldung an den Dienst. ADR `0057` verlangt dafür die Person, und nach A23 und E123 ist das ein Erteilen. Prüfen und Schreiben von `connection.json` gehören dazu: Ohne Bestätigung hat beides keinen Zweck.
- **AD4 Trennen nur der Mensch:** `disconnect` nimmt die Bestätigung zurück und löscht `connection.json`, die im Repository geteilt ist. A23 nennt das Widerrufen einer Freigabe beim Menschen (`git.revokeSetupApproval`).
- **AD5 Die zwei Abbrüche von Azure DevOps sind Operationen:** `cancel` und `cancelFetch` treffen den Vorgang des Ordners, gleich welches Fenster ihn begann. Das Ende des eigenen Aufrufs reicht darum nicht. Sie folgen dem, was sie abbrechen: `cancel` nur der Mensch, `cancelFetch` mit `control` wie der Abruf (E287). `pull-requests.cancel` trifft nur Abrufe des eigenen Fensters und wird das Abbrechen des Aufrufs.
- **AD6 Rückfrage nur im Fenster:** `answerOverwrite` ist die Antwort auf einen Dialog, wie `gitActions.answer`: fensterprivat (A2). Kein anderer Aufrufer sieht die Frage oder beantwortet sie. Der Handler von `azure-devops.fetch` hält dafür nicht mitten im Lauf an (E215): Ohne die Entscheidung des Menschen bleiben von Hand geänderte Dateien stehen, und die Antwort nennt sie. Bei einem Abruf durch einen Agenten bleiben sie immer stehen, und niemand wird gefragt (E287).
- **AD7 Gewähltes Team ist Ansichtsgedächtnis:** `chooseTeam` ändert nur, was die Seite zeigt; der Abruf holt immer das ganze Projekt. Nach E122 ist das fensterprivat, auch das Feld `chosen` in der Antwort von `teams`.
- **AD8 Lesen ohne Dienst:** `state`, `backlog`, `items` und `teams` lesen Dateien und App-Daten, ohne `az`, ohne Netz und ohne bestätigte Verbindung; `state` liest für den Vorschlag dazu `origin` mit Git. `see` genügt.
- **AD9 Abgleich bleibt `control`, auch bei Azure DevOps (E288):** `pullRequests.sync` ist die Art `sync` aus E124 als eigener Eintrag. Neu ist, dass er bei Azure DevOps einen Datensatz schreibt, wenn er einen Merge zuerst sieht (Entscheidung 42 dort): eine nicht committete Änderung im Worktree des Pull Requests.
- **AD10 Commits holen mit `control`, auch bei Azure DevOps (E288, Folgerung):** `fetchCommits` spricht über Git mit `origin`, nicht über `az`, und legt Objekte im Repository ab. Die bestätigte Verbindung prüft es darum heute nicht; für andere Aufrufer als `owner` verlangt git/20 sie (E288). Kein Branch, kein Remote-Branch und kein `FETCH_HEAD` ändert sich, trotzdem ist es eine Wirkung nach A11.
- **AD11 Präfix `azure-devops.`:** die Kennung der Kern-Erweiterung (E146). `src/main/azure-devops/` steht in ihrer Liste eigener Dateien (`scripts/quality/plugin-removal.json`); sie trägt Operationen und Handler selbst bei, E192 greift nicht. Abgeschaltet antworten sie mit `extension-off`. Die Operationen `pullRequests.*` liegen weiter im Kern (E192); was dabei Azure DevOps über `az` fragt, nennt `switched-off`, wenn `azure-devops` aus ist. `list`, `inspect` mit `local`, `fetchCommits` und `unpair` fragen es nicht.

## Regeln, die heute nur die Oberfläche hält

- **Team filtern:** Welche Work Items zum Backlog eines Teams gehören, entscheidet `inTeam` in `src/renderer/src/azure-devops/team-scope.ts`. Damit die CLI kann, was die App kann (A4), zieht die Regel nach `src/shared/azure-devops/`, und `azure-devops.items` nimmt ein Team.
- **Rückfrage vor dem Verbinden und Trennen:** Der Hauptprozess nimmt `connect` und `disconnect` ohne Beleg, dass gefragt wurde. Mit dem Merkmal „nur der Mensch“ genügt das: Es ruft nur das Fenster.
- **Rückfrage vor dem Schreiben an Pull Requests:** ebenso. Der Hauptprozess prüft Konto, Repository, Commit und Text, nicht, ob ein Mensch gefragt wurde. Für einen Agenten gibt es die Rückfrage nicht; bei ihm genügen `control`, die bestätigte Verbindung und diese Prüfungen (E288).
- **Klick vor dem Abruf an Pull Requests:** ebenso. Der Hauptprozess nimmt `sync`, `inspect`, `fetchCommits`, `pair` und `pull` von jedem, der ihn erreicht. Ein Agent braucht keinen Klick (E288).
- **Hinweis auf die Folge fürs Repository** (Entscheidung 6 dort): steht nur im Dialog zum Verbinden. Er bleibt dort, solange der Mensch verbindet.

## Anmerkungen

- **Netz und fremdes System:** `connect` und `fetch` starten `az` mit der Anmeldung der Person; `sync`, `inspect` und `change` tun es, wenn `origin` zu Azure DevOps gehört, sonst `gh`. Ein Aufruf dauert Sekunden, ein Abruf Minuten. Eine Operation braucht dafür ein Ende durch den Aufrufer und den Fortschritt als Strom (agenten-zugriff/38).
- **Dateien, die der Abruf schreibt und entfernt:** nur `.minimap/azure-devops/backlog/<id>.md`, je mit `expect` auf den gelesenen Stand. Entfernt wird nur, was der Dienst ausdrücklich als erledigt oder entfernt meldet. Von Hand Geändertes geht nach „Überschreiben“ verloren; die Operation trägt darum „zerstörend“ (E186).
- **Bindung ans Fenster:** Die Umgebung kommt aus `registry.environmentOf(sender)`; ohne sie antworten die Einträge leer oder mit `unavailable`. Prüfung und Abruf enden mit dem Fenster, das sie begann (`whileOpen`), die Rückfrage hängt an seiner Verbindung, der Wächter ebenso (`WindowPart`). Der Fortschritt eines Abrufs geht an jedes Fenster des Ordners, auch ohne `watch`. Bei Pull Requests hängen `sync` und `inspect` ebenso am Fenster (`reads`).
- **Eine Sperre je Ordner:** Prüfung und Abruf laufen je Ordner höchstens einmal, über alle Fenster (`folder-tasks.ts`); ein zweiter Aufruf antwortet `busy` oder `fetching`. Die Sperre gehört dem Dienst und gilt auch für einen Aufrufer ohne Fenster.
- **Pfade und Datenordner:** Kein Aufrufer nennt einen Pfad; die Orte unter `.minimap/azure-devops/` stehen fest. Führt ein Verweis in Minimaps Datenordner, gilt E278 (agenten-zugriff/65). Was `az` als Text bekommt, steht kurz in einer privaten Datei unter `azure-devops/` in den App-Daten; sie liegt im Datenordner und ist nach E278 zu.
- **Bestätigung im Profil:** Sie liegt mit der Zeit des Abrufs, behaltenen Antworten und Teams in den Daten der Erweiterung (`api.data`), nicht im Projekt. Das entspricht E136: nur im Profil, nur der Besitzer schreibt, unlesbar heißt nichts erteilt. Ändert jemand `connection.json`, gilt die Bestätigung nicht mehr.
- **Fremder Text:** Titel, Typ, Zuständige und Teamnamen kommen aus Azure DevOps. Die Dateien kennzeichnen das; die Antworten der Operationen müssen es auch sagen.
- **Andere Wege zur Datei:** Wer mit `control` Dateien schreibt (dateien/94), erreicht auch `connection.json` und die Dateien des Backlogs. An den Dienst geht davon nichts: Eine geänderte Verbindung ist unbestätigt, eine geänderte Datei gilt als von Hand geändert.
- **Ohne Netz:** `az` kennt den Grund `offline` nicht (`src/main/adapters/azure-cli/refusal.ts`). Bei Azure DevOps antwortet ein Abruf dann mit einem Grund der Plattform, heute `unavailable` oder `timeout`. `fetchCommits` geht über Git und sagt auf beiden Plattformen `no-diff`. Die Kriterien in git/14 und git/20 sind danach getrennt.
- **Andere Wege zu Azure DevOps:** `git.push`, `git.push-upstream` und `git.force-push` mit `confirmed: true` sowie `git.fetch` und `git.pull` aus git/16 nehmen keine Gegenstelle aus (E116). Dass ein Agent die bestätigte Verbindung braucht (E287, E288), gilt nur für `azure-devops.fetch` und `pullRequests.*`; diese Git-Operationen fragen nicht danach.
- **Nur GitHub:** `pull-requests.workflows`, `watch-state`, `read-now`, `claim`, `release-claim`, `claims`, `set-fastlane` und die Art `fastlane` von `change` gelten nur für GitHub (Nachtrag in ADR `0058`). Ob sie für Azure DevOps kommen, ist azure-devops/15 (`needs-triage`).
- **Host-Dienste und `core`:** elf neue Einträge in `tests/lint/core-glieder-erlaubt.ts`, neun für `azure-devops`, zwei für `pull-requests`. Ihre Ziele stehen in [e-host-dienste.md](e-host-dienste.md#stand-nach-336).
- **Ports und Fähigkeit:** neu sind `AzureDevOps` (nur lesend), `AzurePullRequestWrites` (die feste Liste aus ADR `0058`) und `PullRequestPlatform`. Die Fähigkeit `pull-request-source` bietet nur der Kern an; sie geht nicht durchs Tor. Eine Regel darüber, wer schreiben darf, gehört darum an die Operationen `pullRequests.*`, nicht an die Fähigkeit.
- **Einstellungen, Ereigniskatalog, Glossar:** keine neue Einstellung und kein Ereignis des Katalogs. `.minimap/azure-devops/` ist neu im Projekt.
- **Projekt-Kit:** In M1 nennt es Akten mit Azure DevOps als nicht lesbar (geteilte-domaene/17), ab M4 zeigt es sie mit ihrer Plattform (geteilte-domaene/18; der Parser aus geteilte-domaene/12 liest sie schon). Das abgerufene Backlog nennt es nicht: E141 zählt zwölf Befehle auf, und jede Datei ist auch ohne Minimap lesbar.

## Tabelle

Die Kennungen der Operationen sind Vorschläge; entschieden ist nur das Präfix je Bereich (E146).

### Azure DevOps (`src/shared/contract/azure-devops.ts`)

| Kennung | Zweck | Einordnung | Stufe | Antwortform | Wer darf | Operation | Bemerkung |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `azure-devops.state` | Stand der Verbindung lesen | lesend | see | Ergebnis | jeder mit Stufe | `azure-devops.connection` | `none` (mit Vorschlag aus `origin`), `unconfirmed`, `checking`, `connected` |
| `azure-devops.connect` | Verbindung bestätigen: prüfen, `connection.json` und Bestätigung schreiben | nur Mensch | control, nur `owner` | Ergebnis | nur der Mensch (AD3) | `azure-devops.connect` | Netz über `az`. Schreibt erst nach gelungener Prüfung; sonst sind Datei und Bestätigung wie vorher, und eine schon geteilte `connection.json` bleibt stehen |
| `azure-devops.cancel` | Laufende Prüfung des Ordners abbrechen | nur Mensch | control, nur `owner` | Ergebnis | nur der Mensch (AD5) | `azure-devops.cancel-connect` | Trifft auch die Prüfung eines anderen Fensters |
| `azure-devops.disconnect` | Verbindung trennen: Bestätigung vergessen, `connection.json` löschen | nur Mensch | control, nur `owner` | Ergebnis | nur der Mensch (AD4) | `azure-devops.disconnect` | Kein Netz. Nennt die Datei inzwischen eine andere Verbindung, bleibt sie (`changed`). Das Backlog bleibt liegen |
| `azure-devops.backlog` | Zahl der Dateien, letzter Abruf, laufender Fortschritt | lesend | see | Ergebnis | jeder mit Stufe | `azure-devops.backlog` | Das Feld `question` gibt es nur im Fenster (AD6) |
| `azure-devops.items` | Work Items aus den Dateien | lesend | see | Ergebnis | jeder mit Stufe | `azure-devops.items` | Bis zu 2000; fremder Text. Nimmt ein Team, siehe „Regeln, die heute nur die Oberfläche hält“ |
| `azure-devops.teams` | Teams des Projekts aus dem letzten Abruf | lesend | see | Ergebnis | jeder mit Stufe | `azure-devops.teams` | Aus den App-Daten. `chosen` bleibt beim Fenster (AD7) |
| `azure-devops.choose-team` | Gewähltes Team merken | fensterprivat | – | – | – | – | Ansichtsgedächtnis (E122, AD7) |
| `azure-devops.watch` | Dateien und Abruf beobachten | lesend | see | Strom (heute `azure-devops.backlog-changed`) | jeder mit Stufe | `azure-devops.watch` | Nachricht. Schweigt während eines Abrufs; dessen Fortschritt kommt vom Abruf |
| `azure-devops.unwatch` | Beobachtung beenden | Strom-Ende | – | – | – | das Abmelden vom Strom (E126) | Nachricht |
| `azure-devops.fetch` | Offene Work Items holen, als Dateien schreiben, erledigte entfernen | schreibend | control | Ergebnis, Fortschritt als Strom | jeder mit Stufe, nur über die bestätigte Verbindung (E287) | `azure-devops.fetch` | Netz über `az`, Minuten. Schreibt und löscht unter `.minimap/azure-devops/backlog/`; „zerstörend“ (E186). Von Hand geänderte Dateien überschreibt er nur nach der Antwort des Menschen im Fenster |
| `azure-devops.answer-overwrite` | Rückfrage zu von Hand geänderten Dateien beantworten | fensterprivat | – | – | – | – | Dialog (AD6) |
| `azure-devops.cancel-fetch` | Abruf des Ordners abbrechen | schreibend | control | Ergebnis | wie `azure-devops.fetch` | `azure-devops.cancel-fetch` | Gleich welches Fenster ihn begann (AD5). Schon Geschriebenes bleibt |

Das Ereignis `azure-devops.backlog-changed` ist keine Operation: Es wird das Element des Stroms.

### Pull Requests (`src/shared/contract/pull-requests.ts`), neu oder geändert

| Kennung | Zweck | Einordnung | Stufe | Antwortform | Wer darf | Operation | Bemerkung |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `pull-requests.sync` | Liste und Stand bei der Plattform holen | schreibend | control | Ergebnis | jeder mit Stufe (E124, E288) | `pullRequests.sync` | Neu als Eintrag, vorher Art von `change`. Schreibt ins Profil, bei Azure DevOps auch in Datensätze (AD9). Hält während des Abrufs keine Sperre; hat Minimap inzwischen geschrieben, `stale`. Weckt den Autopiloten |
| `pull-requests.fetch-commits` | Commits eines Pull Requests mit Git holen | schreibend | control | Ergebnis | jeder mit Stufe (AD10, E288) | `pullRequests.fetch-commits` | Netz über Git, kein Branch ändert sich. Nur wenn `origin` das Repository des Pull Requests ist |
| `pull-requests.cancel` | Eigenen Abgleich oder Abruf der Einzelheiten abbrechen | Abbruch | – | – | – | das Abbrechen des Aufrufs | Trifft nur dieses Fenster. `call` gibt es nur dafür |
| `pull-requests.inspect` (geändert) | Einzelheiten eines Pull Requests | lesend | see | Ergebnis | jeder mit Stufe; auch an Azure DevOps (E288, Folgerung); Gerät nach E200 | `pullRequests.inspect` | `local` vergleicht nur lokale Commits, ohne Plattform. `call` fällt im Katalog weg. Neu in der Antwort: `diffMissing`, `onlyLocal`, `account`, Checks mit Pflicht und Zustand |
| `pull-requests.change` (geändert) | Pull Request ändern | je Art (E124) | control; `approve`, `merge`, `fastlane` nur `owner` | Ergebnis | je Art, auch an Azure DevOps (E288) | je Art eine Operation | 19 Arten statt 20, `sync` ist eigener Eintrag. `remote`, `push`, `publish`, `merge` nennen die Kennung des Kontos (`account`). Neue Gründe `maybe-written`, `merge-pending`, `no-diff`, `too-long`, `title-too-long`, `switched-off` und die der Plattform |

Die übrigen Zeilen zu Pull Requests stehen in [a-git.md](a-git.md); was sich an ihnen ändert, nennt dort der Nachtrag zu #336.

## Vorschlag zur Teilung in Tickets

- **AZ-1 Azure DevOps lesen** (6 Einträge, 5 Operationen): `state`, `backlog`, `items`, `teams`, `watch`, `unwatch` · azure-devops/17
- **AZ-2 Azure DevOps verbinden und abrufen** (7 Einträge, 5 Operationen, davon 3 nur für den Menschen, 2 fensterprivat): `connect`, `cancel`, `disconnect`, `fetch`, `cancelFetch`, `chooseTeam`, `answerOverwrite` · azure-devops/18
- **AZ-3 Host-Dienste und eigene Ports** (keine Einträge des Vertrags) · azure-devops/19
- **Pull Requests:** `inspect` und `cancel` in git/14, `sync` und `fetchCommits` in git/20; die übrigen Arten bleiben in git/19 bis 21
