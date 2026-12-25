# 19: Azure DevOps ohne technische Einträge: Host-Dienste und eigene Ports

**What to build:** Der Haupt-Teil der Kern-Erweiterung `azure-devops` bekommt Dateien, Protokoll, Fenster und App-Daten über Host-Dienste und seine drei Ports als eigene Ports; aus dem Kern importiert er nichts mehr.

**Type:** task

**Blocked by:** erweiterungen/57, erweiterungen/64, erweiterungen/65, erweiterungen/66, erweiterungen/67, erweiterungen/95, 18

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 10 · Entscheidungen 86, 137, 138, 140, 191, 209

**Anforderungen:** A10

Einträge, die dieses Ticket entfernt (6 von 9, die Pull Request #336 der Erweiterung in `tests/lint/core-glieder-erlaubt.ts` gibt): `azure-devops`: `files`, `watcher`, `registry`, `scopes`, `log`, `appFiles`. Die drei Einträge `ports.azureDevOps`, `ports.azurePullRequestWrites` und `ports.azureOrigin` bleiben eigene Ports und fallen mit erweiterungen/93. Ziel je Eintrag: [Einordnung, Stand nach #336](../../architecture/research/einordnung/e-host-dienste.md#stand-nach-336). Vor dem Bau wird gegen `main` neu gezählt; ein Eintrag ohne Ziel hält das Ticket an (E209).

`windows` kommt aus erweiterungen/65, `appFiles` aus 66, `hash` am Dienst `files` aus 67. Der Haupt-Teil importiert heute `whileOpen` und `WindowPart` (`src/main/page/connection-scope.ts`) und `publish` (`src/main/page/publish.ts`); `src/main/azure-devops/` ist sein eigener Ordner (`scripts/quality/plugin-removal.json`).

## Abnahmekriterien

- [ ] Die Einträge aus dem Hinweis stehen nicht mehr in `tests/lint/core-glieder-erlaubt.ts`, gezählt gegen `main` beim Start des Tickets; kein neuer kommt dazu. Hält die Erweiterung dann einen Eintrag, für den die Einordnung kein Ziel nennt, hält das Ticket an und nennt ihn unter `## Comments` (E209).
  - Prüfung: standard · Regeltest `tests/lint/core-glieder.test.ts` läuft mit der kürzeren Liste; Zählung im Ticket · manual
- [ ] Verbindung und Backlog liest, schreibt, entfernt und beobachtet die Erweiterung über den Dienst `files` in der Umgebung, mit erwarteter Fassung und unter der Sperre aus E191. Eine Datei bis 16 MB bleibt lesbar, und 2000 Dateien belegen den Prozess nicht länger als heute.
  - Prüfung: critical · Bestehende Tests von `src/main/azure-devops/` gegen den Dienst; Test mit veralteter Fassung und mit einem Verweis in einen gesperrten Ordner · manual
- [ ] Der private Ordner für die Bodys von `az` kommt aus `appFiles`; eine Datei darin ist nach dem Aufruf weg, auch nach Abbruch und Zeitgrenze.
  - Prüfung: critical · Bestehende Tests des Adapters laufen; Test je Ende des Aufrufs · manual
- [ ] Die drei Ports nennt die Erweiterung unter `ports` in ihren Daten. Lesen und Schreiben an Pull Requests bleiben getrennt; `az` startet weiter nur der Adapter.
  - Prüfung: critical · Typtest; `tests/lint/azure-client.test.ts` läuft unverändert · manual
- [ ] Die Ausnahmeliste aus erweiterungen/64 hat für `azure-devops` keinen Eintrag mehr. Braucht ein Import einen Dienst, den E137 nicht nennt, wird er nicht gebaut: Er steht mit Grund unter `## Comments`, und das Ticket bleibt dafür offen.
  - Prüfung: standard · Lauf des Regeltests mit der kürzeren Liste · manual
- [ ] Die Probe „Entfernen“ läuft für `azure-devops`: Pull Requests bei GitHub arbeiten ohne die Erweiterung unverändert.
  - Prüfung: standard · Probe „Entfernen“ für `azure-devops`; bestehende Tests der Pull Requests · manual
- [ ] Das Verhalten im Fenster ist unverändert.
  - Prüfung: standard · betroffene E2E-Journeys · manual

## Comments

- 2026-12-25: Angelegt nach Pull Request #336: Die Ziele der neuen Einträge sind Vorschlag V24 der Einordnung.
