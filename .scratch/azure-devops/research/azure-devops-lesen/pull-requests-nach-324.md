# Azure-PRs lesen: Entwurf gegen den Stand nach #324

> Seit Entscheidung 26 (24.12.2026) gelten die Abschnitte 3, 5 und 6 und die Spalten „Weg“ in Abschnitt 4 nicht mehr: PRs beider Dienste nutzen denselben Teil ([ADR 0058](../../../../docs/adr/0058-pull-requests-ueber-eine-plattform.md)). Die genannten Codestellen bleiben als Fundliste für den Umbau gültig.

Vorarbeit zu den Tickets 06 und 07. Die Fragen in Abschnitt 6 entscheidet der Nutzer; was entschieden ist, steht im Plan.

**Ergebnis:** Der Ansatz trägt (Fähigkeit, eigener Schlüssel im Profil, abgeleitete Zuordnung). Vor Ticket 06 sind aber fünf Dinge zu klären: Abbrechen, Projektsperre, Zuordnung und Klassifikation im Hauptprozess, Vertrag für Checks und Diff, Verhalten bei abgeschalteter Erweiterung.

Nur gelesen, nichts ausgeführt. Aussagen über das Verhalten von az stammen aus dem Dossier und sind an keinem echten Dienst geprüft (Entscheidung 9).

Pfade relativ zum Repository, Stand `0539658d2`, 23.12.2026. Kürzel:
- `PR/` = `src/renderer/src/components/pull-requests/`
- `GC/` = `src/renderer/src/components/github-center/`
- `HP/` = `src/main/pull-requests/`
- `Plan` = `.scratch/azure-devops/specs/azure-devops-lesen.md`

Der #324-Abschnitt beschreibt den gemergten Code: Zwischen `a31a62090` und HEAD gibt es in PR-Dienst, PR-Oberfläche, GitHub-Adapter und Kontrollzentrum keinen Unterschied (`git diff`). Die Lücken stecken vor allem in den Abschnitten „Pull Requests“ und „Merge-Schutz“.

## 1. Was nicht mehr stimmt oder nicht aufgeht

| Aussage | Was der Code tut |
|---|---|
| Slot `status` in `PrDetail` für Policies nutzen (Plan:76) | Der Slot existiert (`PR/PrDetail.vue:38`), gefüllt wird er nur vom GitHub-Kontrollzentrum (`GC/GitHubControlCenter.vue:82-96`). Die PR-Seite füllt ihn nicht (`PR/PullRequestsPage.vue:34`). Der abgenommene Clickdummy zeigt Checks im Reiter „Übersicht“ (`AzurePrDetail.vue:69-81`). |
| Läufe über „eigene lesende Anfrage der Erweiterung“ (Plan:79) | Widerspricht Plan:63 (Fähigkeit mit `list` und `inspect`, nur vom PR-Dienst gerufen). Empfehlung: über den PR-Vertrag. |
| Abrufe abbrechbar (A10, Plan:69) über die Fähigkeit | Methoden einer Fähigkeit nehmen nur eine Eingabe nach Schema, kein `AbortSignal` (`src/shared/capabilities/define.ts:21-39`, `67-72`). Es braucht eine eigene Methode `cancel`. Vorbild: `src/main/azure-devops/folder-tasks.ts:32-60`. |
| az läuft außerhalb von `busy` (Plan:66) | Geht nicht als weitere `PrAction`. `change` hält die Sperre über den ganzen entfernten Aufruf (`HP/index.ts:143-150`, `284-295`, `406-407`). Auch `list` und `inspect` antworten dann `busy` (`:143`). Im Fenster sperrt `saving` alles Weitere (`src/renderer/src/stores/pull-requests.ts:58`, `74-75`). Nötig ist eine eigene Route. |
| Ist die Erweiterung aus, verhält sich die PR-Ansicht wie ohne sie (Plan:72, Ticket 06:33) | Der gespeicherte Azure-Stand bliebe wirksam. Autopilot, Aufräumschutz und PR-Automation bauen eigene Dienste und wissen nicht, ob die Erweiterung läuft (`src/main/app/autopilot-parts.ts:50`, `src/main/app/pr-removal.ts:71`, `src/main/ipc/routes/pr-automation.ts:9`). Trennen löscht nur Bestätigung und Datei (`src/main/azure-devops/service.ts:121-130`). |
| Abgeschlossener PR passt nur bei gleichem Quell-Commit (Plan:68) | `read()` kennt keine Branchspitzen (`HP/index.ts:114-132`). `git.workflow.tip` gibt es (`HP/dependencies.ts:11`); nur für Kandidaten aufrufen. |
| „Zu lesen sind auch Kurzform und DefaultCollection“ (Plan:84) | Schon gebaut (`src/shared/azure-devops/origin.ts:29-46`). Es fehlt: „Azure-Host, aber nicht lesbar“ ist nicht von „kein Azure“ zu trennen, beides ist `undefined` (`:57-59`). |
| Diff „nicht verfügbar“ ausdrücklich (Plan:69) | `diff` ist Pflichttext (`src/shared/pull-requests.ts:103`), leer erscheint als „kein Diff“ (`PR/PrChanges.vue:17`, `PR/PrEvidence.vue:15`). Der Vergleich löst nur lokale Branches auf, keine Commits (`src/main/adapters/git-cli/pr-local.ts:26-29`, `64-71`). |
| Fünf zusätzliche `prReasons` (Plan:70) | Der gebaute Port hat acht Gründe, auch `cancelled`, `too-many` und `unavailable` (`src/shared/azure-devops/reasons.ts:2-11`). `prReasons` kennt davon nur `unavailable` (`src/shared/pull-requests.ts:9-22`). |
| `signals` anbieterneutral machen (Plan:77) | Leser sind nur GitHub- und Git-Kontrollzentrum (`src/renderer/src/pull-requests/attention.ts:10-15`, `src/renderer/src/git-bar/center-health.ts:25-26`), die PR-Liste nicht. Bleibt Azure dort draußen, hat der Umbau keinen Nutzer: streichen. |
| `project-graph.ts` ändern (Plan:86) | Unnötig: Die Karte liest nur lokale Datensätze (`src/main/ipc/routes/project-map.ts:45`, `57`). |
| `PrList` (Suche) und Zustand in `PrListItem` ändern (Plan:87) | Beides liegt seit #324 zentral in `src/renderer/src/pull-requests/list.ts:55-65`. In `PR/PrListItem.vue:30` bleibt der Autor. |
| Zeilenangabe `pr-remote.ts (210)` (Plan:86) | Jetzt `src/main/adapters/github-cli/pr-remote.ts:215`. |

**In der Liste des Plans fehlen:**
- `attention.ts:21`, `center-health.ts:24-26` und `49`
- `GC/GithubOverview.vue:18-23`, `GC/GithubStacks.vue:12`, `stackOrder` (`src/shared/pr-dependencies.ts:67`)
- `src/renderer/src/components/git-review/GitCenterRequests.vue:21`
- `PR/PrCheckoutChoice.vue:21`, `PR/PrHeading.vue:21-27`
- `src/renderer/src/components/harness-details/RunLinks.vue:34`

**ADR 0057** bleibt gültig, mit zwei Ergänzungen:
- Bisher liest kein Haupt-Teil einer Erweiterung eine Fähigkeit; das tut nur der Kern (etwa `src/main/ipc/routes/all.ts:269`). `RouteDependencies` hat das Feld (`src/main/ipc/routes/route-dependencies.ts:210`), `PullRequestsCore` nicht (`src/main/ipc/plugins/pull-requests/index.ts:18-29`). Dazu käme ein Eintrag in `tests/lint/core-glieder-erlaubt.ts`.
- „Entfernen, ohne die PR-Erweiterung zu ändern“ hält, wenn PR-Code nur `src/shared/azure-devops/` nutzt. Der Ordner steht nicht auf der Entfernliste (`scripts/quality/plugin-removal.json:680-703`).

**Ticket 06:31** (Kontrollzentrum zeigt keine Azure-PRs) wäre ohne Eingriff verletzt: Die Warteschlange steht auf `all` (`GC/GitHubControlCenter.vue:25`), und „Lokal“ zählt alles ohne `github` (`list.ts:44`, `GC/GithubOverview.vue:13-18`).

**„Checks“** meint heute schon drei Dinge: Ticket-Workflows (`PR/PrChecks.vue`), GitHub-CI als Textzeilen mit Boolean (`src/shared/pull-requests.ts:107-110`) und Actions-Läufe (`GC/GithubRuns.vue`). Ein Boolean kann „unbekannt“ und „keine Pflicht-Policies“ (Ticket 07:21, 29) nicht ausdrücken. Azure braucht einen eigenen Typ.

## 2. Aufbau heute

**Daten.** Datensätze aus `.minimap/pull-requests/` (`HP/files.ts:78-88`) und die GitHub-Liste aus dem Profil (`HP/state.ts:25`) werden über `repository#nummer` vereint (`HP/state.ts:87-89`, `139-161`). Persönliches liegt je ID daneben (`:26-38`).

| Teil | Quelle | Bindung |
|---|---|---|
| Übersicht `PR/PrList.vue:36-51` | Store-Snapshot | neutral, Filter teils GitHub (`list.ts:38-46`) |
| Kopf der Seite `PR/PrHeading.vue:19-27` | `syncedAt` | „GitHub abgleichen“, Link zum GitHub-Zentrum |
| Zeile `PR/PrListItem.vue:29-32`, `82` | Snapshot | `#Nummer`, Autor und Zustand aus GitHub; Autopilot nur lokal |
| Detailkopf `PR/PrDetailHeading.vue:39-52` | Snapshot | Repository aus GitHub, sonst „Unveröffentlicht“; Stufe persönlich |
| Übersicht-Reiter `PR/PrOverview.vue:19-33` | Snapshot, Inspektion | Abhängigkeiten nur lokal; Aktionen für GitHub oder lokal |
| Entwicklung `PR/PrDevelopment.vue:22-33` | Worktree, Tickets, Autopilot | lokaler Datensatz |
| Änderungen `PR/PrChanges.vue:12-19` | Inspektion | neutral |
| Diskussion `PR/PrRemote.vue`, `PR/PrReview.vue:78-94` | Inspektion, lokale Befunde | oben GitHub, unten lokal |
| Review `PR/PrReview.vue:69-77`, `103`, `PR/PrEvidence.vue` | Ticketkriterien, Befunde, CI | gemischt; „GitHub-Prüfungen“ nur bei `github` (`PR/PrReviewSummary.vue:24`) |
| Historie `PR/PrDetail.vue:59`, `PR/PrHistory.vue` | Sessions, Zuordnungen, Freigabe | lokal |
| GitHub-Checks und Läufe | Slot im GitHub-Zentrum | nur dort |

Die sechs Reiter sind fest (`PR/PrDetail.vue:20`). Unter jedem offenen PR steht der Composer (`:63`).

## 3. Einbaustelle mit der kleinsten Änderung

1. **Fähigkeit** `pull-request-source` mit `list`, `inspect` und `cancel` (`src/shared/capabilities/names.ts:9-60`, `index.ts`).
2. **PR-Vertrag:** drei neue Anfragen (Azure abgleichen, Checks abrufen, abbrechen) in `src/shared/contract/pull-requests.ts:16-39` und `src/renderer/src/pull-requests/client.ts:7-14`. az läuft ohne Sperre, nur das Übernehmen geht durch `using(…, true)`.
3. **Speicher:** optionaler Schlüssel `azure` neben `remote` (`HP/state.ts:5-39`). Er muss optional sein, sonst scheitert das Lesen alter Zustände (`:59-60`).
4. **Zusammenführen und Einordnen** in `read()` (`HP/index.ts:114-132`), nicht im Fenster: Das Fenster kennt `origin` nicht. Der Snapshot liefert je PR „lokal, GitHub, Azure, ungeklärt“. Die übrigen Dienste bekommen es so mit.
5. **Inspektion** eines Azure-PRs vor `remote.inspect` abzweigen (`HP/index.ts:401`).

**Typen, die GitHub voraussetzen:** `githubSchema` (`src/shared/pull-requests.ts:33-42`), `prRemoteSchema` (`src/shared/pr-remote.ts:3-26`), `workflowRequest` (`src/shared/pr-actions.ts:4-14`), `Node.github` (`src/shared/pr-dependencies.ts:11-17`), `GitHubClient`.

**Wo Verwechslung droht:**
- **`remote` mitbenutzen:** Alle PRs ohne `github` fielen auf den Schlüssel `undefined`, nur der letzte bliebe (`HP/state.ts:88`, `140`).
- **`joinIdentity` wiederverwenden:** Es löscht die persönlichen Daten der zweiten ID (`HP/state.ts:117`). Bei einer abgeleiteten, wechselnden Zuordnung gingen Befunde verloren.
- **Gleicher Branchname in fremden Repositories:** blockiert Anlegen (`HP/index.ts:373-374`), Aufräumen (`src/main/app/pr-removal.ts:11-16`) und Arbeitskopie-Auswahl (`PR/PrCheckoutChoice.vue:21`). Er macht Stapel mehrdeutig (`list.ts:26-27`, `pr-dependencies.ts:20-27`) und erscheint falsch im Git-Zentrum (`GitCenterRequests.vue:21`).
- **Autor als `assignees` speichern:** Er träfe den Filter „Meine“ (`list.ts:41`) und die Auswahl in `PR/PrFilters.vue:29`.
- **Lokaler Merge:** Bei Azure-`origin` sind Push, Veröffentlichen und Koppeln schon heute blockiert (`pr-local.ts:11-20`, `pr-git.ts:88-90`, `pr-interact.ts:35-36`). Der lokale Merge prüft `origin` nicht (`pr-git.ts:75`). Er ist die eigentliche Lücke, dazu `integrated`, neue Basis und `approve`.

## 4. Aktionen

„Ohne Datensatz“ = nur in Azure. „Zugeordnet/ungeklärt“ = lokaler PR mit erkanntem oder unklarem Azure-PR. „Weg“ heißt: in der Oberfläche ausblenden **und** im Hauptprozess ablehnen. „Bleibt lokal“ heißt: Es ändert nur Daten in Minimap.

| Aktion | Ort | Ohne Datensatz | Zugeordnet/ungeklärt |
|---|---|---|---|
| Öffnen, `inspect` | `HP/index.ts:396-405` | anpassen: heute `invalid` (`pr-git.ts:58-59`, `122`) | verfügbar, lokaler Vergleich |
| `favorite`, `favorite-order`, `rank` | `HP/index.ts:275-294`, `HP/notes.ts:14` | verfügbar | verfügbar |
| `stage` | `HP/index.ts:92`, `PR/PrDetailHeading.vue:39-45` | bleibt lokal | bleibt lokal |
| `assign` | `HP/index.ts:93-95`, `PR/PrAssignment.vue:37` | bleibt lokal | bleibt lokal |
| `note`, `reply`, `resolve` | `HP/notes.ts:20-48` | bleibt lokal, braucht Head (`PR/PrFinding.vue:102`) | bleibt lokal |
| `edit` | `PR/PrDescription.vue:45` | weg, heute schon abgelehnt (`HP/index.ts:236`) | anpassen: ändert nur den Datensatz, das sagen |
| `schedule`, Autopilot-Optionen, -Vorschau und -Start | `HP/index.ts:60`, `PR/PrDevelopment.vue:32-33` | weg; `PrAutomation` erscheint heute bei jedem offenen PR | verfügbar |
| `link-session`, Übergabe an eine andere Session | `HP/notes.ts:10`, `PR/PrSessionHistory.vue:30-39` | weg | verfügbar |
| `dependencies`: Blocker | `HP/dependencies.ts:23`, `28` | weg, heute schon abgelehnt | bleibt lokal |
| `dependencies`: neue Basis | `HP/dependencies.ts:9`, `PR/PrDependencies.vue:68` | weg | weg; ginge heute durch |
| `approve` | `HP/index.ts:180-194`, `PR/PrApproval.vue:26` | weg | weg; ginge heute durch |
| `integrated` | `HP/index.ts:226-234`, `PR/PrExternalMerge.vue:27` | weg | weg; ginge heute durch |
| `merge` | `pr-git.ts:75`, `79`, `PR/PrIntegration.vue:20` | weg, Knopf erscheint heute | weg; **lokaler Merge ginge heute durch** |
| `push`, `publish` | `pr-git.ts:93-94` | weg | weg |
| `remote`: `pair`, `unpair`, `comment`, `pull`, `push` | `HP/index.ts:215-225`, `PR/PrRemote.vue:94-121` | weg | weg; heute steht dort nur „offline“ |
| Actions-Läufe (`workflows`) | `GC/GithubRuns.vue` | weg | weg |
| `sync` (GitHub) | `PR/PrHeading.vue:25` | unverändert, daneben „Azure DevOps abgleichen“ | ebenso |
| Neuer PR | `HP/index.ts:369-374` | fremde Repositories nicht mitzählen | ebenso |
| Prüfauftrag vorbereiten, nächster Schritt | `PR/PrReview.vue:95-103`, `PR/PrNextStep.vue:62` | weg, es gibt keinen Empfänger | verfügbar |
| Composer | `PR/PrComposer.vue:36`, `133-134` | ausblenden, heute steht „nicht verfügbar“ | verfügbar mit Worktree |
| Agenten-Review ohne Checkout | `PR/PrRemoteComposer.vue`, `src/renderer/src/stores/pr-drafts.ts:232` | weg (verlangt `github`) | entfällt |
| In Azure DevOps öffnen, Checks abrufen | neu | verfügbar | zugeordnet: verfügbar; ungeklärt: Kandidaten zeigen |

Stufe, Arbeitsstand, Stern und Befunde speichert der Hauptprozess für PRs ohne Datensatz schon über `personal` (`HP/state.ts:91-103`, `134-136`). Die Sorge „meldet Erfolg, speichert nichts“ trifft diese Aktionen nicht.

## 5. Detailansicht aus rein gelesenen Daten (ohne Datensatz)

| Abschnitt | Zeigbar | Leer |
|---|---|---|
| Kopf | `!Nummer`, Titel, Zustand, Branches, Repository, Autor, Link | Stufe und Zuweisung, bis lokal gesetzt |
| Übersicht | Beschreibung, Checks (Policies, Läufe, externe Status) | Blocker, Abhängigkeiten, Aktionen |
| Entwicklung | nichts | Worktree, Tickets, Autopilot |
| Änderungen | Commits und Diff, wenn beide Commits lokal liegen | sonst „nicht verfügbar“; bei fremden Repositories der Normalfall |
| Diskussion | Threads wären lesbar (`az-cli.md:27`), sind im Plan aber nicht vorgesehen | ohne Zusatzabruf leer |
| Review | lokale Befunde; Stimmen der Reviewer sind lesbar (`az-cli.md:24`), aber nicht geplant | Prüfplan (keine Tickets), Freigabe |
| Historie | nichts aus Azure | Sessions, Zuordnungen, Freigabe |

Die Liste kürzt Beschreibungen auf 400 Zeichen, den vollen Text gibt nur ein Einzelabruf (`az-cli.md:25`). Der Plan nennt das nicht.

## 6. Offene Produktentscheidungen

1. **Welche Reiter hat ein PR, den es nur in Azure gibt?** (Entscheidung 17) Empfehlung: Übersicht, Änderungen, Review. Entwicklung, Diskussion und Historie entfallen, sie wären leer. Ein zugeordneter lokaler PR behält alle sechs, die Diskussion ohne GitHub-Teil.
2. **Wo stehen die Checks?** Empfehlung: in der Übersicht, wie im abgenommenen Clickdummy. Über den Reitern schöben drei Listen die Navigation nach unten. Plan:76 anpassen.
3. **Darf man an einem Azure-PR lokale Daten führen** (Stern, Rang, Stufe, Arbeitsstand, Befunde)? Empfehlung: ja, als lokal benannt. Es verhält sich wie bei einem GitHub-PR ohne Datensatz und schreibt nichts nach Azure.
4. **Sperrt „ungeklärt“ den lokalen Merge?** Nach Plan:84-85 verlieren in einem verbundenen Ordner alle lokalen PRs Freigabe und lokalen Merge, bis die Azure-Liste einmal geladen ist. Empfehlung: ja, mit Grund und Knopf „Azure DevOps abgleichen“ daneben. Ein falscher Merge ist schwerer zu beheben als ein zusätzlicher Klick. Bei abgeschalteter Erweiterung gilt die Sperre nicht (Plan:72); das sollte der Nutzer bewusst bestätigen.
5. **Wann kommt die volle Beschreibung?** Empfehlung: derselbe Klick wie bei den Checks, der Knopf heißt dann „Details abrufen“. Bis dahin steht die gekürzte Fassung als gekürzt da. Ein Abruf je PR beim Abgleich dauerte zu lange (Aufrufe kosten Sekunden, `az-cli.md:12`).
6. **Zählen Azure-PRs im Git-Kontrollzentrum mit?** Für das GitHub-Zentrum ist „nein“ entschieden (Ticket 06:31), für das Git-Zentrum offen (`center-health.ts:17-26`, `GitCenterRequests.vue:21`). Empfehlung: nur PRs des Repositorys aus `origin` in der Liste zeigen, bei „CI rot“ nicht mitzählen. Der Azure-Stand kennt CI erst nach einem Abruf je PR, eine Zahl wäre unvollständig.
