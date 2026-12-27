# 06: Bereiche auf den Vertrag umziehen (Arbeitspaket 1.3)

**Früher:** `technik/15`, davor `architektur/11`

**What to build:** Die Bereiche Sessions, Terminal, Explorer, Vorschau, Suche und Neue Session ziehen auf den Vertrag um, je einer pro Pull Request. Dabei bekommt die API Namensräume (`window.minimap.sessions.list()`). Beide Seiten ändern sich im selben Commit, eine Übergangsschicht braucht es nicht. Befund B2 im [Review](../../../docs/review/review.md). Bezug: [Plan](../../../docs/review/spec.md), Phase 1, Arbeitspaket 1.3.

**Blocked by:** [04](04-vertrag-und-router.md), [05](05-fenster-bereich-und-disposable.md)

**Status:** resolved

- [x] Sessions laufen über den Vertrag
- [x] Terminal läuft über den Vertrag
- [x] Explorer läuft über den Vertrag
- [x] Vorschau läuft über den Vertrag
- [x] Suche läuft über den Vertrag
- [x] Neue Session läuft über den Vertrag
- [x] `shared/channels.ts` und `shared/api.ts` sind leer und entfallen
- [x] `main/index.ts` registriert keinen Handler mehr selbst

## Comments

- Je Bereich ein Pull Request. Das Ticket bleibt offen, bis alle sechs umgezogen sind.
- **Umgesetzt (3. und 4. Dezember 2026), je Bereich ein Commit auf `codex/windows-diagnostics`:** zuerst die Namensräume (`ApiOf` in `shared/contract/define.ts`, `apiOf` im Preload-Skript; Umgebungen als `window.minimap.environments`), dann Sessions, Neue Session, Terminal, Explorer, Vorschau, Suche und zuletzt `app` (Claude-Prüfung, Umgebung des Fensters, Startseite). `shared/contract/index.ts` fasst alle Bereiche zusammen; `MinimapApi` und `window.minimap` entstehen daraus. Ereignisse heißen in der API `on…` (`sessions.onChanged`). Die Handler stehen je Bereich in `main/ipc/routes/`; `main/index.ts` ruft nur noch `route…(router, …)` auf. Ereignisse gehen über `publish`. `shared/channels.ts` und `shared/api.ts` sind gelöscht.
- **Abweichungen:** Je Bereich ein Commit statt ein Pull Request, alle auf demselben Branch. Eingaben mit mehreren Werten sind jetzt ein Objekt (`sessions.stop({ sessionId, title, requestId })`). Die Ausgabe der Terminals bleibt ein eigenes Ereignis außerhalb von `terminal` (`terminalData`), weil das Preload-Skript sie je Session zuordnet (`terminal.onData(sessionId, …)`, Ticket quality/03). Die Handler bekommen weiter die `WebContents` des Absenders, nicht den Fenster-Bereich mit `environment` und `publish` aus der Skizze: Das zieht erst mit dem Umbau der Fachlogik weg von `WebContents` (A5). Die Routen bekommen `platform` vom Einstieg, weil der E2E-Bau nur Importe von `./platform` und `../platform` ersetzt. Strenger als vorher: Eingaben, die das Schema nicht erfüllt, werden abgewiesen und protokolliert statt umgewandelt oder gefiltert (etwa eine Ordnerliste mit Zahlen, eine Terminalgröße unter 1). Wo eine Komponente neu auf die API zugreift, nimmt sie `app/api.ts` (EnvironmentView); die übrigen Stellen greifen bis Arbeitspaket 5.1 weiter über `window.minimap` zu.
- **Geprüft:** Je Bereich ein Test des Vertrags (`shared/contract/*.test.ts`, falsche Eingaben werden abgewiesen) und `preload/contract.test.ts` (Kanäle, `on…`, abgeleitete Typen). Nach jedem Commit `npm run typecheck`, `npm run lint`, `npm test` und `npm run test:e2e`; zuletzt: Unit 474 bestanden, 11 übersprungen, `file-list.test.ts` wie zuvor `EPERM: symlink`; E2E 50 bestanden, 1 rot („speichert eine Diagnoseaufzeichnung …“, rot schon vor diesem Branch). Unterwegs fiel `tests/lint/grenzen.test.ts` zweimal mit Zeitüberschreitung beim ersten ESLint-Aufruf aus; der Test hat jetzt 30 Sekunden (eigener Commit). Die gepackte App und macOS sind nicht geprüft.
