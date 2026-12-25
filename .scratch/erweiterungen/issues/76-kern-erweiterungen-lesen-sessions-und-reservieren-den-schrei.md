# 76: Kern-Erweiterungen lesen Sessions und reservieren den Schreiber über den Katalog

**What to build:** `harness-details`, `git`, `design-studio` und `inbox` lesen Sessions, Züge und Belege über Operationen des Session-Kerns; Git belegt eine Arbeitskopie vor dem Schreiben über `sessions.claimFolder`.

**Type:** task

**Blocked by:** agenten-zugriff/48, sessions/72, sessions/73, sessions/71, sessions/80, sessions/83, sessions/88, sessions/92, 95

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 10 · Entscheidungen 86, 116, 137, 161, 162, 183, 215

**Anforderungen:** A10, A24

Einträge, die dieses Ticket entfernt (5 von 122 in `tests/lint/core-glieder-erlaubt.ts`, Stand dieses Branches): `harness-details`: `nativeSessions`; `git`: `nativeSessions`, `list`; `design-studio`: `list`; `inbox`: `list`. Ziel je Eintrag: [Tabelle der Einordnung](../../architecture/research/einordnung/e-host-dienste.md). Vor dem Bau wird gegen `main` neu gezählt; ein Eintrag ohne Ziel hält das Ticket an (E209). Der Eintrag `worktreeHolds` von `git` fällt in 58. Ablauf und heutiger Stand (`src/main/ipc/plugins/git/routes/git-writer.ts:31-47,60-84`): Abschnitt 3 der Einordnung, „Belegen und Leihen“.

**Wartet auf die dritte Prüfung des Entwurfs:** zweiter [Bericht](../../architecture/research/einordnung/m-zweite-pruefung-host-dienste.md), Befunde N1 bis N21. Die dritte Fassung der [Einordnung](../../architecture/research/einordnung/e-host-dienste.md) arbeitet sie und die Entscheidungen E209 bis E218 ein; die Kriterien folgen ihr. Die dritte Prüfung vom 25. Dezember 2026 hat die dritte Fassung nicht bestanden: kein P0, drei P1 ([Bericht](../../architecture/research/einordnung/o-dritte-pruefung-host-dienste.md)). Die Antworten des Nutzers stehen in E225 bis E233 und sind in der vierten Fassung eingearbeitet. Die schmale Nachprüfung gegen die drei P1 ist bestanden; das Ticket ist freigegeben (E230).

## Abnahmekriterien

- [ ] Jede Methode, die eine Erweiterung bisher über eines der Glieder aus dem Hinweis rief, ist eine Operation im Katalog (Bereich Sessions) und steht unter `calls` in den Daten der Erweiterung (E162, E183). Ein Handler ruft sie über `context.call` mit dem Aufrufer seiner Anfrage; nur Arbeit ohne Anfrage (Takt, Start, Beobachter) ruft als `plugin` und nennt die Umgebung je Aufruf (E161, E217). Einen Grund des Tors reicht der Handler unverändert als eigene Antwort weiter und ruft, was abgewiesen werden kann, vor seinem ersten Schreiben (E210; Abschnitt 3 der Einordnung, „Weiterruf durchs Tor“). Welche Operation welchen Eintrag ersetzt und welches Ticket sie baut, steht in Abschnitt 9 der Einordnung; eine Operation, die dort nicht steht, legt dieses Ticket nicht an, sie steht als Frage unter `## Comments`.
  - Prüfung: critical · Test je Operation mit dem Aufrufer der Anfrage (Fenster und `minimap-agent`) und mit einem Takt als `plugin`; Test: Eine Operation außerhalb von `calls` wird abgewiesen; Test: Ein Grund des Tors kommt unverändert beim Aufrufer an, und nichts ist halb geschrieben · manual
- [ ] Git belegt die Arbeitskopie für die Dauer einer schreibenden Aktion über `sessions.claimFolder` (A24). Schreibt dort eine Session, antwortet die Git-Operation mit dem Grund, der die Halter nennt, und fragt nicht selbst. Der Fenster-Teil fragt mit derselben Frage und denselben zwei Knöpfen wie heute und ruft die Operation erneut mit `confirmed: true`; hat sich der Stand der Arbeitskopie seit dem Grund geändert, kommt der Grund erneut. Ein Aufrufer ohne Fenster bekommt denselben Grund. Die Belegung endet mit der Anfrage, nicht mit dem Fenster (E116, E215).
  - Prüfung: critical · Test mit einer schreibenden nativen Session: Grund mit Haltern, zweiter Aufruf, geänderter Stand; Test ohne Fenster; Komponententest der Rückfrage; Test: Belegung frei nach der Antwort, auch bei Abbruch · manual
- [ ] `harness-details` ändert keinen Zustand des Kerns mehr ohne Operation: Aufbewahrung und Aufräumen gespeicherter Züge sind die schreibenden Operationen `sessions.retainLogs` und `sessions.pruneLinks`, die dieses Ticket anlegt (Lücke L5 der Einordnung); das Kürzen der Einträge aus `relations()` entfällt.
  - Prüfung: critical · Test der Operationen; kein Schreiben auf ein gelesenes Objekt im Diff · manual
- [ ] Die Einträge aus dem Hinweis stehen nicht mehr in `tests/lint/core-glieder-erlaubt.ts`, gezählt gegen `main` beim Start des Tickets; kein neuer kommt dazu. Hält die Erweiterung dann einen Eintrag, für den die Einordnung kein Ziel nennt, hält das Ticket an und nennt ihn unter `## Comments` (E209).
  - Prüfung: standard · Regeltest `tests/lint/core-glieder.test.ts` läuft mit der kürzeren Liste; Zählung je Erweiterung im Ticket · manual
- [ ] Die Probe „Entfernen“ läuft für `harness-details`, `git`, `design-studio`, `inbox`.
  - Prüfung: standard · Probe „Entfernen“ je genannter Erweiterung · manual
- [ ] Das Verhalten im Fenster ist unverändert.
  - Prüfung: standard · betroffene E2E-Journeys · manual

## Comments
