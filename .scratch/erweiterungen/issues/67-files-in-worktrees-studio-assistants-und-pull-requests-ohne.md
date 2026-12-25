# 67: `files` in Worktrees: studio-assistants und pull-requests ohne technische Einträge

**What to build:** Der Dienst `files` erreicht auch die Worktrees der Umgebung als Wurzeln, die der Host ausstellt. Zwei Erweiterungen, die in Worktrees lesen und schreiben, verlieren damit ihre technischen Einträge.

**Type:** task

**Blocked by:** 57, 95

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 10 · Entscheidungen 86, 137, 138, 163, 191

**Anforderungen:** A10

Einträge, die dieses Ticket entfernt (4 von 122 in `tests/lint/core-glieder-erlaubt.ts`, Stand dieses Branches): `studio-assistants`: `files`, `registry`; `pull-requests`: `files`, `registry`, seit Pull Request #336 auch `scopes`. Ziel je Eintrag: [Tabelle der Einordnung](../../architecture/research/einordnung/e-host-dienste.md). Vor dem Bau wird gegen `main` neu gezählt; ein Eintrag ohne Ziel hält das Ticket an (E209). Berührt kern-und-ports/09: `writeText` fällt dort mit `update` zusammen. Seit Pull Request #79 braucht schon der Pilot `canvas` Auflisten, Anlegen, Löschen und die Prüfung eines Verweises; 57 baut diese Methoden für die Wurzel der Umgebung. Dieses Ticket ergänzt die übrigen und prüft alle auch in einem Worktree (Kriterium 2).

**Wartet auf die dritte Prüfung des Entwurfs:** zweiter [Bericht](../../architecture/research/einordnung/m-zweite-pruefung-host-dienste.md), Befunde N1 bis N21. Die dritte Fassung der [Einordnung](../../architecture/research/einordnung/e-host-dienste.md) arbeitet sie und die Entscheidungen E209 bis E218 ein; die Kriterien folgen ihr. Die dritte Prüfung vom 25. Dezember 2026 hat die dritte Fassung nicht bestanden: kein P0, drei P1 ([Bericht](../../architecture/research/einordnung/o-dritte-pruefung-host-dienste.md)). Die Antworten des Nutzers stehen in E225 bis E233 und sind in der vierten Fassung eingearbeitet. Die schmale Nachprüfung gegen die drei P1 ist bestanden; das Ticket ist freigegeben (E230).

## Abnahmekriterien

- [ ] Der Host stellt je Worktree der Umgebung eine Wurzel aus (`files.worktree`) und prüft sie bei jedem Aufruf gegen die Liste der Worktrees; ein Ordner, der kein Worktree der Umgebung ist oder keiner mehr ist, wird abgewiesen (E138). Ein gespeicherter Pfad wird nur über diese Prüfung wieder Wurzel.
  - Prüfung: critical · Test mit zwei Umgebungen, einem fremden Ordner und einem entfernten Worktree · manual
- [ ] `files` deckt die übrigen Methoden aus Abschnitt 3 der Einordnung, die beide Erweiterungen rufen (anlegen, entfernen, Namen der Kinder, Verweis prüfen, Hash); Schreiben geht weiter über `update` mit `expect`. Für Anlegen und Löschen gilt die Sperre nach der Tabelle „Die Sperre für die neuen Methoden“ der Einordnung: Ein gesperrter Ordner selbst wird weder angelegt noch gelöscht, ein rekursives Löschen über einem gesperrten Pfad wird abgewiesen, und in einem Worktree zählt der Pfad relativ zur Wurzel des Worktrees, nicht zur Umgebung (E191).
  - Prüfung: critical · Konformitätstest des Dienstes gegen den Fake von `EnvironmentFiles`; Test je Zeile: `makeFolder` und `remove` auf `.claude`, rekursives Löschen eines Elternordners, Schreiben in einem Worktree unter `.claude/worktrees/` über die Wurzel des Worktrees (geht) und über die der Umgebung (gesperrt) · manual
- [ ] Die Einträge aus dem Hinweis stehen nicht mehr in `tests/lint/core-glieder-erlaubt.ts`, gezählt gegen `main` beim Start des Tickets; kein neuer kommt dazu. Hält die Erweiterung dann einen Eintrag, für den die Einordnung kein Ziel nennt, hält das Ticket an und nennt ihn unter `## Comments` (E209).
  - Prüfung: standard · Regeltest `tests/lint/core-glieder.test.ts` läuft mit der kürzeren Liste; Zählung je Erweiterung im Ticket · manual
- [ ] Die Probe „Entfernen“ läuft für `studio-assistants`, `pull-requests`.
  - Prüfung: standard · Probe „Entfernen“ je genannter Erweiterung · manual
- [ ] Das Verhalten im Fenster ist unverändert.
  - Prüfung: standard · betroffene E2E-Journeys · manual

## Comments

- 2026-12-25 (Einordnung von #336): `pull-requests` hat das Glied `scopes` dazubekommen (ein Abruf bei der Plattform endet mit seinem Fenster). Ziel ist der Anfragekontext ([Einordnung](../../architecture/research/einordnung/e-host-dienste.md#stand-nach-336), Vorschlag V24); es fällt hier mit `registry`. Damit entfernt dieses Ticket fünf Einträge. Der Abgleich schreibt bei Azure DevOps Datensätze in Worktrees; auch das geht über die Wurzeln dieses Tickets.
