---
stage: verify
---
# 13: Autoren-Weg: Session-Vorlage „Neue Erweiterung“ und Entwicklermodus

**What to build:** Gibt eine Session-Vorlage „Neue Erweiterung“, die eine Claude-Code-Session mit der API-Doku und einem Gerüst startet, und einen Entwicklermodus mit Neuladen und Ladefehlern als Wörter (Q25).

**Type:** task

**Blocked by:** 11, 12, 17

**Status:** ready-for-agent

Plan: [spec.md](../spec.md), [Architektur](../specs/architektur.md).

## Abnahmekriterien

- [x] Die Vorlage gibt der Session den MCP-Werkzeugsatz „extensions“ aus 17 und legt das Gerüst aus der Vorlage von 09 unter `.minimap/extensions/<id>/` an und gibt der Session die API-Doku mit; keine Hooks, keine Änderung an der Konfiguration von Claude Code.
  - Beleg: test · tests/unit/main/sessions/new-session.extension-tools.test.ts, tests/unit/main/adapters/extension-tools/offline.test.ts (Gerüst aus der Vorlage), tests/unit/main/ipc/plugins/extension-tools.test.ts grün im Endlauf · a2cac9bdc
- [ ] Im Entwicklermodus lädt eine geänderte Erweiterung ohne Neustart neu; Ladefehler stehen als Wort mit Grund bei der Erweiterung.
- [ ] Eine mit der Vorlage von einem Agenten gebaute Beispiel-Erweiterung läuft (Research A-15).

## Comments

Späte Stufe; vor dem Bau neu triagieren.

2026-12-17 (Orchestrator): Triage durch den Nutzer: im Lauf von implement-feature für PR #49 (Bereich erweiterungen mit architecture/112–115).

2026-12-17 (Orchestrator): Hinweis aus 07: Der Abschnitt „Entwicklung“ erscheint über die Prop `withDeveloper`; Entwicklermodus und Ordnerwahl sind nicht verbunden.

2026-12-17 (Orchestrator): Hinweis aus 10: Neuladen im Entwicklermodus kann `users.load()` nutzen (liest die Liste neu); ein geladenes Bündel bleibt bis `dispose`; Antworten des Protokolls tragen `Cache-Control: no-cache`.

2026-12-17 (Orchestrator): Hinweise aus 11: Nach jedem Bau ändert sich der Hash und es wird neu gefragt (Q36) – für den Entwicklungsordner im Entwicklermodus eine Ausnahme bauen (eigenes Vertrauen ohne Hash oder automatisches Bestätigen für den gewählten Ordner), Eingriff in `withTrust` (src/main/ipc/plugins/user-extensions.ts). `user-extensions.trust` ist nur für `window` freigegeben – MCP-Werkzeuge dürfen es nie erreichen.

2026-12-17 (Orchestrator): Hinweis aus 12: Neuladen über `host.refresh()` (vergleicht Schlüssel und Code, startet den Host bei Änderung neu). Vorlage `packages/extension-api/template` hat noch kein Beispiel für `contract`/`handlers`.

2026-12-17 (Orchestrator): Hinweise aus 16: Vorlage könnte ein `events`-Beispiel mit `api.events.publish` mitbringen; `not-own`/`unknown-event`/`invalid-payload` als „Ladefehler als Wort“ im Entwicklermodus; Senden einer nicht bereiten Erweiterung ist `not-running`.

2026-12-17 (Orchestrator): Hinweise aus 17: `developmentFolder` in src/main/app/extension-host-parts.ts aus der Einstellung des Entwicklermodus speisen (heute `() => undefined`, reload/status antworten `not-development-folder`). Vorlage startet mit `extension: { id, place: 'folder' }` im `NewSessionRequest`; die Session ruft `scaffold_extension`. `@minimap/extension-api: 0.1.0` in der Vorlagen-package.json ist nicht installierbar (privat) – lokaler Pfad oder mitgeliefertes Paket nötig. `reload_extension` meldet dem Fenster nichts (Liste liest nicht neu). Ausnahme von der Vertrauensfrage für den Entwicklungsordner in `withTrust`.

2026-12-17 (Orchestrator): gebaut in Welle 22 (Lauf PR #49), Prüfung am Ende. Commits 5a9bf34c4, 06530ecc3, 4b7c39255, a2cac9bdc, ac9ec2e99, 5f3ec50d5, 6903ae5d9, 2afb5def2, 3c84e1a80, 47755f230. Entwicklermodus mit Entwicklungsordner nur aus dem Systemdialog (Wurzel/Home abgelehnt, `too-broad`), Ausnahme von der Vertrauensfrage nur darin (Marke `development`, Hash-Prüfung beim Ausliefern bleibt), `node_modules` zählt nicht zum Hash, „Neu laden“, Ereignis `user-extensions.reloaded`, Vorlage „Neue Erweiterung…“ mit `extension: {id, place:'folder'}`, Typenpaket als Kopie unter `vendor/extension-api` (erzeugte Typen, Lint-Test `typenpaket`). Nebenbei grün: Lint-Tests ergebnisformen und pfade-im-buendel; vue-tsc-Ausschluss für tests/support/extension-tools-server.ts. check:fast: Vitest 16286 grün; Typen grün; oxlint und vue-tsc einzeln grün; quality:change und fallow-Grenzen ohne neuen Befund. Offen: offene Seiten behalten nach Neuladen die alte Komponente; publish-Gründe nicht in der Liste; npm install gegen Registry ungetestet. Produktfragen: ~200 KB erzeugte Typen im Repo; weiterer Einstieg für „Neue Erweiterung…“.

2026-12-18 (Orchestrator): Übergabe in die Prüfspalte, 1 von 3 Kriterien abgehakt. Endergebnisse (lokal, Linux, seriell, HEAD 6be2c25db): format, typecheck (mit vue-tsc), oxlint und ESLint (in Teilen) sauber; quality:static sauber; quality:change --base origin/main ohne Befund; Vitest node 10042 (26 übersprungen), node-io 159, dom 4004, renderer-node 2927, ssr 167, clickdummy 44, lint 453; build mit Budget, build:e2e grün; E2E (Fake) 176/176. CI (Hilfszweig ci/erweiterungen-bau): Linux, macOS und ESLint grün; Windows grün, der Test des MCP-Server-Modus nach d705df8a7; letzter CI-Lauf 50238128742 auf 6be2c25db ganz grün (Linux, macOS, Windows mit MCP-Server-Modus, ESLint). Nicht gelaufen (Speicher): `npm run check` mit Coverage in einem Zug und `check:full` (gepackte Fuses). Flakes: preview-watch unter Windows (unverändert), Zeitpunkt der Zustellung der Inbox unter Windows (`delivery.test.ts`, im zweiten Lauf grün). Offen: Kriterium 2 teilweise: „Neu laden“ ohne Neustart gebaut (autoren-weg.test.ts, extension-tools.test.ts), aber offene Seiten behalten nach dem Neuladen die alte Komponente, Gründe von `publish` stehen nicht in der Liste, und ein Neuladen im Fenster ruft `forget` nicht. Kriterium 3 braucht einen echten Agenten mit der Vorlage (Research A-15): Prüfung von Hand; der Rundlauf in server.test.ts (17) zeigt nur die Werkzeuge. Von Hand prüfen: Neuladen im Entwicklermodus, MCP-Server über `claude --mcp-config` unter Windows und macOS, eine Beispiel-Erweiterung mit einem Agenten bauen. Offene P2: ~200 KB erzeugte Typen im Repository; zweiter Einstieg für „Neue Erweiterung…“; Neuladen im Fenster ruft `forget` nicht; E2E für den Autoren-Weg fehlt; `npm install` gegen die Registry ungetestet.
