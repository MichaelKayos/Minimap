# 71: inbox ohne technische Einträge, Host-Dienst `attention`

**What to build:** `inbox` bezieht App-Dateien, Dateien, Wächter, Fenster, Protokoll und Plattform über Host-Dienste. Für Systemhinweis und Tray kommt der Dienst `attention` dazu, den nur Kern-Erweiterungen bekommen.

**Type:** task

**Blocked by:** 65, 66, 67, agenten-zugriff/48, workflow-board/71, 95

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 10 · Entscheidungen 86, 137, 138, 161

**Anforderungen:** A10

Einträge, die dieses Ticket entfernt (9 von 122 in `tests/lint/core-glieder-erlaubt.ts`, Stand dieses Branches): `inbox`: `appFiles`, `files`, `watcher`, `log`, `platform`, `registry`, `scopes`, `tray`, `ports.systemNotice`. Ziel je Eintrag: [Tabelle der Einordnung](../../architecture/research/einordnung/e-host-dienste.md). Vor dem Bau wird gegen `main` neu gezählt; ein Eintrag ohne Ziel hält das Ticket an (E209). Belege: `src/main/ipc/plugins/inbox/turn-context.ts:38` (Vorlagen), `src/main/ipc/plugins/inbox/autopilot.ts:75` (`folderAt`).

**Wartet auf die dritte Prüfung des Entwurfs:** zweiter [Bericht](../../architecture/research/einordnung/m-zweite-pruefung-host-dienste.md), Befunde N1 bis N21. Die dritte Fassung der [Einordnung](../../architecture/research/einordnung/e-host-dienste.md) arbeitet sie und die Entscheidungen E209 bis E218 ein; die Kriterien folgen ihr. Die dritte Prüfung vom 25. Dezember 2026 hat die dritte Fassung nicht bestanden: kein P0, drei P1 ([Bericht](../../architecture/research/einordnung/o-dritte-pruefung-host-dienste.md)). Die Antworten des Nutzers stehen in E225 bis E233 und sind in der vierten Fassung eingearbeitet. Die schmale Nachprüfung gegen die drei P1 ist bestanden; das Ticket ist freigegeben (E230).

## Abnahmekriterien

- [ ] `attention` zeigt einen Systemhinweis (`notice`), lässt den Tray neu zeichnen (`tray`) und meldet Wartendes an Titel und Dock (`show`). Der Abschnitt im Tray bleibt der Beitrag `tray` der Erweiterung.
  - Prüfung: standard · Test mit dem Fake des Ports · manual
- [ ] Die Session-Vorlagen liest `inbox` über die Operation des Boards (`workflow.templates`, workflow-board/71) statt über `appFiles.file()` und `src/main/workflow`; eine Wurzel in den App-Daten gibt es nicht. Ob der Arbeitsordner einer Session noch ein Worktree der Umgebung ist und ob es ihn noch gibt, prüfen `files.worktree` und `files.kind` statt `folderAt`. `.minimap/chats` je Stamm beobachtet `files.watch`.
  - Prüfung: standard · Bestehende Tests der Inbox laufen gegen die Dienste; Test: Vorlage im Nutzerdatenordner erscheint im Turn · manual
- [ ] Die Einträge aus dem Hinweis stehen nicht mehr in `tests/lint/core-glieder-erlaubt.ts`, gezählt gegen `main` beim Start des Tickets; kein neuer kommt dazu. Hält die Erweiterung dann einen Eintrag, für den die Einordnung kein Ziel nennt, hält das Ticket an und nennt ihn unter `## Comments` (E209).
  - Prüfung: standard · Regeltest `tests/lint/core-glieder.test.ts` läuft mit der kürzeren Liste; Zählung je Erweiterung im Ticket · manual
- [ ] Die Probe „Entfernen“ läuft für `inbox`.
  - Prüfung: standard · Probe „Entfernen“ je genannter Erweiterung · manual
- [ ] Das Verhalten im Fenster ist unverändert.
  - Prüfung: standard · betroffene E2E-Journeys · manual

## Comments
