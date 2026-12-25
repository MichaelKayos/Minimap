# 77: inbox startet und weckt Turns über den Harness

**What to build:** `inbox` startet die Turns der Zustellung und hält oder weckt Hintergrund-Sessions über Operationen der Sessions statt über `core.agentProvider`. Das Auffrischen der Werkzeugsätze gehört zur Operation zum Fortsetzen. Die Operation für einen Lauf mit einem Turn legt dieses Ticket an.

**Type:** task

**Blocked by:** agenten-zugriff/48, agent-harness/13, agent-harness/11, sessions/73, sessions/85, 95

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 10 · Entscheidungen 86, 114, 137, 161, 162, 183, 209, 232

**Anforderungen:** A10

Einträge, die dieses Ticket entfernt (2 von 122 in `tests/lint/core-glieder-erlaubt.ts`, Stand dieses Branches): `inbox`: `agentProvider`, `sessionTools`. Nach Pull Request #351 (dort 123 Einträge) kommt dazu: `inbox`: `sessionServerFiles`. Ziel je Eintrag: [Tabelle der Einordnung](../../architecture/research/einordnung/e-host-dienste.md). Vor dem Bau wird gegen `main` neu gezählt; ein Eintrag ohne Ziel hält das Ticket an (E209). `sessions.runTurn` rufen auch 79 und 80. Belege für #351: `src/main/ipc/plugins/inbox/index.ts:109,198,319` auf #351, Port `src/main/ports/session-server-files.ts:15-32` auf #351.

**Wartet auf die dritte Prüfung des Entwurfs:** zweiter [Bericht](../../architecture/research/einordnung/m-zweite-pruefung-host-dienste.md), Befunde N1 bis N21. Die dritte Fassung der [Einordnung](../../architecture/research/einordnung/e-host-dienste.md) arbeitet sie und die Entscheidungen E209 bis E218 ein; die Kriterien folgen ihr. Die dritte Prüfung vom 25. Dezember 2026 hat die dritte Fassung nicht bestanden: kein P0, drei P1 ([Bericht](../../architecture/research/einordnung/o-dritte-pruefung-host-dienste.md)). Die Antworten des Nutzers stehen in E225 bis E233 und sind in der vierten Fassung eingearbeitet. Die schmale Nachprüfung gegen die drei P1 ist bestanden; das Ticket ist freigegeben (E230).

## Abnahmekriterien

- [ ] Jede Methode, die eine Erweiterung bisher über eines der Glieder aus dem Hinweis rief, ist eine Operation im Katalog (Bereich Sessions mit Harness) und steht unter `calls` in den Daten der Erweiterung (E162, E183). Ein Handler ruft sie über `context.call` mit dem Aufrufer seiner Anfrage; nur Arbeit ohne Anfrage (Takt, Start, Beobachter) ruft als `plugin` und nennt die Umgebung je Aufruf (E161, E217). Einen Grund des Tors reicht der Handler unverändert als eigene Antwort weiter und ruft, was abgewiesen werden kann, vor seinem ersten Schreiben (E210; Abschnitt 3 der Einordnung, „Weiterruf durchs Tor“). Welche Operation welchen Eintrag ersetzt und welches Ticket sie baut, steht in Abschnitt 9 der Einordnung; eine Operation, die dort nicht steht, legt dieses Ticket nicht an, sie steht als Frage unter `## Comments`.
  - Prüfung: critical · Test je Operation mit dem Aufrufer der Anfrage (Fenster und `minimap-agent`) und mit einem Takt als `plugin`; Test: Eine Operation außerhalb von `calls` wird abgewiesen; Test: Ein Grund des Tors kommt unverändert beim Aufrufer an, und nichts ist halb geschrieben · manual
- [ ] Das Fortsetzen einer gestoppten Session (`sessions.start` mit Kennung, E114) frischt ihre Werkzeugsätze selbst auf; `inbox` ruft dafür nichts mehr. Nach Pull Request #351 gilt dasselbe für das Token in der Datei für `--mcp-config`: Das Fortsetzen stellt es selbst frisch aus, und `inbox` ruft `sessionServerFiles.wake` nicht mehr (E209).
  - Prüfung: critical · Test: gestoppte Session fortsetzen, Werkzeugsatz aktuell und Token gültig · manual
- [ ] Jeder Turn der Zustellung läuft durch den Harness und steht im Register der Läufe.
  - Prüfung: critical · Test: Zustellung, danach ein Eintrag je Turn im Register · manual
- [ ] Die Einträge aus dem Hinweis stehen nicht mehr in `tests/lint/core-glieder-erlaubt.ts`, gezählt gegen `main` beim Start des Tickets; kein neuer kommt dazu. Hält die Erweiterung dann einen Eintrag, für den die Einordnung kein Ziel nennt, hält das Ticket an und nennt ihn unter `## Comments` (E209).
  - Prüfung: standard · Regeltest `tests/lint/core-glieder.test.ts` läuft mit der kürzeren Liste; Zählung je Erweiterung im Ticket · manual
- [ ] Die Probe „Entfernen“ läuft für `inbox`.
  - Prüfung: standard · Probe „Entfernen“ je genannter Erweiterung · manual
- [ ] Das Verhalten im Fenster ist unverändert.
  - Prüfung: standard · betroffene E2E-Journeys · manual
- [ ] `sessions.runTurn` startet einen Lauf mit einem Turn (Anbieter oder Konto, Prompt, Ordner) und antwortet mit Ergebniswort und Text; schreibend, Stufe `control` (E232), der Lauf steht im Register der Läufe. Dieses Ticket legt die Operation an, weil agent-harness/13 und agent-harness/14 den Lauf bauen und keine Kennung nennen (Lücke L12 der Einordnung; die Kennung ist ein Vorschlag nach E146).
  - Prüfung: critical · Test der Operation je Art von Aufrufer; `catalog.list` nennt sie; Test: Der Lauf steht im Register · manual

## Comments
