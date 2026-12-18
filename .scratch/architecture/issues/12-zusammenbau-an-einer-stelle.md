# 12: Zusammenbau an einer Stelle (Arbeitspaket 2.4)

**Früher:** `technik/21`, davor `architektur/17`

**What to build:** `app/compose.ts` baut aus `HostPlatform`, `ClaudeCli`, `PtyFactory`, `Clock`, `Logger` und Pfaden die App. `main/index.ts` ruft nur noch das auf. Der E2E-Einstieg ruft dasselbe mit Ersatzteilen aus `tests/fakes/`. Heute ersetzen die E2E-Tests die Plattform über einen Vite-Alias mit regulärem Ausdruck (`tests/e2e/electron.vite.config.ts`); die echte Plattform-Schicht läuft in E2E darum nie, und ein Import mit anderem Pfad fällt still aus dem Ersatz heraus (Befunde A3 und A4 im [Review](../../../docs/review/review.md)). Das ist beim Umzug der Routen in Arbeitspaket 1.3 tatsächlich passiert: `ipc/routes/` importierte `../../platform` und bekam im E2E-Bau die echte Plattform. Bezug: [Plan](../../../docs/review/spec.md), Phase 2, Arbeitspaket 2.4.

**Blocked by:** [09](09-claude-cli-als-adapter.md), [11](11-platform-aufteilen.md)

**Status:** resolved

- [x] `tests/e2e/electron.vite.config.ts` enthält keinen `alias` mehr
- [x] Kein Modul außer `app/` importiert ein fertiges Plattform-Objekt
- [x] `main/index.ts` ruft nur `compose` auf; der E2E-Einstieg ruft dasselbe mit Ersatzteilen

## Comments

- Heute importieren `menu.ts`, `sessions/index.ts`, `explorer/context-menu.ts` und `index.ts` das fertige Objekt `platform`; die Routen in `ipc/routes/` bekommen es seit 1.3 schon vom Einstieg.
- **Umgesetzt (2026-12-04):** `main/app/compose.ts` enthält, was bisher in `main/index.ts` stand, und bekommt `AppParts` (`platform: HostPlatform`, `claudeData: ClaudeData`). `main/app/host-parts.ts` liefert die echten Bausteine; `main/index.ts` ist nur noch `compose(hostParts())`. `tests/e2e/main.ts` ruft `compose` mit `tests/fakes/platform.ts` (bisher `tests/e2e/platform.ts`) und dem echten `ClaudeData` über dem Testprofil. Der Alias ist weg; im E2E-Bau steht kein Code der echten Plattform mehr (geprüft: die Login-Shell aus `darwin.ts` fehlt in `out-e2e/main`).
- **Wie die Plattform jetzt hinkommt:** `sessions/index.ts` bekommt sie mit `initSessions({ platform, data })`, `menu.ts` mit `installMenu(host)`, `diagnostics.ts` mit `startDiagnostics(host)`, `explorer/context-menu.ts` über `routeExplorer(router, host)`, `stop-from-window.ts` über `StopDependencies.platform.id`, `new-session.ts` über ihren Parameter `platform` (jetzt mit `id`).
- **Durchsetzung:** ESLint `no-restricted-imports` verbietet den Wert `platform` aus `adapters/platform` außerhalb von `app/` (Typen bleiben erlaubt); `tests/lint/grenzen.test.ts` prüft das.
- **Abweichung vom Plan:** `compose` nimmt noch nicht `ClaudeCli`, `PtyFactory`, `Clock` und `Logger` als Bausteine. `ClaudeCli` entsteht weiter aus `platform` (`claudeCli(platform)` an den Aufrufstellen), node-pty und der Windows-Helfer kommen weiter per Import, Logger und Zeit ebenso. Für die Kriterien genügt die Plattform; die übrigen gehören zu Ticket 09 (zweite E2E-Stufe) bzw. Phase 3.
- **Geprüft:** `npm run typecheck`, `npm run lint` grün; `npm test` 644 bestanden, 7 übersprungen; `npm run test:e2e` 59/59.
