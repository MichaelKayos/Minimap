# 93: `CoreContext.core` entfernen: Die Erlaubnisliste fällt, eine Grenze hält die Haupt-Teile

**What to build:** Kein Haupt-Teil einer Kern-Erweiterung bekommt mehr `core`. Die Erlaubnisliste und ihr Regeltest fallen; an ihre Stelle tritt die Grenze, die einem Haupt-Teil jeden Import aus `src/main` außer Plugin-API, Ports und eigenen Ordnern verbietet.

**Type:** task

**Blocked by:** 63, 57, 65, 66, 67, 68, 70, 71, 72, 73, 58, 76, 77, 78, 79, 80, 81, 82, 83, 84, 85, 88, 89, 90, 91, 92, 95, azure-devops/19

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 10 · Entscheidungen 86, 137, 140, 162, 183

**Anforderungen:** A10

Einträge, die mit der Liste fallen (7 von 122 in `tests/lint/core-glieder-erlaubt.ts`, Stand dieses Branches): `system-monitor`: `ports.processMetrics`, `ports.systemProcesses`; `design-studio`: `ports.captureStore`; `inbox`: `ports.inboxHost`, `ports.inboxJournal`; `pull-requests`: `ports.pullRequestGit`, `ports.prPersonalGit`. Ziel je Eintrag: [Tabelle der Einordnung](../../architecture/research/einordnung/e-host-dienste.md). Vor dem Bau wird gegen `main` neu gezählt; ein Eintrag ohne Ziel hält das Ticket an (E209). Sie bleiben eigene Ports; die Lint-Regel zählt sie heute als Glieder `ports.<name>` von `core` (`tests/lint/core-glieder.test.ts:44-48`), deshalb fallen sie erst hier. Gemeint ist die Liste `tests/lint/core-glieder-erlaubt.ts`; Pull Request #357 führt eine eigene „Erlaubnisliste“ der Importe des Rahmens (seine Tickets 17 und 63), die dieses Ticket nicht berührt. Kommt mit Pull Request #333 das Glied `machine` von `pull-requests` dazu, braucht es vor diesem Ticket ein Ziel.

**Wartet auf die dritte Prüfung des Entwurfs:** zweiter [Bericht](../../architecture/research/einordnung/m-zweite-pruefung-host-dienste.md), Befunde N1 bis N21. Die dritte Fassung der [Einordnung](../../architecture/research/einordnung/e-host-dienste.md) arbeitet sie und die Entscheidungen E209 bis E218 ein; die Kriterien folgen ihr. Die dritte Prüfung vom 25. Dezember 2026 hat die dritte Fassung nicht bestanden: kein P0, drei P1 ([Bericht](../../architecture/research/einordnung/o-dritte-pruefung-host-dienste.md)). Die Antworten des Nutzers stehen in E225 bis E233 und sind in der vierten Fassung eingearbeitet. Die schmale Nachprüfung gegen die drei P1 ist bestanden; das Ticket ist freigegeben (E230).

## Abnahmekriterien

- [ ] `CoreContext.core`, `coreFields` und die `Core`-Schnittstellen der Erweiterungen sind entfernt.
  - Prüfung: standard · Typecheck; Suche nach `coreFields` ohne Treffer · manual
- [ ] Die sieben eigenen Ports aus dem Hinweis und die Ports aus 72, 73, 66 und 68 nennt jede Erweiterung unter `ports` in ihren Daten; ihr Haupt-Teil bekommt sie als `context.ports`, nicht unter `core`. Eine Regel vergleicht die Namen unter `ports` mit den Adaptern in `pluginPorts`: Ein Port ohne Adapter scheitert, ein Adapter ohne Nennung auch.
  - Prüfung: standard · Typtest; Regeltest mit gutem und schlechtem Fall · manual
- [ ] `tests/lint/core-glieder.test.ts` und `tests/lint/core-glieder-erlaubt.ts` sind entfernt. Die Ausnahmeliste aus 64 ist leer, und die Grenze steht in `.fallowrc.main.jsonc`.
  - Prüfung: standard · Grenzprüfung der statischen Qualitätsprüfung ohne Befund an der Grenze · manual
- [ ] Ein Haupt-Teil nimmt außer seinem Kontext kein Argument aus dem Zusammenbau.
  - Prüfung: standard · Typtest der Signatur · manual
- [ ] `docs/architecture.md` nennt die Grenze in der Tabelle der Prüfer; der Plan führt den Zielwert von A10 als erreicht.
  - Prüfung: standard · Dokumente im Diff · manual
- [ ] Die Probe „Entfernen“ läuft für jede Kern-Erweiterung.
  - Prüfung: standard · Probe „Entfernen“ je Kern-Erweiterung · manual
- [ ] Das Verhalten im Fenster ist unverändert.
  - Prüfung: standard · betroffene E2E-Journeys · manual

## Comments

- 2026-12-25 (Einordnung von #336): Drei eigene Ports mehr fallen mit der Liste: `azure-devops`: `ports.azureDevOps`, `ports.azurePullRequestWrites`, `ports.azureOrigin`. Auch sie nennt die Erweiterung unter `ports` (Kriterium 2). azure-devops/19 ist neuer Blocker. Das Glied `capabilities` von `pull-requests` ist kein Port; es fällt in 81.
