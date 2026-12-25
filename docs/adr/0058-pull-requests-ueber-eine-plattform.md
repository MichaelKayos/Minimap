# Pull Requests über eine Plattform: GitHub und Azure DevOps

24. Dezember 2026 · Angenommen am 24. Dezember 2026 durch den Nutzer, nach den Entscheidungen 26 bis 30 des Nutzers im Plan [Azure DevOps lesen](../../.scratch/azure-devops/specs/azure-devops-lesen.md). Ändert [ADR 0057](0057-azure-devops-lesen-ueber-die-az-cli.md): „Pull Requests über eine Fähigkeit“ bekommt den Umfang unten, und „GitHub gleich mit auf die Fähigkeit umbauen“ ist nicht länger verworfen. Für Work Items gilt ADR 0057 weiter, auch „nur lesend“.

**Ausgangslage.** Der PR-Dienst kennt nur GitHub: `PullRequest.github`, `GitHubClient` und rund 30 Stellen der Oberfläche. Ein zweiter Weg für Azure DevOps daneben hätte eigene Reiter, Sperren und Sonderfälle. Der Nutzer will, dass sich jeder PR gleich verhält.

**Entscheidung.**

- **Ein PR hat höchstens eine Plattform.** Das Feld `platform` mit `kind` (`github` oder `azure-devops`) ersetzt `github` im Vertrag. Der PR-Dienst und die Oberfläche kennen nur dieses Feld; der Name der Plattform steht als Wort da.
- **Ein Port für beide.** Er nennt Konto, Liste, Details, Koppeln, Kommentieren, Beschreibung holen und senden, Veröffentlichen und Merge. GitHub erfüllt ihn mit `gh` im Kern. Azure DevOps erfüllt ihn mit az in seiner Erweiterung und bietet ihn als Fähigkeit an. Was sich unterscheidet, liegt im Adapter.
- **Gelesen wird Altes, geschrieben wird vorsichtig.** Profile und Datensätze mit `github` bleiben lesbar. In einem Datensatz bleibt `github` für GitHub; Azure DevOps bekommt einen eigenen Block. Damit eine ältere Fassung einen solchen PR nicht für ungekoppelt hält und lokal mergt, steigt nur dort `schema_version` auf 4.
- **Schreiben nach Azure DevOps nur bei Pull Requests.** Eine feste Liste: PR anlegen, Beschreibung ändern, PR abschließen, Thread anlegen, Antwort anlegen, Branch mit Git pushen. Jeder Vorgang braucht die Rückfrage, die es für GitHub schon gibt, die bestätigte Verbindung und direkt davor eine Prüfung von Konto, Repository und Commit. Der lesende Port `AzureDevOps` bleibt lesend; die schreibenden Vorgänge stehen in einem eigenen Port.
- **Ein unbekannter Ausgang ist kein Fehlschlag.** Bleibt nach dem Senden die Antwort aus, sagt Minimap das. Vor jedem Schreiben liest es beim Dienst nach, ob der Text schon dasteht, wie bei GitHub; das gilt auch nach einem Neustart. Derselbe Text vom selben Konto geht deshalb im selben Thread kein zweites Mal hinaus. (Geändert am 24. Dezember 2026 durch den Nutzer; vorher sollte sich Minimap den Vorgang im Profil merken.) Beim Veröffentlichen gilt der eigene Entwurf zwischen denselben Branches beim bestätigten Commit und mit dem bestätigten Titel und Text als schon angelegt; jeder andere offene PR dort ist ein Konflikt. Beim Merge gilt der PR erst als gemergt, wenn der Dienst `completed` meldet; solange er ihn noch in der Warteschlange hat, geht kein zweiter Merge hinaus. Einen bewegten Head lehnt der Dienst ab, ein bewegtes Ziel nicht: Minimap liest dessen Spitze zuletzt vor dem Merge, und zwischen diesem Abruf und dem Merge beim Dienst bleibt ein kurzes Fenster.
- **Freier Text geht nur über eine private Datei an az.** Ein Titel oder Kommentar darf mit `@` beginnen, und az läse sonst eine lokale Datei dieses Namens.
- **Ein Merge umgeht nichts.** Er nennt den bestätigten Commit, setzt `bypassPolicy`, `deleteSourceBranch` und `transitionWorkItems` ausdrücklich auf `false` und schaltet nie „automatisch abschließen“ ein.

**Verworfen.**

- **Ein zweites Feld `azure` neben `github`:** kleinerer Umbau, aber jede Stelle müsste beide Fälle kennen.
- **Azure nur lesend in derselben Ansicht:** gleiche Reiter mit fehlenden Aktionen wären nicht gleiches Verhalten.
- **Automatische Zuordnung über Branchnamen:** GitHub koppelt ausdrücklich. Ableiten brauchte einen Zustand „ungeklärt“ und eine Merge-Sperre.

**Folgen.**

- Der Umbau berührt schreibende Wege von GitHub. Er kommt zuerst, allein und ohne sichtbare Änderung, mit den bestehenden Tests als Beleg; Abbruch, Sperre und Kennung folgen als eigener Schritt.
- Wie bei GitHub kann ein nicht gekoppelter lokaler PR lokal gemergt werden, auch wenn es in Azure DevOps einen PR zu seinem Branch gibt.
- Eine schon veröffentlichte Fassung kann einen mit Azure DevOps gekoppelten PR trotzdem lokal mergen, wenn in einem anderen Worktree noch eine ältere, ungekoppelte Kopie seines Datensatzes liegt: Sie verwirft die Kopie mit `schema_version: 4` und nimmt die ältere. Der PR in Azure DevOps bleibt dabei unverändert. Neue Fassungen lesen beide Kopien: Es gilt die im Worktree des PR-Branchs, sonst sind verschiedene Kopien ein Konflikt. Diese Grenze ist hingenommen (Nutzer, 25. Dezember 2026), weil sich veröffentlichte Fassungen nicht nachträglich ändern lassen.
- Bis zur Prüfung an einem echten Projekt ist kein Schreibvorgang am Dienst belegt. Der Pull Request wird vorher nicht gemergt.

Nachtrag vom 25. Dezember 2026: Regelmäßiges Lesen ([ADR 0050](0050-github-regelmaessig-lesen-nur-fuer-autopiloten.md)), Anspruch eines Rechners ([ADR 0052](0052-ein-rechner-beansprucht-einen-pull-request.md)) und Fastlane stehen nicht in `PullRequestPlatform`, sondern nur in `GitHubClient`. An einem Pull Request bei Azure DevOps fehlen Schalter und Anzeige dafür.

Nachtrag vom 25. Dezember 2026, Entscheidung des Nutzers: Der Abgleich schreibt bei Azure DevOps den Datensatz, wenn er einen Merge zuerst sieht: Zustand und Zeit laut Dienst, sonst nichts. Bei GitHub bleibt das bei `sync-prs`. Geschrieben wird in den Worktree des PR-Branchs. Gibt es keinen, nur in die einzige Kopie: Liegt der Datensatz gleich in mehreren Worktrees, machte eine allein geänderte daraus einen Konflikt. Dann steht der Merge nur im Profil, und der nächste Abgleich versucht es wieder.
