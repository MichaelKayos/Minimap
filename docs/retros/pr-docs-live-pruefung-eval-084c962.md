# Retro: Live-Prüfung: Was der Befehl eval annimmt

`pr-docs-live-pruefung-eval-084c962` · [#349](https://github.com/MichaelKayos/Minimap/pull/349) · 24. Dezember 2026 · Sitzungen 5, dazu 1 gemischte, aktiv 2,1 h ohne die gemischte

Ein Absatz Doku brauchte 9 h 57 min bis zum Merge. Der Text stand nach 2 h 25 min (`a6e233abf`) und änderte sich danach nicht mehr. Alle drei Reviews fanden ihn richtig. Der Rest der Zeit ging in Anläufe der Autopiloten, den Rückstand auf `main` und das Warten auf lokale Prüfungen.

Der Pull Request war zugleich der Probelauf der Autopiloten aus [PR 333](https://github.com/MichaelKayos/Minimap/pull/333). Ein Teil der Reibung war also der Zweck der Übung.

Alle Zeiten sind UTC. „Sitzung“ mit Kürzel verweist auf ein lokales Protokoll, das nur auf dem Rechner liegt; alles andere ist auf GitHub oder in Git nachzulesen. Die Retro lief ohne Interview, die Sicht des Nutzers fehlt.

## Signale

| Signal | Zahl |
| --- | --- |
| Angelegt, Text fertig, gemergt | 03:32, 05:56, 13:28 |
| Commits, davon Merges von `main` | 8, 4 |
| Reviews, davon zurückgegeben | 3, 2 |
| Wechsel auf „bereit“, zurück in den Entwurf | 5, 4 |
| `ready-for-dev` gesetzt | 5-mal |
| CI-Läufe | 35: 14 grün, 0 rot, 2 abgebrochen, 19 übersprungen |
| Nur dieser PR (5 Sitzungen): Werkzeugaufrufe, davon gescheitert | 77, 3 |
| Nur dieser PR: Kompaktierungen, Unterbrechungen, Korrekturen | keine |
| Tickets, Reverts | keine |

Die sechste Sitzung (`48220e39`) baute zugleich PR 333. Ihre Zahlen lassen sich nicht aufteilen und fehlen darum in der Tabelle.

## Was gut lief

- **Aussagen belegt statt geraten.** Die Umsetzung führte `live.mjs` gegen ein eigenes Chromium aus, und jede Review stellte das nach ([erster Kommentar](https://github.com/MichaelKayos/Minimap/pull/349#issuecomment-8024202832), [zweiter](https://github.com/MichaelKayos/Minimap/pull/349#issuecomment-8032333650)). Die Sitzungen der Nutzer blieben dabei unberührt.
- **Der Auftrag hielt.** Geändert sind zwei Zeilen Anleitung und der Datensatz (`d159e206b`).
- **Das Review war unabhängig und genau.** Das erste fand in zwei Minuten den Rückstand von 66 Commits und die falsche Stufe, beides trotz grüner CI.
- **Die Suite Doku wirkt.** Vor [PR 340](https://github.com/MichaelKayos/Minimap/pull/340) lief für diesen Absatz die volle CI: 35 min und rund 90 Jobminuten ([Lauf 51524831327](https://github.com/MichaelKayos/Minimap/actions/runs/51524831327)). Danach waren es ein bis zwei Minuten ([Lauf 51565886247](https://github.com/MichaelKayos/Minimap/actions/runs/51565886247)).

## Reibung

**Rückstand auf `main`** (Prozess). Beide Rückgaben nennen ihn, die zweite nur ihn. `DEFINITION_OF_DONE.md` verlangt einen Branch ohne Rückstand, doch `main` bekam an diesem Tag bis zum Merge acht weitere Merges.

- Erste Rückgabe, 06:56: 66 Commits zurück. Die Umsetzung hatte `main` nicht geholt, denn ihr Auftrag nannte den Schritt nicht. `prepare-pr-review` nennt ihn, wurde aber nicht benutzt (Sitzung `7ee1be11`).
- Zweite Rückgabe, 12:06: 16 Commits zurück. Zu Beginn des Reviews war der Branch aktuell; um 11:15 kam PR 356 nach `main`.
- Das dritte Review bestand nach zwei Minuten. Behoben war das Problem damit nicht: Es war nur schneller als der nächste Merge.
- GitHub setzt die Regel beim Merge nicht durch. Das Ruleset von `main` enthält keine Pflichtprüfung, auch nicht `CI grün` ([Ticket 107](../../.scratch/testarchitektur/issues/107-pflichtpruefung.md)).

**Warten auf Prüfungen, die nichts prüfen** (Werkzeug). Das zweite Review dauerte 64 min. Davon stand `quality:change` 47 min in der Warteschlange des Rechners und meldete dann, dass es bei reiner Doku nichts zu tun hat (Sitzung `6be9132b`, 11:10 bis 11:57). Ursache: `scripts/quality/schwer.mjs` stellt sich an, bevor `quality.mjs` den Umfang prüft. `check:fast` wartete zusätzlich hinter diesem Lauf. In dieser Zeit lief `main` weiter. Vermutung: Ohne das Warten wäre das Review vor PR 356 fertig geworden oder nur knapp danach.

**Schwere lokale Prüfungen für einen Absatz** (Werkzeug). Die zweite Umsetzung prüfte gut eine Stunde lokal (Sitzung `508f7769`, 09:22 bis 10:25), die CI brauchte für `4f52de56f` 12 min ([Lauf 51557052800](https://github.com/MichaelKayos/Minimap/actions/runs/51557052800)).

- `check:fast` scheiterte zweimal, überwiegend an Zeitlimits unter Last; einzeln wiederholt waren die Dateien grün. Ein Durchgang brach wegen Speichermangels ab.
- `--affected` fährt ohne betroffene Spec-Datei den E2E-Kern, auch bei reiner Doku. Die CI überspringt E2E dort. Zwei Fälle waren rot, auf Code gleich `main`. `datei-ansehen` blieb es auch allein. Den Fehler kennt [testing/104](../../.scratch/testing/issues/104-zwischenablage-windows.md) seit dem 21. Dezember; die Beschreibung von #349 nennt ihn unter „Offen“ als nicht untersucht, ohne das Ticket.
- Einen Teil hat PR 340 schon behoben: `check:push` prüft seitdem ohne Typprüfung, und schwere Befehle warten aufeinander.

**Anläufe der Autopiloten** (Werkzeug, Zweck des Probelaufs). Die Kette lief nicht ohne Eingriff.

- Erst das vierte Setzen von `ready-for-dev` um 05:46 brachte eine arbeitende Umsetzung. Davor hielten fehlendes Vertrauen in den Testordner und Git-Einstellungen je Worktree den Start auf ([`647b22395`](https://github.com/MichaelKayos/Minimap/commit/647b22395), [`bbc905ea3`](https://github.com/MichaelKayos/Minimap/commit/bbc905ea3)). Eine weitere Ursache für dieselbe Meldung blieb in dieser Auswertung ungeklärt.
- Das Review startete dreimal nicht von selbst. Zweimal galt der Worktree als belegt, obwohl die vorige Sitzung ruhte; der zweite Fall kam nach der Korrektur [`6fdada78c`](https://github.com/MichaelKayos/Minimap/commit/6fdada78c). Beim dritten Mal lag ein alter Testordner im Weg (Sitzung `48220e39`, 10:37, 12:47 und 13:13).
- Drei der fünf Wechsel auf „bereit“, zwei der vier zurück in den Entwurf, das letzte Holen von `main` und der Merge kamen aus der begleitenden Sitzung, nicht aus der Kette.
- Nach der ersten Rückgabe ruhte der PR gut zwei Stunden, bis 09:07. Vermutung: In der Zeit wurde vor allem PR 333 korrigiert.

**Datensatz veraltet gemergt** (Prozess). In `main` steht der PR als offen und als Entwurf, mit altem `head_sha` und ohne die letzten Haken der Beschreibung. Ursache: Jeder Abgleich braucht einen Commit, und der verlangt eine neue CI und einen neuen Nachweis.

## Verbesserungen

| # | Verbesserung | Datei | Art | Wirkung | Aufwand |
| --- | --- | --- | --- | --- | --- |
| 1 | Den Umfang vor dem Anstellen prüfen: Hat ein Befehl nichts zu tun, meldet er das sofort und belegt keinen Platz | `scripts/quality/schwer.mjs`, `scripts/quality/quality.mjs` | Werkzeug | hoch | S |
| 2 | Den Rückstand dort sperren, wo er zählt: Ticket 107 um „Branch muss aktuell sein“ ergänzen, damit GitHub die Regel beim Merge durchsetzt | `.scratch/testarchitektur/issues/107-pflichtpruefung.md`, Ruleset von `main` | Prozess | hoch | S |
| 3 | Das Review prüft Rückstand und Stufe zuerst und fährt lokal nicht noch einmal, was `CI grün` auf demselben Commit schon belegt | `.claude/skills/prove-pr-done/SKILL.md` | Prozess | hoch | S |
| 4 | `--affected` startet bei reiner Doku kein E2E, wie in der CI | `scripts/lib/e2e-affected.mjs`, `tests/e2e/run.mjs` | Werkzeug | mittel | S |
| 5 | Den Datensatz nach dem Merge abgleichen, gesammelt für alle gemergten PRs, statt vor dem Merge | `.claude/skills/sync-prs/SKILL.md` | Prozess | niedrig | S |

Nummer 2 kann nur der Eigentümer des Repositorys einstellen. Sie macht den Rückstand sichtbar und sperrt den Merge, holt `main` aber nicht von selbst.

Nicht aufgenommen, weil auf `feature/autopiloten` schon in Arbeit: „Umsetzen“ holt die Basis und erfüllt die Projektregeln vor dem Review ([`0d9eda5b3`](https://github.com/MichaelKayos/Minimap/commit/0d9eda5b3)).

Achtung bei PR 333: Der Nutzer entschied sich am 24. Dezember für die strenge Regel, jeder Rückstand ist also ein Befund. Auf GitHub steht um 13:43 noch die gelockerte Fassung ([`c9e6aa450`](https://github.com/MichaelKayos/Minimap/commit/c9e6aa450)). Zurückgenommen ist sie bisher nur lokal (Sitzung `48220e39`, 12:54).
