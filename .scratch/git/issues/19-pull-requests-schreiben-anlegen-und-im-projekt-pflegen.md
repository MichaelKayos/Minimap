# 19: Pull Requests schreiben: anlegen und im Projekt pflegen

**What to build:** Ein Aufrufer mit `control` legt einen Pull Request an, stellt den persönlichen sicher und pflegt Pull Requests im Projekt: Stufe, Felder, Tickets, Notizen, Reihenfolge, Abhängigkeiten, Zuweisung und die Verknüpfung mit einer Session, ohne Fenster.

**Type:** task

**Blocked by:** agenten-zugriff/54, workflow-board/68, 18

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 9 · Entscheidungen 76, 116, 124, 143, 146, 97, 107

**Anforderungen:** A2, A4, A11

Einträge (3): `pullRequests.create`, `pullRequests.personal`, `pullRequests.change`. Einordnung je Eintrag: [Tabelle](../../architecture/research/einordnung/a-git.md), Gruppe G5. Präfix der Operationen: `pullRequests.*` (E146). Die übrigen Arten von `pullRequests.change` stehen in 20 (`sync`, `push`, `publish`, `remote`) und 21 (`approve`, `merge`).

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
- [ ] `pullRequests.change` wird je Art eine Operation (E124), hier: `edit`, `stage`, `assign`, `schedule`, `dependencies` (je `op`: `retarget`, `blockers`), `rank`, `favorite`, `favorite-order`, `link-session`, `note`, `reply`, `resolve` und `integrated`. Jede nimmt `revision` und antwortet bei veraltetem Stand mit einem geschlossenen Grund.
  - Prüfung: standard · Test je Art über Fenster und CLI; Test mit veralteter `revision` · manual
- [ ] Je Projekt schreibt ein Aufruf zugleich; ein zweiter antwortet mit `busy`. Nach jeder Änderung weckt der Kern den Autopiloten wie heute (`autopilot.touch`).
  - Prüfung: critical · Test mit zwei gleichzeitigen Schreibvorgängen; Test: Der Autopilot wird nach einer Änderung über die CLI geweckt · manual
- [ ] `pullRequests.personal` legt den persönlichen Pull Request nur an, wenn er fehlt, und antwortet in einer Sandbox mit `unsupported`.
  - Prüfung: standard · Test: zweiter Aufruf legt nichts an; Test in einer Sandbox · manual
- [ ] Jede Operation, die einen Datensatz schreibt, erhält die Plattform: Ein Datensatz mit dem Block `azure_devops` bleibt Fassung 4, einer mit `github` oder ohne Plattform bleibt bei seiner Fassung. Repository und Nummer im Block bleiben; seine übrigen Angaben, bei Azure DevOps `state`, `draft` und `head_sha`, dürfen nur auf den Stand des letzten Abgleichs nachziehen, wie heute. Keine Operation dieses Tickets koppelt, löst oder ändert die Plattform.
  - Prüfung: critical · Test je Art mit Datensätzen der Fassungen 2, 3 und 4, je ohne und mit neuerem Stand im Profil, Vergleich vorher und nachher · manual

## Comments

- 2026-12-25 (ABGLEICH-4): Nach E264 setzt und entfernt das Label `fastlane` an einem Pull Request nur der Mensch; keine Operation für Agenten ändert es. „Die übrigen Arten gehen mit `control`“ (E124) gilt dafür nicht. Für dieses Ticket heißt das: Die Art `fastlane` von `pullRequests.change` (`src/shared/pull-requests.ts`) wird hier keine Operation mit `control`, und weder `edit` noch eine andere Art hier nimmt das Label als Feld. Dasselbe gilt für den zweiten Weg des Fensters, `pull-requests.set-fastlane` (workflows/90, mit #333 dazugekommen). Als Operation tragen beide das Merkmal „nur der Mensch“; gebaut werden sie in 21.
- 2026-12-25 (Einordnung von #336): Letztes Kriterium neu. `pullRequests.change` hat jetzt 19 Arten: `sync` ist ein eigener Eintrag und bleibt in 20; die Liste der Arten hier ändert sich nicht. Einen Merge, den der Abgleich zuerst sieht, trägt er bei Azure DevOps selbst in den Datensatz ein (20). `integrated` nimmt keinen Pull Request, der auf einer Plattform liegt; das bleibt so.
