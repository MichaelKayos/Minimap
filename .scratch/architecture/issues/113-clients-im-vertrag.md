---
stage: verify
---
# 113: Arten von Clients im Vertrag, geprüft im Router

**Früher:** `architecture/113`

**What to build:** Gibt Einträgen des Vertrags ein optionales `clients` (Vorgabe nur `window`) und lässt den Router vor jedem Handler die Art der Verbindung prüfen; eine fremde Art bekommt `refused` mit Art, kein Handler läuft.

**Type:** task

**Blocked by:** 112

**Status:** ready-for-agent

Plan: [Kern und Client](../specs/kern-und-client.md), [ADR 0024](../../../docs/adr/0024-ein-vertrag-ueber-jede-verbindung-kein-daemon.md).

## Abnahmekriterien

- [x] `clients` in `src/shared/contract/define.ts`; ohne Angabe nur `window`. Der Typ von `AreaHandlers` gibt Handlern ohne `extension-host`/`local` eine `WindowConnection`.
  - Beleg: test · tests/unit/main/ipc/router-connection.test.ts („ohne `clients` nimmt ein Eintrag nur Fenster an“) grün im Endlauf · 15aa1874b
- [x] Tabelle über den ganzen Vertrag (Unit-Test): Jeder Eintrag ohne `clients` ist für `extension-host` und `local` verweigert; `terminal.*` und `shell.*` sind nie freigeschaltet.
  - Beleg: test · tests/unit/main/ipc/contract-clients.test.ts (Tabelle über den ganzen Vertrag; terminal.* und shell.* nie frei) grün im Endlauf · 15aa1874b
- [x] Die Prüfung steht im Router vor der Prüfung der Eingabe; die Ablehnung hat eine Art aus `FailureKind` und steht ohne Eingabe im Protokoll.
  - Beleg: test · router-connection.test.ts („vor der Prüfung der Eingabe“, „protokolliert ohne die Eingabe“) grün im Endlauf · 15aa1874b
- [x] Noch kein Eintrag ist freigeschaltet: Die Freigaben für API v1 kommen mit erweiterungen/09.
  - Beleg: commit · beim Bau kein Eintrag freigeschaltet; die ersten Freigaben kamen wie geplant mit erweiterungen/09 · cddad266c

## Comments

Risiko: gering. Offene Frage: ob `clients` je Eintrag oder je Bereich reicht; je Eintrag ist feiner und für API v1 (nur lesen plus `update` mit `expect`) nötig.

2026-12-17 (Orchestrator): Triage durch den Nutzer: im Lauf von implement-feature für PR #49 (Bereich erweiterungen mit architecture/112–115).

2026-12-17 (Orchestrator): gebaut in Welle 2 (Lauf PR #49), Prüfung am Ende. Commits 15aa1874b, a28f710dd, e6610de17, 9b8ef8c7d, cddad266c. Neue FailureKind `refused`; `AppRouter` nimmt jede Verbindung, der Eintrag bestimmt den Typ. check:fast: typecheck grün, oxlint einzeln grün (im Verbund SIGKILL), Vitest 10426 grün, 2 Zeitüberschreitungen in kit.test.ts unter Last (einzeln 11/11). quality:change ohne Befund. Fünf Testdateien ergänzen `kind: 'window'` an gecasteten Ersatz-Absendern. Hinweis für erweiterungen/09: die Probe „noch kein Eintrag ist freigeschaltet“ in contract-clients.test.ts fällt mit der ersten Freigabe.

2026-12-18 (Orchestrator): Übergabe in die Prüfspalte, 4 von 4 Kriterien abgehakt. Endergebnisse (lokal, Linux, seriell, HEAD 6be2c25db): format, typecheck (mit vue-tsc), oxlint und ESLint (in Teilen) sauber; quality:static sauber; quality:change --base origin/main ohne Befund; Vitest node 10042 (26 übersprungen), node-io 159, dom 4004, renderer-node 2927, ssr 167, clickdummy 44, lint 453; build mit Budget, build:e2e grün; E2E (Fake) 176/176. CI (Hilfszweig ci/erweiterungen-bau): Linux, macOS und ESLint grün; Windows grün, der Test des MCP-Server-Modus nach d705df8a7; letzter CI-Lauf 50238128742 auf 6be2c25db ganz grün (Linux, macOS, Windows mit MCP-Server-Modus, ESLint). Nicht gelaufen (Speicher): `npm run check` mit Coverage in einem Zug und `check:full` (gepackte Fuses). Flakes: preview-watch unter Windows (unverändert), Zeitpunkt der Zustellung der Inbox unter Windows (`delivery.test.ts`, im zweiten Lauf grün). Von Hand prüfen: nichts Eigenes. Offene P2: keine nur für dieses Ticket.
