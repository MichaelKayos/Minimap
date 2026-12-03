# 17: Zusammenbau an einer Stelle (Arbeitspaket 2.4)

**What to build:** `app/compose.ts` baut aus `HostPlatform`, `ClaudeCli`, `PtyFactory`, `Clock`, `Logger` und Pfaden die App. `main/index.ts` ruft nur noch das auf. Der E2E-Einstieg ruft dasselbe mit Ersatzteilen aus `tests/fakes/`. Heute ersetzen die E2E-Tests die Plattform über einen Vite-Alias mit regulärem Ausdruck (`tests/e2e/electron.vite.config.ts`); die echte Plattform-Schicht läuft in E2E darum nie, und ein Import mit anderem Pfad fällt still aus dem Ersatz heraus (Befunde A3 und A4 im [Review](../../../docs/review/review.md)). Das ist beim Umzug der Routen in Arbeitspaket 1.3 tatsächlich passiert: `ipc/routes/` importierte `../../platform` und bekam im E2E-Bau die echte Plattform. Bezug: [Plan](../../../docs/review/spec.md), Phase 2, Arbeitspaket 2.4.

**Blocked by:** [14](14-claude-cli-als-adapter.md), [16](16-platform-aufteilen.md)

**Status:** ready-for-agent

- [ ] `tests/e2e/electron.vite.config.ts` enthält keinen `alias` mehr
- [ ] Kein Modul außer `app/` importiert ein fertiges Plattform-Objekt
- [ ] `main/index.ts` ruft nur `compose` auf; der E2E-Einstieg ruft dasselbe mit Ersatzteilen

## Comments

- Heute importieren `menu.ts`, `sessions/index.ts`, `explorer/context-menu.ts` und `index.ts` das fertige Objekt `platform`; die Routen in `ipc/routes/` bekommen es seit 1.3 schon vom Einstieg.
