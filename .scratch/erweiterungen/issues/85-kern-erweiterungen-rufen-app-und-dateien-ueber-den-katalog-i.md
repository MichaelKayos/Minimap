# 85: Kern-Erweiterungen rufen App und Dateien über den Katalog: Inventar, Läufe, Vorschau

**What to build:** `design-studio` liest das Inventar der Laufzeit, `git` zeigt eine Datei eines Worktrees in der Vorschau, und `interactions` liest nach Pull Request #351 die Läufe mit gültigem Token und ob der Build den Server `minimap` für eigene Sessions startet, je über eine Operation statt über `core`.

**Type:** task

**Blocked by:** agenten-zugriff/48, app-rahmen/126, dateien/93, dateien/94, agenten-zugriff/34, git/13, dateien/97, 95

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 10 · Entscheidungen 86, 121, 137, 161, 162, 183, 209, 232

**Anforderungen:** A10

Einträge, die dieses Ticket entfernt (3 von 122 in `tests/lint/core-glieder-erlaubt.ts`, Stand dieses Branches): `design-studio`: `studioInventory`; `interactions`: `opener`; `git`: `previews`. Nach Pull Request #351 (dort 123 Einträge) kommt dazu: `interactions`: `agentRuns`, `sessionServerFiles`; entfällt: `interactions`: `opener`. Ziel je Eintrag: [Tabelle der Einordnung](../../architecture/research/einordnung/e-host-dienste.md). Vor dem Bau wird gegen `main` neu gezählt; ein Eintrag ohne Ziel hält das Ticket an (E209). Das Inventar ist lesend (app-rahmen/126); app-rahmen/127 braucht keiner der Einträge und ist deshalb kein Blocker. Belege für `interactions` nach #351: `src/main/ipc/plugins/interactions/index.ts:67,69,118,135,220,221,307` auf #351, `src/main/ipc/plugins/interactions/agent-runs.ts:31-53` auf #351. Auf diesem Branch nimmt `placesOf` die zuletzt geöffneten Umgebungen noch über `opener` (`src/main/ipc/plugins/interactions/parts.ts:121-127`); auf #351 liegt `placesOf` im Kern (`src/main/agent-api/environment-of.ts:77-84` auf #351).

**Wartet auf:** Pull Request #351 in `main` (E143)

**Wartet auf die dritte Prüfung des Entwurfs:** zweiter [Bericht](../../architecture/research/einordnung/m-zweite-pruefung-host-dienste.md), Befunde N1 bis N21. Die dritte Fassung der [Einordnung](../../architecture/research/einordnung/e-host-dienste.md) arbeitet sie und die Entscheidungen E209 bis E218 ein; die Kriterien folgen ihr. Die dritte Prüfung vom 25. Dezember 2026 hat die dritte Fassung nicht bestanden: kein P0, drei P1 ([Bericht](../../architecture/research/einordnung/o-dritte-pruefung-host-dienste.md)). Die Antworten des Nutzers stehen in E225 bis E233 und sind in der vierten Fassung eingearbeitet. Die schmale Nachprüfung gegen die drei P1 ist bestanden; das Ticket ist freigegeben (E230).

## Abnahmekriterien

- [ ] Jede Methode, die eine Erweiterung bisher über eines der Glieder aus dem Hinweis rief, ist eine Operation im Katalog (Bereiche App und Dateien) und steht unter `calls` in den Daten der Erweiterung (E162, E183). Ein Handler ruft sie über `context.call` mit dem Aufrufer seiner Anfrage; nur Arbeit ohne Anfrage (Takt, Start, Beobachter) ruft als `plugin` und nennt die Umgebung je Aufruf (E161, E217). Einen Grund des Tors reicht der Handler unverändert als eigene Antwort weiter und ruft, was abgewiesen werden kann, vor seinem ersten Schreiben (E210; Abschnitt 3 der Einordnung, „Weiterruf durchs Tor“). Welche Operation welchen Eintrag ersetzt und welches Ticket sie baut, steht in Abschnitt 9 der Einordnung; eine Operation, die dort nicht steht, legt dieses Ticket nicht an, sie steht als Frage unter `## Comments`.
  - Prüfung: critical · Test je Operation mit dem Aufrufer der Anfrage (Fenster und `minimap-agent`) und mit einem Takt als `plugin`; Test: Eine Operation außerhalb von `calls` wird abgewiesen; Test: Ein Grund des Tors kommt unverändert beim Aufrufer an, und nichts ist halb geschrieben · manual
- [ ] Git zeigt eine Datei eines Worktrees über `preview.show` nur lesend im Fenster; die Operation nimmt die Seite aus dem Aufrufer und antwortet ohne Fenster `no-window` (E121).
  - Prüfung: standard · Test mit und ohne Fenster · manual
- [ ] Das Inventar der Laufzeit einer Umgebung ist die lesende Operation `app.inventory` (ab Stufe `see`, E232). Dieses Ticket legt sie an, weil kein Eintrag des Fenstervertrags sie trägt (Lücke L6 der Einordnung).
  - Prüfung: standard · Test der Operation; `catalog.list` nennt sie · manual
- [ ] `interactions` liest die Läufe mit gültigem Token einer Umgebung über die lesende Operation `agentAccess.runs` (ab Stufe `see`, E232; je Lauf Session, Anbieter, Arbeitsordner, Kennung des Laufs und letzter Aufruf, nie ein Tokenwert) und, ob der Build den Server `minimap` für eigene Sessions startet, aus dem Feld `sessionServer` von `core.status`. Dieses Ticket legt beide an (Lücke L11 der Einordnung, E209; die Kennungen sind Vorschläge nach E146). Die zuletzt geöffneten Umgebungen ruft keine Erweiterung mehr: Den Eintrag `opener` gibt es nach Pull Request #351 nicht.
  - Prüfung: critical · Test je Operation mit dem Aufrufer der Anfrage und mit einem Takt als `plugin`; Test: Die Antwort trägt keinen Tokenwert · manual
- [ ] Die Einträge aus dem Hinweis stehen nicht mehr in `tests/lint/core-glieder-erlaubt.ts`, gezählt gegen `main` beim Start des Tickets; kein neuer kommt dazu. Hält die Erweiterung dann einen Eintrag, für den die Einordnung kein Ziel nennt, hält das Ticket an und nennt ihn unter `## Comments` (E209).
  - Prüfung: standard · Regeltest `tests/lint/core-glieder.test.ts` läuft mit der kürzeren Liste; Zählung je Erweiterung im Ticket · manual
- [ ] Die Probe „Entfernen“ läuft für `design-studio`, `interactions`, `git`.
  - Prüfung: standard · Probe „Entfernen“ je genannter Erweiterung · manual
- [ ] Das Verhalten im Fenster ist unverändert.
  - Prüfung: standard · betroffene E2E-Journeys · manual

## Comments
