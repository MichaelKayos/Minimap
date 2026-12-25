# 72: interactions ohne technische Einträge; seine eigenen Ports sind unter `ports` angemeldet

**What to build:** `interactions` bezieht Plattform, App-Dateien, Protokoll, Fenster, Einstellungen, Dateien und den Speicherdialog über Host-Dienste. Seine eigenen Ports (neun auf diesem Branch, sieben nach Pull Request #351) bleiben eigene Ports und werden unter `ports` angemeldet.

**Type:** task

**Blocked by:** 65, 66, app-rahmen/140, app-rahmen/122, 95

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 10 · Entscheidungen 86, 137, 140, 209, 214

**Anforderungen:** A10

Einträge, die dieses Ticket entfernt (8 von 122 in `tests/lint/core-glieder-erlaubt.ts`, Stand dieses Branches): `interactions`: `platform`, `appFiles`, `log`, `registry`, `scopes`, `settings`, `files`, `system`. Ziel je Eintrag: [Tabelle der Einordnung](../../architecture/research/einordnung/e-host-dienste.md). Vor dem Bau wird gegen `main` neu gezählt; ein Eintrag ohne Ziel hält das Ticket an (E209). Die Ports stehen seit 63 in der Liste und fallen mit ihr in 93; auf #351 fehlen `canonicalPath` und `interactionsTool` (`src/main/ipc/plugins/interactions/parts.ts:66-98` auf #351). `operationsOn`: `interactions/index.ts:300` und `interactions/operations.ts:83-98` auf #351. Für `networkTransport` gibt es nach der Erhebung heute keinen Adapter.

**Wartet auf die dritte Prüfung des Entwurfs:** zweiter [Bericht](../../architecture/research/einordnung/m-zweite-pruefung-host-dienste.md), Befunde N1 bis N21. Die dritte Fassung der [Einordnung](../../architecture/research/einordnung/e-host-dienste.md) arbeitet sie und die Entscheidungen E209 bis E218 ein; die Kriterien folgen ihr. Die dritte Prüfung vom 25. Dezember 2026 hat die dritte Fassung nicht bestanden: kein P0, drei P1 ([Bericht](../../architecture/research/einordnung/o-dritte-pruefung-host-dienste.md)). Die Antworten des Nutzers stehen in E225 bis E233 und sind in der vierten Fassung eingearbeitet. Die schmale Nachprüfung gegen die drei P1 ist bestanden; das Ticket ist freigegeben (E230).

## Abnahmekriterien

- [ ] `interactionsDefault` und `interactionsSkill` liest die Erweiterung über `settings` mit `watch`; ein Wechsel der Vorgabe wirkt sofort wie heute. Auch die Wahl je Umgebung (heute das Dokument `settings` in `interaction-settings.json`) liest sie dort und schreibt sie nur über die Operation `settings.set` mit dem Aufrufer der Anfrage (E214). Nach Pull Request #351 liest `operationsOn` (`interactionsOn`) dieselben Werte über den Dienst, um dem Tor zu sagen, für welche Umgebung die Operationen der Erweiterung an sind.
  - Prüfung: critical · Test: Vorgabe ändern, Wirkung ohne Neustart; Test: Wahl einer Umgebung ändern, das Tor antwortet für sie mit `extension-off`; Test: Schreiben der Wahl aus einem Takt wird abgewiesen · manual
- [ ] Die Ports aus `InteractionPorts` sind unter `ports` angemeldet, und der Haupt-Teil bekommt nur diese; ein Port ohne Adapter ist entfernt.
  - Prüfung: standard · Typecheck; Regeltest der Erlaubnisliste nennt sie unter `ports` · manual
- [ ] Die Einträge aus dem Hinweis stehen nicht mehr in `tests/lint/core-glieder-erlaubt.ts`, gezählt gegen `main` beim Start des Tickets; kein neuer kommt dazu. Hält die Erweiterung dann einen Eintrag, für den die Einordnung kein Ziel nennt, hält das Ticket an und nennt ihn unter `## Comments` (E209).
  - Prüfung: standard · Regeltest `tests/lint/core-glieder.test.ts` läuft mit der kürzeren Liste; Zählung je Erweiterung im Ticket · manual
- [ ] Die Probe „Entfernen“ läuft für `interactions`.
  - Prüfung: standard · Probe „Entfernen“ je genannter Erweiterung · manual
- [ ] Das Verhalten im Fenster ist unverändert.
  - Prüfung: standard · betroffene E2E-Journeys · manual

## Comments
