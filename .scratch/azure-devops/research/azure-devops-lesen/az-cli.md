# Was die az CLI für Azure DevOps liefert

Stand 23.12.2026 · az 2.85.0, Erweiterung `azure-devops` 1.0.3 unter Windows 11 · Quellen: Microsoft Learn, Quelltext von [azure-cli](https://github.com/Azure/azure-cli) (Tag `azure-cli-2.85.0`) und [azure-devops-cli-extension](https://github.com/Azure/azure-devops-cli-extension). Nichts davon wurde an einer echten Organisation geprüft. „Gemessen“ heißt: lokal ohne Zugriff auf eine Organisation.

## Starten

- Windows: `az.cmd` ohne Shell endet mit `EINVAL` (gemessen). `python.exe` neben `wbin` mit `-IBm azure.cli` funktioniert (gemessen). Über Pipes schreibt dieses Python cp1252, und az verwirft bei nicht darstellbaren Zeichen alle Nicht-ASCII-Zeichen; `-X utf8` behebt es, `PYTHONUTF8` wirkt wegen `-I` nicht (gemessen).
- macOS und Linux: `az` ist ein Skript mit Shebang und direkt startbar. Orte: `/opt/homebrew/bin/az`, `/usr/local/bin/az` (Intel-Präfix unbelegt), `/usr/bin/az`, `~/bin/az` (Installationsskript).
- Dauer: `az version` 2,5 bis 4,3 s, erster Befehl der Erweiterung 27,5 s (gemessen).
- **Selbstinstallation:** Ohne Terminal installiert az eine fehlende Erweiterung ungefragt (`core/extension/dynamic_install.py`). `AZURE_EXTENSION_USE_DYNAMIC_INSTALL=no` in der Umgebung des Prozesses verhindert es.
- Weitere Variablen: `AZURE_CORE_COLLECT_TELEMETRY=no`, `AZURE_CORE_ONLY_SHOW_ERRORS=yes`, `AZURE_CORE_NO_COLOR=yes`, `AZURE_CORE_SURVEY_MESSAGE=no`. Anmeldung und Konfiguration liegen unter `AZURE_CONFIG_DIR`, sonst `~/.azure`.
- Ohne `--org`, `--project` und `--detect false` greifen Git-Remote oder Vorgaben des Nutzers.

## Work Items

- `az boards query` kappt bei etwa 1000 Einträgen ohne Warnung und verliert das Format der Beschreibung. Kein Treffer ergibt leeres stdout statt `[]`.
- Besser: `az devops invoke --area wit --resource wiql` (POST, nur IDs), dann `--resource workItemsBatch` (POST, höchstens 200 IDs, [Doku](https://learn.microsoft.com/en-us/rest/api/azure/devops/wit/work-items/get-work-items-batch?view=azure-devops-rest-7.1)). Beide POST lesen nur. Der Body geht nur über `--in-file`, also eine Datei.
- WIQL liefert höchstens 20.000 Einträge und schneidet ohne Fehler ab ([Limits](https://learn.microsoft.com/en-us/azure/devops/organizations/settings/work/object-limits)). Blättern mit `[System.Id] > <letzte> ORDER BY [System.Id]` und `$top`.
- „Offen“ steht in der Zustandskategorie je Typ (`Proposed`, `InProgress`, `Resolved`, `Completed`, `Removed`), Ressource `workItemTypes`, Feld `states[].category`. WIQL kennt keinen Filter dafür; Zustände mit `Completed` und `Removed` je Typ ausschließen.
- Felder sind HTML, seit Juli 2025 je Work Item und Feld auch Markdown ([Ankündigung](https://devblogs.microsoft.com/devops/markdown-support-arrives-for-work-items/)). Das Format steht in `multilineFieldsFormat` neben `fields`; fehlt es, gilt HTML (Annahme).

## Pull Requests

- Felder: `pullRequestId`, `title`, `description`, `status` (`active`, `abandoned`, `completed`, `notSet`), `isDraft`, `sourceRefName`, `targetRefName`, `lastMergeSourceCommit.commitId`, `lastMergeTargetCommit.commitId`, `lastMergeCommit.commitId`, `createdBy`, `reviewers[].vote` (10, 5, 0, -5, -10), `mergeStatus`, `repository`.
- `az repos pr list` ohne `--repository` listet projektweit und kürzt die Beschreibung auf 400 Zeichen. Den ganzen Text gibt `az repos pr show`. Vorgabe und Höchstwert von `--top` sind unbekannt, also immer setzen und mit `--skip` blättern.
- Adresse: `{org}/{projekt}/_git/{repo}/pullrequest/{id}`, Teile kodiert.
- Threads: `invoke --area git --resource pullRequestThreads`; `commentType: system` ausfiltern.

## CI und Status

- Policies: `az repos pr policy list --id`, `status` ist `queued`, `running`, `approved`, `rejected`, `notApplicable` oder `broken`, `configuration.isBlocking` nennt die Pflicht. Bezug zum Build über `context.buildId` (als intern bezeichnet, also optional).
- Läufe: `az pipelines runs list --branch refs/pull/<id>/merge`, `status` (`inProgress`, `completed`, `cancelling`, `postponed`, `notStarted`, `none`) und `result` (`succeeded`, `partiallySucceeded`, `failed`, `canceled`, `none`). `sourceVersion` ist der Merge-Commit, nicht der Quell-Commit.
- Externe Status: `invoke --area git --resource pullRequestStatuses`.

## Fehler

- Fast alles endet mit Exit-Code 1. Fehlende Erweiterung: Exit 2, aber ebenso falsche Argumente; sicher ist `az version` mit `extensions["azure-devops"]`.
- Nicht angemeldet: fester englischer Text aus dem Client. Servermeldungen tragen Codes (`TF200016` Projekt fehlt, `TF401232` fehlt oder kein Recht).
- „Kein Recht“ und „nicht gefunden“ sind nicht zuverlässig trennbar.
- `az account show` taugt nicht als Probe: Ein persönliches Zugriffstoken in `az devops` genügt auch.

## Adressen von Repositories

`https://dev.azure.com/{org}/{projekt}/_git/{repo}` (oft mit `{org}@`), `https://{org}.visualstudio.com/{projekt}/_git/{repo}`, `git@ssh.dev.azure.com:v3/{org}/{projekt}/{repo}`, `{org}@vs-ssh.visualstudio.com:v3/…`. Teile dekodieren, ohne Groß- und Kleinschreibung vergleichen.

## Am echten Dienst zu klären

`multilineFieldsFormat` im Batch zusammen mit `fields`, `System.Parent` als Feld im Batch, Grenzen von `--top`, Meldungen bei fehlenden Rechten, Form von `context` in echten Policies.

## Nachtrag 23.12.2026

- az ersetzt Argumente, die mit `@` beginnen, durch den Inhalt der Datei, auch hinter `=` (`_expand_file_prefixed_files` in `azure.cli.core.commands`; lokal nachgestellt, ohne Aufruf an einen Dienst).
- Am echten Dienst zu klären: Lässt eine Abfrage Work Items ohne Leserecht still weg? Liefert `workitemsbatch` mit `errorPolicy: omit` für sie nichts? Kommt `multilineFieldsFormat` im Batch der Version 7.1 mit? Welche Formen der Adresse nutzt `origin`, wenn Projekt und Repository gleich heißen?

## Schreiben an Pull Requests (24.12.2026)

Quellen: Quelltext der installierten Erweiterung 1.0.3 („Quelltext“) und Microsoft Learn, REST 7.1. Nichts davon ist an einem Dienst ausgeführt.

- `az devops invoke` kann `GET`, `POST`, `PATCH`, `PUT` und `DELETE` (`dev/team/arguments.py`). `--in-file` muss JSON enthalten. Freier Text gehört nur dorthin, wegen `@` am Anfang.
- **Anlegen:** `POST …/pullrequests` mit `sourceRefName`, `targetRefName`, `title`, `description`, `isDraft` ([Doku](https://learn.microsoft.com/en-us/rest/api/azure/devops/git/pull-requests/create?view=azure-devops-rest-7.1)). Pflichtfelder nennt die Doku nicht.
- **Ändern:** `PATCH …/pullrequests/{id}`, Beschreibung bis 4000 Zeichen ([Doku](https://learn.microsoft.com/en-us/rest/api/azure/devops/git/pull-requests/update?view=azure-devops-rest-7.1)).
- **Abschließen:** `status: completed` mit `lastMergeSourceCommit` und `completionOptions` (Quelltext, `update_pull_request`). Ob der Dienst einen veralteten `lastMergeSourceCommit` ablehnt, ist nicht dokumentiert. `mergeStrategy`: `noFastForward` (Vorgabe), `squash`, `rebase`, `rebaseMerge`. Die Vorgaben von `bypassPolicy`, `deleteSourceBranch` und `transitionWorkItems` nennt die Doku nicht, also immer setzen. `mergeStatus: queued` deutet auf einen Abschluss im Hintergrund.
- **Threads:** `POST …/threads` mit `comments` und `status`; Antwort `POST …/threads/{id}/comments` mit `content` und `parentCommentId` ([Doku](https://learn.microsoft.com/en-us/rest/api/azure/devops/git/pull-request-thread-comments/create?view=azure-devops-rest-7.1)). Eine Höchstlänge ist nicht genannt.
- **Konto:** Die Erweiterung liest `connectionData`, Feld `authenticated_user` (Quelltext, `get_connection_data`). Ob `invoke` diese Ressource findet, ist offen; davon hängen die Kontoprüfung und „Meine“ ab.
- **Labels:** Der PR hat ein Feld `labels`; eigene Aufrufe gibt es im SDK (`create_pull_request_label`).

Am echten Dienst zu klären: Konto über `invoke`, Ablehnung eines veralteten Commits, Dauer und Zustände des Abschlusses, Fehlertexte bei abgelehnter Policy.

## Antworten vom echten Dienst (25.12.2026)

Gelesen an einem privaten Testprojekt mit `az rest` und REST 7.1, unter Windows.

- **Work Items im Batch:** `multilineFieldsFormat` kommt zusammen mit `fields` und ist bei HTML-Feldern ein leeres Objekt. `System.Parent` kommt als Zahl und fehlt ohne übergeordnetes Work Item. Ein Feld mit Markdown gab es dort nicht.
- **Fehlendes Work Item:** `errorPolicy: omit` lässt es still weg, `fail` lehnt den ganzen Aufruf mit `TF401232` ab („does not exist, or you do not have permissions“).
- **Grenze von `$top` bei Pull Requests:** 1000, 1001 und 5000 nimmt der Dienst ohne Fehler an. Ob er kürzt, zeigen 7 PRs nicht; Minimap blättert mit festen Seiten.
- **`context` einer Policy:** bei „Minimum number of reviewers“ fehlt es. Die Form bei einer Build-Policy ist nicht gesehen.
- **Adressen:** Bei gleichem Namen von Projekt und Repository nennt der Dienst für `origin` die lange Form `https://{org}@dev.azure.com/{org}/{projekt}/_git/{repo}` und `git@ssh.dev.azure.com:v3/{org}/{projekt}/{repo}`.
- **Konto:** `az rest` auf `connectionData` nennt es (Entscheidung 34).
- **Merge:** Einen veralteten Commit lehnt der Dienst mit `GitPullRequestStaleException` ab, eine fehlende Pflicht-Freigabe mit `GitPullRequestUpdateRejectedByPolicyException`. Angenommen antwortet er mit `active` und `queued`, `completed` folgt beim Nachlesen.
- **Teams:** `az devops team list --project` nennt nur die Teams des Projekts. `az devops invoke` mit `core`/`teams` ignoriert `projectId` und nennt die der ganzen Organisation. `work`/`teamfieldvalues` liefert Bereiche mit vollem Pfad und `includeChildren`, `work`/`teamsettings` die Backlog-Iteration ohne das Projekt davor (`""` oder `\Iteration 1`); beide nehmen die Kennung des Teams. Je Aufruf rund 5 s, drei Teams mit zwei Aufrufen zugleich 15 s.
- **Namen von Teams** dürfen Umlaute und Leerzeichen enthalten, aber kein `&`, `/` oder `\`.

Weiter offen: Verhalten ohne Leserecht (die Prüfung lief mit einem Konto mit vollen Rechten), Markdown-Felder, Build-Policy.
