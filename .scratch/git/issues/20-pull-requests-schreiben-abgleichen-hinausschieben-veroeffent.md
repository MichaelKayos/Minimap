# 20: Pull Requests schreiben: abgleichen, hinausschieben, veröffentlichen und CI neu starten

**What to build:** Ein Aufrufer mit `control` gleicht die Pull Requests mit ihrer Plattform (GitHub oder Azure DevOps) ab, holt Commits, schiebt den Branch eines Pull Requests hinaus, veröffentlicht ihn, koppelt ihn mit einem Pull Request auf der Plattform, kommentiert dort und startet CI-Läufe neu, ohne Fenster.

**Type:** task

**Blocked by:** agenten-zugriff/54, workflow-board/68, 19

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 9 · Entscheidungen 76, 116, 124, 143, 146, 97, 107, 288

**Anforderungen:** A2, A4, A11

Einträge (4): `pullRequests.change`, `pullRequests.workflows` und seit Pull Request #336 `pullRequests.sync` und `pullRequests.fetchCommits` ([Tabelle zu #336](../../architecture/research/einordnung/c-azure-devops.md)). Einordnung je Eintrag: [Tabelle](../../architecture/research/einordnung/a-git.md), Gruppe G5. Präfix der Operationen: `pullRequests.*` (E146). Nach E124 gehen `push`, `publish` und die übrigen Arten mit `control`; ein Feld `confirmed` nennt der Plan für sie nicht.

**Entschieden (AD2 und AD12, E288):** An einem Pull Request bei Azure DevOps darf ein Agent mit `control` dasselbe wie bei GitHub, nur über die Verbindung, die der Mensch auf diesem Rechner bestätigt hat. Genehmigen und Mergen bleiben beim Menschen (21). Die Git-Operationen aus 16 schieben mit `control` und `confirmed: true` auch dorthin (E116); daran ändert sich nichts.

**Wartet auf:** Pull Request #333 (Autopiloten) in `main` (E143; #358 ist seit dem 24. Dezember in `main`)

## Abnahmekriterien

- [ ] Jeder Eintrag der Gruppe ist eine Operation des Katalogs mit Wirkung, Stufe und Antwortform aus der Tabelle, oder er fällt auf die dort genannte Operation. Die Route des Fensters ruft denselben Handler durch das Tor; die CLI liefert gegen einen Kern ohne Fenster dasselbe Ergebnis.
  - Prüfung: standard · Test je Operation: ein Handler, Fenster und CLI, gleiche Antwort · manual
- [ ] Vor dem Bau ist je Eintrag am Dienst bestätigt, dass Einordnung und Stufe der Tabelle stimmen. Jede Abweichung steht mit Grund unter `## Comments`, und die Tabelle ist nachgeführt.
  - Prüfung: critical · Kommentar im Ticket; geänderte Zeilen der Tabelle im Diff · manual
- [ ] Jede Operation nimmt die Umgebung vom Aufrufer oder als Argument (agenten-zugriff/54), läuft ohne Fenster und berührt nur Daten dieses Ordners.
  - Prüfung: critical · Test im Zusammenbau ohne Fenster und mit zwei Ordnern · manual
- [ ] Jede Operation verlangt `control` im Ordner der Wirkung; ein Fehler antwortet mit einem geschlossenen Grund, und nichts bleibt halb geschrieben.
  - Prüfung: critical · Test je Art von Aufrufer; Test mit einem Abbruch mitten im Schreiben · manual
- [ ] Hier werden Operationen (E124): `sync` (seit Pull Request #336 der eigene Eintrag `pullRequests.sync`), von `pullRequests.change` `push`, `publish` und `remote` je `op` (`pair`, `unpair`, `comment`, `pull`, `push`), dazu `pullRequests.fetchCommits`; von `pullRequests.workflows` die `op` `rerun` und `failed`.
  - Prüfung: standard · Test je Art gegen ein GitHub aus `tests/fakes/`, `sync`, `remote`, `push`, `publish` und `fetchCommits` auch gegen eine Plattform aus der Fähigkeit `pull-request-source` · manual
- [ ] Hält ein anderer Schreiber den Checkout des Branches, antworten `push` und `publish` mit `busy`. Ohne Netz bleibt der Eintrag im Projekt unverändert, und jede Operation, die die Plattform fragt, nennt den Grund: bei GitHub `offline`, bei Azure DevOps den der Plattform (heute `unavailable` oder `timeout`; `az` kennt kein `offline`), nie eine leere Liste. `fetchCommits` geht nur über Git und antwortet auf beiden Plattformen mit `no-diff`; `unpair` braucht kein Netz.
  - Prüfung: critical · Test mit belegtem Checkout; Test ohne Netz je Operation und je Plattform · manual
- [ ] Keine Operation der Gruppe genehmigt oder mergt: `approve` und `merge` stehen in 21 (E124).
  - Prüfung: review · Liste der Operationen im Diff · manual
- [ ] `pullRequests.sync` hält während des Abrufs keine Sperre: Andere Änderungen am Projekt gehen weiter. Hat Minimap inzwischen selbst bei der Plattform geschrieben, verwirft es die geholte Liste (`stale`); ein zweiter Abgleich desselben Projekts antwortet mit `busy`. Bricht der Aufrufer ab, bleibt der alte Stand (`cancelled`).
  - Prüfung: critical · Test mit einer Änderung und mit einem Schreiben während des Abgleichs; Test mit Abbruch vor und nach der Antwort · manual
- [ ] Sieht der Abgleich bei Azure DevOps einen Merge zuerst, trägt er Zustand und Zeit in den Datensatz ein. Im Block dürfen dabei `head_sha` und `draft` den Stand des Dienstes annehmen, und `updated_at` ändert sich; Titel, Text, Tickets, Stufe und Zuweisungen bleiben. Er schreibt nur im Worktree des Pull Requests oder in der einzigen Kopie. Geschrieben wird nur in Worktrees der Umgebung des Aufrufers.
  - Prüfung: critical · Test mit einem Worktree, einer Kopie und mehreren gleichen Kopien; Vergleich des Datensatzes je Feld und der übrigen Ordner · manual
- [ ] `pullRequests.fetchCommits` holt nur aus `origin`, wenn das Repository des Pull Requests dort liegt, und ändert keinen Branch, keinen Remote-Branch und kein `FETCH_HEAD`.
  - Prüfung: critical · Test mit Vergleich aller Refs vorher und nachher; Test mit inzwischen anderem `origin` · manual
- [ ] Vor jedem Schreiben bei der Plattform vergleicht der Kern Konto, Repository und Commit mit denen der Eingabe, bei Azure DevOps das Konto über seine Kennung und dazu die bestätigte Verbindung. Bleibt dort nach dem Senden von `publish` oder von `remote` mit `comment` oder `push` die Antwort des Dienstes aus, ist der Grund `maybe-written`, nie ein Fehlschlag. Die Art `push` schiebt nur den Branch mit Git hinaus: Scheitert das oder läuft die Zeit ab, bleibt der Grund `unavailable`, und ein zweiter Push desselben Commits ändert nichts. Ein zweiter Versuch sendet auf keiner Plattform einen Text doppelt.
  - Prüfung: critical · Test je Vorgang und je Abweichung; Test mit Zeitgrenze nach dem Schreiben, auch nach einem Neustart; Test: `push` zweimal mit demselben Commit · manual
- [ ] Gehört `origin` oder der Pull Request zu Azure DevOps, genügt für `sync`, `push`, `publish`, `fetchCommits` und `remote` je `op` ebenso `control` wie bei GitHub (E288). Fehlt die bestätigte Verbindung, bekommt jeder andere Aufrufer als `owner` einen geschlossenen Grund, bevor etwas hinausgeht, auch bei `push` und `fetchCommits`, die nur Git rufen. `unpair` fragt den Dienst nicht und braucht sie nicht. Der Handler prüft das, nicht die Fähigkeit `pull-request-source`. Eine Rückfrage im Fenster verlangt der Aufruf eines Agenten nicht; das Fenster fragt vor dem Schreiben wie heute.
  - Prüfung: critical · Test je Operation, je Plattform und je Art von Aufrufer, mit und ohne bestätigte Verbindung; Test zählt die Aufrufe der Fähigkeit, von `git push` und von `git fetch` · manual
- [ ] ADR `0058-pull-requests-ueber-eine-plattform` bekommt einen Nachtrag: Die Rückfrage je Vorgang gilt im Fenster; ein Agent mit `control` schreibt ohne sie, mit denselben Prüfungen von Verbindung, Konto, Repository und Commit, und genehmigt und mergt nie (E288). ADR `0057-azure-devops-lesen-ueber-die-az-cli` bekommt einen Nachtrag zu „auf Klick“ für Abgleich, Commits, Koppeln und Beschreibung holen; A7, A10 und Entscheidung 32 im Plan „Azure DevOps lesen“ verweisen darauf; die Rückfrage in A7 gilt danach für den Menschen im Fenster, alles andere an A7 bleibt.
  - Prüfung: review · Nachträge und Verweise im Diff · manual
- [ ] Ein Datensatz bekommt beim Koppeln und Veröffentlichen mit Azure DevOps den Block `azure_devops` und Fassung 4, beim Lösen wieder Fassung 3. Mailadressen und Namen von Personen kommen nicht hinein.
  - Prüfung: critical · Test des Datensatzes vor und nach `pair`, `unpair` und `publish` je Plattform · manual

## Comments

- 2026-12-25 (ABGLEICH-4): Nach E264 setzt und entfernt das Label `fastlane` an einem Pull Request nur der Mensch. `sync`, `push`, `publish` und `remote` ändern es darum nicht im Auftrag eines Agenten: Keine nimmt es als Eingabe. `pull-requests.set-fastlane` und die Art `fastlane` von `pullRequests.change` stehen nicht in diesem Ticket (siehe 19).
- 2026-12-25 (ABGLEICH-4): Pull Request #333 hat außerdem `pull-requests.release-claim` gebracht (gibt den gezeigten Anspruch eines Rechners auf GitHub frei, auch einen fremden, workflows/85). Der Eintrag schreibt auf GitHub; 14 nennt ihn, trägt aber nur Lesendes. Vor dem Bau einordnen.
- 2026-12-25 (Entscheidung des Nutzers, `azure-pull-requests-agent`): AD2 und AD12 sind beantwortet (E288). Das Kriterium, das an Azure DevOps nur `owner` zuließ, ist ersetzt: Jetzt genügt `control` wie bei GitHub, immer über die bestätigte Verbindung. Für einen Agenten gilt die Verbindung auch bei `fetchCommits`, das nur Git ruft: Die Antwort lautet „nur über die bestätigte Verbindung“; das ist die engere Lesart. Für `fetchCommits`, `pair` und `pull` ist die Erlaubnis eine Folgerung aus „genauso wie bei GitHub“. Neu ist das Kriterium zu den Nachträgen in ADR `0057` und `0058`, die erst mit dem Merge von #336 in diesem Branch liegen.
- 2026-12-25 (Prüfung von E288): Das Kriterium zu den Nachträgen nennt jetzt auch A7 im Plan „Azure DevOps lesen“. A7 verlangt an Pull Requests jedes Schreiben „nur nach der Rückfrage im Fenster“ und widerspräche sonst E288.
- 2026-12-25 (Einordnung von #336): Sechs Kriterien neu, eines erweitert (die Prüfung gegen eine zweite Plattform), eines angepasst: „Ohne Netz `offline`“ gilt nur noch für GitHub, weil `az` diesen Grund nie nennt; `fetchCommits` und `unpair` sagten es auch bei GitHub nie. `sync` ist im Vertrag ein eigener Eintrag und keine Art von `change` mehr; `fetchCommits` ist neu. Die Regeln zu Konto, Commit und unbekanntem Ausgang gelten im Code schon (ADR `0058`), für `push` ohne `maybe-written` (`checksBeforeResend` in `src/shared/pull-requests.ts`); sie stehen hier, damit der Umzug sie für jeden Aufrufer hält. `rerun` und `failed` gibt es nur bei GitHub.
