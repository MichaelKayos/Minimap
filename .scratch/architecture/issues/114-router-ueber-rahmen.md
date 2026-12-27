---
stage: verify
---
# 114: Router über Rahmen, mit Konformitätssuite der Serverseite

**Früher:** `architecture/114`

**What to build:** Legt die Rahmen `hello`/`welcome`/`req`/`res`/`err`/`msg`/`evt` als Schemas in `src/shared/contract/frames.ts` fest und gibt dem Router eine zweite Naht `ConnectionIpc`, über die ein Adapter Verbindungen mit einem geordneten Strom anmeldet.

**Type:** task

**Blocked by:** 113

**Status:** ready-for-agent

Plan: [Kern und Client](../specs/kern-und-client.md), [ADR 0024](../../../docs/adr/0024-ein-vertrag-ueber-jede-verbindung-kein-daemon.md).

## Abnahmekriterien

- [x] Rahmen als Valibot-Schemas; ein Rahmen, der nicht passt, schließt die Verbindung mit Grund aus geschlossener Menge. Vor `welcome` läuft keine Anfrage. `build` ungleich dem Kern: Verbindung abgelehnt.
  - Beleg: test · tests/unit/shared/contract/frame-transport.test.ts (invalid-frame, Ablehnung mit Grund), Suite tests/connection-ipc/conformance.ts grün im Endlauf · d2d6a852e
- [x] Clientseite: ein `Transport` über einen Strom von Rahmen in `src/shared/contract/`, ohne Node und Electron; er besteht `tests/unit/shared/contract/transport-conformance.ts`.
  - Beleg: test · tests/unit/main/ipc/frame-transport.test.ts (transportConformance über Rahmen) grün im Endlauf · c2f7b7ebd
- [x] Serverseite: neue Konformitätssuite für `ConnectionIpc` (Reihenfolge, Ereignis vor Antwort, markierte Fehler, unbekannter Kanal, Schließen beendet den Bereich).
  - Beleg: test · tests/connection-ipc/conformance.ts, gelaufen für Speicher und MessagePort grün im Endlauf · d2d6a852e
- [x] Rundlauf über `MessageChannel` von Node mit echtem Router und echtem `createApi`, `checkOutgoing` für jedes Ergebnis.
  - Beleg: test · tests/unit/main/ipc/frames-round-trip.test.ts (echter Router, createApi, checkOutgoing) grün im Endlauf · 8ba9fdd00
- [x] Der Weg über `ipcMain` bleibt unverändert; die App hat noch keinen Client über Rahmen.
  - Beleg: commit · ipcMain-Weg und compose.ts unverändert, zweite Naht `router.serve`; den ersten Client über Rahmen brachten 115 und erweiterungen/12 · c25e8b9bd

## Comments

Risiko: die Reihenfolge. Der Kern muss Ereignisse und Antworten in den Strom schreiben, in der Reihenfolge, in der sie entstehen; ein Puffer je Art bräche die Zusage aus `client.ts`. Die Suite prüft das ausdrücklich.

2026-12-17 (Orchestrator): Triage durch den Nutzer: im Lauf von implement-feature für PR #49 (Bereich erweiterungen mit architecture/112–115).

2026-12-17 (Orchestrator): gebaut in Welle 7 (Lauf PR #49), Prüfung am Ende. Commits d2d6a852e, c2f7b7ebd, 8ba9fdd00, 6e6d47583, c25e8b9bd. check:fast: Vitest 9568 grün; tsc, vue-tsc, oxlint einzeln grün; quality:change und fallow-Grenzen ohne Befund. Entscheidungen: zweite Naht als `router.serve(ipc, …)` (compose.ts und ipcMain-Weg unverändert); über Rahmen kein `isAppFrame`, Berechtigung ist der Strom; Grund des Schließens an der Naht (`FrameStream.close(reason)`), kein `bye`-Rahmen; `build` gibt der Aufrufer vor (noch keine Build-Kennung im Kern); `token` gelesen, nicht geprüft (118). Abweichung: transport-conformance.ts mit asynchroner Fabrik und `vi.waitFor` beim Abmelden, Erwartungen gleich.

2026-12-18 (Orchestrator): Übergabe in die Prüfspalte, 5 von 5 Kriterien abgehakt. Endergebnisse (lokal, Linux, seriell, HEAD 6be2c25db): format, typecheck (mit vue-tsc), oxlint und ESLint (in Teilen) sauber; quality:static sauber; quality:change --base origin/main ohne Befund; Vitest node 10042 (26 übersprungen), node-io 159, dom 4004, renderer-node 2927, ssr 167, clickdummy 44, lint 453; build mit Budget, build:e2e grün; E2E (Fake) 176/176. CI (Hilfszweig ci/erweiterungen-bau): Linux, macOS und ESLint grün; Windows grün, der Test des MCP-Server-Modus nach d705df8a7; letzter CI-Lauf 50238128742 auf 6be2c25db ganz grün (Linux, macOS, Windows mit MCP-Server-Modus, ESLint). Nicht gelaufen (Speicher): `npm run check` mit Coverage in einem Zug und `check:full` (gepackte Fuses). Flakes: preview-watch unter Windows (unverändert), Zeitpunkt der Zustellung der Inbox unter Windows (`delivery.test.ts`, im zweiten Lauf grün). Von Hand prüfen: nichts Eigenes. Offene P2: Die Build-Prüfung ist tautologisch (Build = App-Version).
