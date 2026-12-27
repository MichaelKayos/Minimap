---
stage: verify
---
# 115: MessagePort-Transport für den Erweiterungs-Host

**Früher:** `architecture/115`

**What to build:** Setzt `ConnectionIpc` mit `MessageChannelMain` unter `src/main/adapters/electron/` um, damit der Erweiterungs-Host aus erweiterungen/12 als Verbindung der Art `extension-host` mit dem Router spricht; die Berechtigung ist der Port selbst, ohne Listener und ohne Token.

**Type:** task

**Blocked by:** 114

**Status:** ready-for-agent

Plan: [Kern und Client](../specs/kern-und-client.md), [ADR 0024](../../../docs/adr/0024-ein-vertrag-ueber-jede-verbindung-kein-daemon.md).

## Abnahmekriterien

- [x] Adapter unter `src/main/adapters/electron/`; der Zusammenbau gibt eine Seite des Kanalpaars nur an den `utilityProcess`, den er selbst startet.
  - Beleg: test · tests/unit/main/adapters/electron/extension-host-port.test.ts („gibt die eine Seite des Kanalpaars nur dem Prozess, den start selbst gestartet hat“) grün im Endlauf · 981d9d37c
- [x] Endet der Prozess oder schließt der Port, endet die Verbindung und ihr Bereich (Test mit einem Prozess, der abstürzt).
  - Beleg: test · extension-host-port.test.ts (Absturz des Prozesses, Port schließt, Worker-Thread stürzt ab) grün im Endlauf · 981d9d37c
  - Beleg: test · E2E erweiterung-abgestuerzt (Fake) grün · 6be2c25db
- [x] Beide Konformitätssuiten (Client und Server) laufen für den Adapter; die Clientseite im Host-Prozess nutzt `process.parentPort` nur im Einstieg (Lint `allowedCalls`).
  - Beleg: test · extension-host-port.test.ts (connectionIpcConformance), tests/unit/main/ipc/extension-host-port.test.ts (transportConformance); tests/lint/erweiterungs-host.test.ts (parentPort nur im Einstieg) grün im Endlauf · e9c575495
- [x] Zone `extension-host` in `.fallowrc.jsonc` (nur `shared`), falls erweiterungen/12 den Ordner noch nicht angelegt hat; sonst mit dessen Zone abgestimmt.
  - Beleg: befehl · Zone extension-host (nur shared) in .fallowrc.jsonc, fallow-Grenzen ohne Befund · e9c575495
- [ ] `npm run check` und `npm run quality:change` ohne neuen Befund.

## Comments

Gehört vor erweiterungen/12 (PR #49): Dort sollte `**Blocked by:** architecture/115` stehen, sobald der PR in `main` ist. Risiko: Electron-Version und `MessagePortMain` in E2E; vorher im Spike erweiterungen/02 klären, wer den Host-Prozess startet.

2026-12-17 (Orchestrator): Triage durch den Nutzer: im Lauf von implement-feature für PR #49 (Bereich erweiterungen mit architecture/112–115).

2026-12-17 (Orchestrator): Hinweise aus 114: Der Adapter setzt `ConnectionIpc` (src/main/ports/connection-ipc.ts) um, je Kanalpaar `listener({ kind: 'extension-host', post, receive, close })`. Ein MessagePort trägt keinen Grund beim Schließen; der Adapter schickt ihn selbst als letzte Nachricht (etwa `{ close: reason }`) getrennt von den Rahmen. Vorlage `streamOf(port)` in tests/unit/main/ipc/frames-round-trip.test.ts. Beide Suiten laufen für den Adapter: `connectionIpcConformance` (tests/connection-ipc/conformance.ts) und `transportConformance` mit `connectFrames` als Fabrik. `router.serve` braucht `build` (eine Build-Kennung des Kerns fehlt noch, etwa Version plus Commit), `boot`, `scopes` und `opened`.

2026-12-17 (Orchestrator): gebaut in Welle 8 (Lauf PR #49), Prüfung am Ende. Commits b0bb7dfa3, 981d9d37c, e9c575495, 1520a3c04, 123bea2b8, 1785510a2. Gezielt 1328 Tests grün, Lint-Tests 129; tsc, vue-tsc, oxlint einzeln grün (im Verbund tsgolint-Absturz, Speicher); quality:change ohne neuen Befund (Warnung weakened-tests wegen neuem Einstieg src/extension-host/index.ts, blockiert nicht); fallow-Grenzen ohne Befund. Entscheidungen: Hülle `{ frame }`/`{ close }` über den Port; der Kern nennt dem Host seinen Build mit der Übergabe (bis es eine Build-Kennung gibt); Zone `extension-host` nur shared; `process.parentPort` per Lint nur im Einstieg. Zusätzlich angefasst: grenzen.test.ts erlaubt utilityProcess auch in main/adapters/electron (ADR 0024). Nur E2E/real belegbar: Nachricht direkt vor close() kommt an, parentPort liefert event.ports, postMessage mit Port vor spawn.

2026-12-18 (Orchestrator): Übergabe in die Prüfspalte, 4 von 5 Kriterien abgehakt. Endergebnisse (lokal, Linux, seriell, HEAD 6be2c25db): format, typecheck (mit vue-tsc), oxlint und ESLint (in Teilen) sauber; quality:static sauber; quality:change --base origin/main ohne Befund; Vitest node 10042 (26 übersprungen), node-io 159, dom 4004, renderer-node 2927, ssr 167, clickdummy 44, lint 453; build mit Budget, build:e2e grün; E2E (Fake) 176/176. CI (Hilfszweig ci/erweiterungen-bau): Linux, macOS und ESLint grün; Windows grün, der Test des MCP-Server-Modus nach d705df8a7; letzter CI-Lauf 50238128742 auf 6be2c25db ganz grün (Linux, macOS, Windows mit MCP-Server-Modus, ESLint). Nicht gelaufen (Speicher): `npm run check` mit Coverage in einem Zug und `check:full` (gepackte Fuses). Flakes: preview-watch unter Windows (unverändert), Zeitpunkt der Zustellung der Inbox unter Windows (`delivery.test.ts`, im zweiten Lauf grün). Offen: Kriterium 5: quality:change ohne Befund, aber `npm run check` lief nicht als Ganzes mit Coverage. Von Hand prüfen: MessagePort in der gepackten App (Nachricht direkt vor close(), event.ports im Hilfsprozess). Offene P2: Die Build-Prüfung ist tautologisch (Build = App-Version).
