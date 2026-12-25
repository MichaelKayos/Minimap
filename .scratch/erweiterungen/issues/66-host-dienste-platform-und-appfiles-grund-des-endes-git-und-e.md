# 66: Host-Dienste `platform` und `appFiles`, Grund des Endes: Git und extension-development ohne technische Einträge

**What to build:** `platform` nennt die Kennung der Plattform, `appFiles` die Pfade in App-Daten und App-Ordner, und der Bereich einer Erweiterung sagt, ob er wegen Abschalten oder Beenden endet. `files` nimmt als Wurzel auch die Antwort eines Ordnerdialogs. Was Git heute über `platform` von der Git-Installation erfährt, wird ein eigener Port.

**Type:** task

**Blocked by:** 65, 95

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 10 · Entscheidungen 86, 137, 138, 163, 191, 237

**Anforderungen:** A10

Einträge, die dieses Ticket entfernt (10 von 122 in `tests/lint/core-glieder-erlaubt.ts`, Stand dieses Branches): `git`: `registry`, `system`, `scopes`, `platform`; `extension-development`: `appFiles`, `files`, `platform`, `registry`, `system`, `quitting`. Ziel je Eintrag: [Tabelle der Einordnung](../../architecture/research/einordnung/e-host-dienste.md). Vor dem Bau wird gegen `main` neu gezählt; ein Eintrag ohne Ziel hält das Ticket an (E209). Belege für den Port von Git: `src/main/ipc/plugins/git/routes/git-actions.ts:75,106`, `routes/git-bar-routes.ts:22`; Signatur in Abschnitt 3 der Einordnung (`platform`). Nicht dabei ist `appFiles` von `canvas` (seit Pull Request #79): Es fällt schon in 57 und wird dort ein eigener Port, weil dieses Ticket über 95 an 57 hängt.

**Wartet auf die dritte Prüfung des Entwurfs:** zweiter [Bericht](../../architecture/research/einordnung/m-zweite-pruefung-host-dienste.md), Befunde N1 bis N21. Die dritte Fassung der [Einordnung](../../architecture/research/einordnung/e-host-dienste.md) arbeitet sie und die Entscheidungen E209 bis E218 ein; die Kriterien folgen ihr. Die dritte Prüfung vom 25. Dezember 2026 hat die dritte Fassung nicht bestanden: kein P0, drei P1 ([Bericht](../../architecture/research/einordnung/o-dritte-pruefung-host-dienste.md)). Die Antworten des Nutzers stehen in E225 bis E233 und sind in der vierten Fassung eingearbeitet. Die schmale Nachprüfung gegen die drei P1 ist bestanden; das Ticket ist freigegeben (E230).

Aus der dritten Prüfung (Befunde 8 und 14): Die drei Dialoge von `system`, die eine Wurzel ausstellen, nehmen den Kontext der Anfrage statt ihrer Seite; der Host vermerkt an der Wurzel die Anfrage, damit `settings.setChosen` sie erkennt (Vorschlag V6 der Einordnung, Abschnitt 3, `system`). Die Regel für einen gewählten Ordner in einem gesperrten Ordner in Kriterium 3 ist die strengere von zweien; der Nutzer hat sie mit E237 entschieden.

## Abnahmekriterien

- [ ] `platform` nennt die Kennung der Plattform. `appFiles` (`file`, `bundled`, `info`) gibt es nur für Kern-Erweiterungen (E137).
  - Prüfung: standard · Typtest; Test mit dem Fake des Ports · manual
- [ ] Der Bereich der Erweiterung nennt beim Ende den Grund `quit` oder `switched-off`, ohne Anforderung. `extension-development` lässt beim Beenden die Grant-Dateien stehen und schreibt nur beim Abschalten `switched-off`.
  - Prüfung: standard · Test je Grund · manual
- [ ] `files` nimmt die Antwort von `system.chooseFolder` als Wurzel der Art `chosen`; sie endet mit dem Bereich des Aufrufers und wird nicht gespeichert. Ein Pfad, den kein Dialog geliefert hat, wird abgewiesen (E138). Die Sperre zählt in einem gewählten Ordner den Pfad relativ zu ihm; bei einer gewählten Datei prüft sie den Namen der Datei (E191). Ist der gewählte Ordner selbst ein gesperrter Ordner oder liegt er unter einem, ist jedes Schreiben in dieser Wurzel gesperrt; für eine gewählte Datei gilt dasselbe für den Ordner, in dem sie liegt. Lesen bleibt frei (E237).
  - Prüfung: critical · Test mit gewähltem und mit freiem Pfad; Test: Bereich endet, Wurzel wird abgewiesen; Test: Speichern in eine gewählte Datei namens `.mcp.json` und Schreiben nach `.claude/` in einem gewählten Ordner werden abgewiesen; Test: Schreiben in einen gewählten Ordner, der `.claude` ist oder darunter liegt, wird abgewiesen, Lesen dort geht · manual
- [ ] `gitSupport.check`, `gitSupport.onChange` und `gitTerminal` ruft Git über den eigenen Port `gitHost` an `context.ports` (57); `platform` trägt nur `id`. Die Liste bekommt dafür keinen Eintrag.
  - Prüfung: standard · Typecheck; Test der Git-Leiste mit dem Fake des Ports · manual
- [ ] Die Einträge aus dem Hinweis stehen nicht mehr in `tests/lint/core-glieder-erlaubt.ts`, gezählt gegen `main` beim Start des Tickets; kein neuer kommt dazu. Hält die Erweiterung dann einen Eintrag, für den die Einordnung kein Ziel nennt, hält das Ticket an und nennt ihn unter `## Comments` (E209).
  - Prüfung: standard · Regeltest `tests/lint/core-glieder.test.ts` läuft mit der kürzeren Liste; Zählung je Erweiterung im Ticket · manual
- [ ] Die Probe „Entfernen“ läuft für `git`, `extension-development`.
  - Prüfung: standard · Probe „Entfernen“ je genannter Erweiterung · manual
- [ ] Das Verhalten im Fenster ist unverändert.
  - Prüfung: standard · betroffene E2E-Journeys · manual

## Comments
