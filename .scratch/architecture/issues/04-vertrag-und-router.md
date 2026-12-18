# 04: Vertrag und Router (Arbeitspaket 1.1)

**Früher:** `technik/13`, davor `architektur/09`

**What to build:** `shared/contract/` mit `request`, `message` und `event`. `ipc/router.ts` prüft bei jeder Anfrage den Absender (Hauptrahmen eines Fensters der App) und die Eingabe. Das Preload-Skript leitet `window.minimap` aus dem Vertrag ab. Heute braucht ein Kanal vier handgepflegte Stellen, und die Typen sind im Hauptprozess nur behauptet (Befund B1 im [Review](../../../docs/review/review.md)). Skizze der Interfaces: Abschnitt 2.4 im [Plan](../../../docs/review/spec.md). Bezug: Plan, Phase 1, Arbeitspaket 1.1.

**Blocked by:** terminal/03, testarchitektur/52, infrastructure/04, testarchitektur/55, testing/01, reliability/01, quality/02, quality/03 (Phase 0); Entscheidung E-1 (kleine Schema-Bibliothek oder eigene Prüf-Funktionen), festzuhalten als ADR unter `docs/adr/`

**Status:** resolved

- [x] Entscheidung E-1 ist gefallen und steht als ADR unter `docs/adr/`
- [x] Ein Bereich (Vorschlag: Umgebungen) läuft über den Vertrag
- [x] Ein Test schickt eine falsch geformte Eingabe und bekommt einen Fehler, ohne dass der Handler läuft

## Comments

- `needs-info`, bis E-1 entschieden ist. Empfehlung des Plans: Schema-Bibliothek, nur für die Richtung Oberfläche → Hauptprozess.
- **E-1 entschieden (3. Dezember 2026):** Valibot, nur für die Richtung Oberfläche → Hauptprozess. ADR [0002](../../../docs/adr/0002-valibot-fuer-den-ipc-vertrag.md).
- **Umgesetzt:** `shared/contract/define.ts` mit `request`, `message`, `event`, `none`, `type<T>()` und den abgeleiteten Typen `InputOf`, `OutputOf`, `ValueOf`. `shared/contract/environments.ts` mit `recent`, `choose`, `open` (nicht leerer Text) und `recentChanged`. `main/ipc/router.ts` prüft Absender und Eingabe und gibt mit `dispose()` wieder frei; `main/ipc/sender.ts` lässt nur den Hauptrahmen eines App-Fensters zu; `main/ipc/publish.ts` schickt Ereignisse aus dem Vertrag. `preload/contract.ts` leitet `invoker` und `listener` aus den Einträgen ab, `MinimapApi` nimmt für die vier Aufrufe die Typen aus dem Vertrag. Die vier Kanäle sind aus `shared/channels.ts` entfernt. Die Oberfläche selbst blieb unverändert; Namensräume kommen mit 1.3.
- **Abweichungen:** `windowEnvironment` bleibt vorerst im alten Weg; es gehört eher zum Fenster als zu den Umgebungen und zieht mit 1.3 um. Die Fehlermeldung bei falscher Eingabe nennt nur, was erwartet war, nicht den empfangenen Wert: Valibots eigene Zusammenfassung enthält ihn, und die Meldung geht ins Protokoll (gefunden beim Rauchtest der gepackten App, Test dazu). Valibot wird ins Preload-Skript gebündelt (`externalizeDeps.exclude`), weil ein Preload-Skript in der Sandbox kein Paket laden kann.
- **Geprüft:** `router.test.ts` (10 Fälle), darunter falsche Eingaben für `environments.open` (`undefined`, `''`, `42`, Objekt): Fehler, Handler läuft nicht. Gepackte App (`build:win`, Seiten-Debugger): `recentEnvironments()` lieferte die Liste, `openEnvironment(42)` wurde abgelehnt und protokolliert. `npm run typecheck`, `npm run lint` grün; `npm test` 441 bestanden, 11 übersprungen, `file-list.test.ts` wie zuvor `EPERM: symlink`; `npm run test:e2e` 50 bestanden, 1 rot („speichert eine Diagnoseaufzeichnung …“, wie vor diesem Branch). Unter macOS nicht geprüft.
