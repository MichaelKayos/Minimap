# 58: Kern-Erweiterungen rufen Git und Worktrees über den Katalog

**What to build:** Fünf Kern-Erweiterungen (`git`, `worktrees`, `inbox`, `interactions`, `pull-requests`) erreichen Git, die Worktrees und die Prüfstände der Dateien über Operationen des Katalogs statt über `core`.

**Type:** task

**Blocked by:** 56, agenten-zugriff/48, git/08, git/09, sessions/71, git/18, git/12, git/16, git/15, sessions/92, sessions/81, sessions/88, 95

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 10 · Entscheidungen 86, 116, 137, 140, 161, 162, 165, 183, 209, 215, 192, 228

**Anforderungen:** A10

Einträge, die dieses Ticket entfernt (10 von 122 in `tests/lint/core-glieder-erlaubt.ts`, Stand dieses Branches): `git`: `reviewProfile`, `worktreeHolds`; `worktrees`: `worktrees`, `worktreeHolds`, `git`, `gitFiles`; `inbox`: `gitFiles`, `git`; `interactions`: `worktrees`; `pull-requests`: `git`. Nach Pull Request #351 (dort 123 Einträge) entfällt: `interactions`: `worktrees`. Ziel je Eintrag: [Tabelle der Einordnung](../../architecture/research/einordnung/e-host-dienste.md). Vor dem Bau wird gegen `main` neu gezählt; ein Eintrag ohne Ziel hält das Ticket an (E209). `worktreeHolds` entsteht einmal in `src/main/ipc/routes/all.ts:117` und stand in der ersten Fassung mit zwei Zielen; beide Einträge fallen hier. Die Feldnamen der Tabelle „L9 je Feld“ sind Vorschläge der Einordnung. Entschieden mit E228 (war Vorschlag V8 der Einordnung): Eine Operation, deren Handler nach E192 im Kern liegt (`git.fileReview`, `git.saveFileReview`), antwortet am Tor mit `extension-off`, wenn ihre Erweiterung aus ist; der Kern nutzt den Fachcode intern weiter. Kriterium, Zuordnung am Katalogeintrag und Regeltest trägt 83 (Kriterium 7). Läuft dieses Ticket danach, trägt es die Zuordnung für seine zwei Operationen ein; läuft es davor, trägt jenes sie nach.

**Wartet auf die dritte Prüfung des Entwurfs:** zweiter [Bericht](../../architecture/research/einordnung/m-zweite-pruefung-host-dienste.md), Befunde N1 bis N21. Die dritte Fassung der [Einordnung](../../architecture/research/einordnung/e-host-dienste.md) arbeitet sie und die Entscheidungen E209 bis E218 ein; die Kriterien folgen ihr. Die dritte Prüfung vom 25. Dezember 2026 hat die dritte Fassung nicht bestanden: kein P0, drei P1 ([Bericht](../../architecture/research/einordnung/o-dritte-pruefung-host-dienste.md)). Die Antworten des Nutzers stehen in E225 bis E233 und sind in der vierten Fassung eingearbeitet. Die schmale Nachprüfung gegen die drei P1 ist bestanden; das Ticket ist freigegeben (E230).

## Abnahmekriterien

- [ ] Jede Methode, die eine Erweiterung bisher über eines der Glieder aus dem Hinweis rief, ist eine Operation im Katalog (Bereich Git) und steht unter `calls` in den Daten der Erweiterung (E162, E183). Ein Handler ruft sie über `context.call` mit dem Aufrufer seiner Anfrage; nur Arbeit ohne Anfrage (Takt, Start, Beobachter) ruft als `plugin` und nennt die Umgebung je Aufruf (E161, E217). Einen Grund des Tors reicht der Handler unverändert als eigene Antwort weiter und ruft, was abgewiesen werden kann, vor seinem ersten Schreiben (E210; Abschnitt 3 der Einordnung, „Weiterruf durchs Tor“). Welche Operation welchen Eintrag ersetzt und welches Ticket sie baut, steht in Abschnitt 9 der Einordnung; eine Operation, die dort nicht steht, legt dieses Ticket nicht an, sie steht als Frage unter `## Comments`.
  - Prüfung: critical · Test je Operation mit dem Aufrufer der Anfrage (Fenster und `minimap-agent`) und mit einem Takt als `plugin`; Test: Eine Operation außerhalb von `calls` wird abgewiesen; Test: Ein Grund des Tors kommt unverändert beim Aufrufer an, und nichts ist halb geschrieben · manual
- [ ] Vorbereiten, Aufräumen und Entfernen eines Worktrees prüfen hinter der Operation, ob Sessions, Shells, ein Start oder eine Vorbereitung ihn halten; weder `worktrees` noch `git` reichen `held` selbst. Die Prüfung hat einen Eigentümer, den Bereich Git (`src/main/git/worktree-holds.ts`).
  - Prüfung: critical · Test: Entfernen und Vorbereiten eines gehaltenen Worktrees antworten mit einem geschlossenen Grund · manual
- [ ] Die Schreibreservierung vor Push, Merge und Ticket-Kopie (`claimWriter` in `pull-requests`) läuft über `sessions.claimFolder` (A24). Schreibt dort eine Session, antwortet die Operation von `pull-requests` mit dem Grund, der die Halter nennt, und fährt erst bei einem zweiten Aufruf mit `confirmed: true` fort; die Belegung endet mit der Anfrage, nicht mit dem Fenster (E116, E215).
  - Prüfung: critical · Test mit einer nativen Session, die in derselben Arbeitskopie schreibt: Grund mit Haltern, zweiter Aufruf mit `confirmed: true`, Belegung frei nach der Antwort · manual
- [ ] Die Handler von `git.fileReview` und `git.saveFileReview` liegen beim Port `reviewProfile` im Kern (E165, E192); der Haupt-Teil von Git hält das Dokument nicht.
  - Prüfung: critical · Typecheck; Test der beiden Operationen · manual
- [ ] Jedes Feld, für das die Tabelle „L9 je Feld“ der Einordnung dieses Ticket nennt, trägt danach eine Operation des Bereichs Git: Kennung und volle Liste der Worktrees, das Ende des Stroms, wenn der Ordner der Umgebung fehlt, der Hauptordner des Repositories, die verfolgten Dateien der Inbox, der feste HEAD, `tip` und `currentBranch` für eine andere Arbeitskopie. Ob das Programm der Inbox da ist, sagt ihr eigener Port. Ein Feld, das keine Operation tragen soll, steht als benannte Lücke unter `## Comments` und hält den Eintrag an, der es liest.
  - Prüfung: critical · Test je Feld; Abgleich der Tabelle mit dem Vertrag im Ticket · manual
- [ ] Die Einträge aus dem Hinweis stehen nicht mehr in `tests/lint/core-glieder-erlaubt.ts`, gezählt gegen `main` beim Start des Tickets; kein neuer kommt dazu. Hält die Erweiterung dann einen Eintrag, für den die Einordnung kein Ziel nennt, hält das Ticket an und nennt ihn unter `## Comments` (E209).
  - Prüfung: standard · Regeltest `tests/lint/core-glieder.test.ts` läuft mit der kürzeren Liste; Zählung je Erweiterung im Ticket · manual
- [ ] Die Probe „Entfernen“ läuft für `git`, `worktrees`, `inbox`, `interactions`, `pull-requests`.
  - Prüfung: standard · Probe „Entfernen“ je genannter Erweiterung · manual
- [ ] Das Verhalten im Fenster ist unverändert.
  - Prüfung: standard · betroffene E2E-Journeys · manual

## Comments
