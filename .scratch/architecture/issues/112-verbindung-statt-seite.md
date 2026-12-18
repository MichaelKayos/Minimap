---
stage: verify
---
# 112: Verbindung statt Seite

**Früher:** `architecture/112`

**What to build:** Führt den Port `Connection` (`id: ConnectionId`, `kind`, `send`, `isClosed`) als Absender jeder Route ein und macht `Page` zu `WindowConnection`; der Bereich je Fenster wird zum Bereich je Verbindung, ohne dass sich etwas am Verhalten ändert.

**Type:** task

**Blocked by:** terminal/77

**Status:** ready-for-agent

Plan: [Kern und Client](../specs/kern-und-client.md), [ADR 0024](../../../docs/adr/0024-ein-vertrag-ueber-jede-verbindung-kein-daemon.md).

## Abnahmekriterien

- [x] `src/main/ports/connection.ts` mit `Connection`, `WindowConnection` und der Marke `ConnectionId` (Text, vom Kern vergeben); `Page` ist ein Alias oder geht in `WindowConnection` auf.
  - Beleg: test · tests/unit/main/ports/connection.fake.test.ts mit tests/connection/conformance.ts; Port src/main/ports/connection.ts grün im Endlauf · ababb9b5b
- [x] `Router` und `AreaHandlers` geben `Connection` weiter; Routen, die ein Fenster brauchen (Fokus, Kontextmenü, Dialog, Zwischenablage, Browser des Studios), nehmen `WindowConnection` und scheitern beim Übersetzen sonst.
  - Beleg: test · tests/unit/main/ipc/router-connection.test.ts; Typprüfung der Routen mit WindowConnection grün im Endlauf · c583b43b5
- [x] `WindowScope` heißt `ConnectionScope`, `reloading` nur bei Fenstern; Ereignisse von `WebContents` beenden ihn weiter über `track` im Zusammenbau. Besitz nach `ConnectionId` statt nach der Nummer der Seite.
  - Beleg: test · tests/unit/main/terminal/terminals.connection.test.ts (Besitz nach Kennung, nicht nach Seitennummer; zweites Fenster; Übergabe beim Neuladen; keine alte Shell nach dem Schließen), tests/unit/main/terminal/shell-reload.test.ts, fixtures/terminal-lifecycle/cases.json und fixtures/session-access/cases.json mit `owner: "window-n"` · f5eee56e9
  - Beleg: e2e · `node tests/e2e/run.mjs --files=11,03,shell` (26 Fälle, mit jobs/11-eine-shell-nutzen/shell-uebersteht-das-neuladen und eigenschaften/shell-unter-last) grün · f5eee56e9
  - Beleg: commit · docs/architecture.md und GLOSSARY.md nennen die Verbindung als Besitzer der Terminals · 687ca0d7a
- [ ] Bestehende Unit- und E2E-Kern-Tests grün ohne geänderte Erwartung; `npm run check` und `npm run quality:change` ohne neuen Befund.
- [x] `docs/architecture.md` und `GLOSSARY.md` (*Verbindung*, *Bereich einer Verbindung*) nachgeführt.
  - Beleg: commit · docs/architecture.md und GLOSSARY.md (Verbindung, Bereich einer Verbindung) · 64cb68d69

## Comments

Risiko: breiter, mechanischer Diff in `src/main/ipc/routes/` (633 Stellen mit `sender`, 49 Dateien), Konflikte mit parallelen Branches, besonders mit erweiterungen/04–05 (Routen je Erweiterung). In kleinen Commits je Bereich bauen und zeitlich mit dem Spike erweiterungen/02 abstimmen. `eslint-suppressions.json` zählt je Datei: keine Datei mit Ausnahme verschieben.

2026-12-17 (Orchestrator): Triage durch den Nutzer: im Lauf von implement-feature für PR #49 (Bereich erweiterungen mit architecture/112–115).

2026-12-17 (Orchestrator): gebaut in Welle 1 (Lauf PR #49), Prüfung am Ende. Commits ababb9b5b, ca0a569cf, ddbffd2db, c583b43b5, 66e95cc78, 6277e8dba, 64cb68d69, c8167cf0c (Merge d21e32cdc). check:fast: Vitest 11098 grün; typecheck, oxlint, ESLint auf den geänderten Dateien, quality:change ohne Befund. Abweichungen: Besitzer von Terminals und Shells bleibt `pageId` (nur Fenster, ADR 0024 „Was ein Client darf“ und Q5 in `src/shared/contract/define.ts`; die frühere Angabe „F5“ gibt es im ADR nicht); etwa ein Dutzend Tests schreiben die Erwartung anders (`x.pageId` statt `x.id`, `asContents(window.webContents)`), bei gleichem geprüftem Verhalten. E2E und npm run check stehen aus.

2026-12-18 (Orchestrator): Übergabe in die Prüfspalte, 3 von 5 Kriterien abgehakt. Endergebnisse (lokal, Linux, seriell, HEAD 6be2c25db): format, typecheck (mit vue-tsc), oxlint und ESLint (in Teilen) sauber; quality:static sauber; quality:change --base origin/main ohne Befund; Vitest node 10042 (26 übersprungen), node-io 159, dom 4004, renderer-node 2927, ssr 167, clickdummy 44, lint 453; build mit Budget, build:e2e grün; E2E (Fake) 176/176. CI (Hilfszweig ci/erweiterungen-bau): Linux, macOS und ESLint grün; Windows grün, der Test des MCP-Server-Modus nach d705df8a7; letzter CI-Lauf 50238128742 auf 6be2c25db ganz grün (Linux, macOS, Windows mit MCP-Server-Modus, ESLint). Nicht gelaufen (Speicher): `npm run check` mit Coverage in einem Zug und `check:full` (gepackte Fuses). Flakes: preview-watch unter Windows (unverändert), Zeitpunkt der Zustellung der Inbox unter Windows (`delivery.test.ts`, im zweiten Lauf grün). Offen: Kriterium 3 teilweise: `ConnectionScope` statt `WindowScope` gebaut, Besitz von Terminals und Shells bleibt aber `pageId` (nur Fenster, ADR 0024 „Was ein Client darf“ und Q5 in `src/shared/contract/define.ts`; die frühere Angabe „F5“ gibt es im ADR nicht); Entscheidung bei der Abnahme. Kriterium 4: etwa ein Dutzend Tests schreibt die Erwartung anders (`x.pageId` statt `x.id`, `asContents(…)`) bei gleichem Verhalten, und `npm run check` lief nicht als Ganzes mit Coverage. Von Hand prüfen: nichts Eigenes. Offene P2: keine nur für dieses Ticket.

2026-12-18 (Schreiber, Lauf PR #49): Entscheidung des Nutzers umgesetzt: Terminals und Shells gehören der Verbindung, nicht der Nummer der Seite. `owner` ist im Lebenszyklus der Terminals (`src/shared/terminal/terminal-lifecycle-state.ts`), im Zugang zu Sessions (`src/shared/sessions/session-access-model.ts`, Ereignis `window-gone`) und bei den direkten Befehlen (`src/main/terminal/direct-commands.ts`) jetzt `ConnectionId`; der Hauptprozess nimmt `owner.id` statt `owner.pageId`, `terminal-focus.ts` findet das fortsetzende Fenster über `registry.pages()` nach `id`. Renderer, Preload und Vertrag tragen keinen Besitzer, bleiben also unverändert; Fenster-Suchen (`focusPage`, `setProgress`, `closePage`) bleiben bei `pageId`, ebenso der Studio-Browser. Wiederverwendung der Kennung: Electron vergibt `webContents.id` je Prozess aus einem fortlaufenden Zähler und nie zweimal („unique among all WebContents instances of the entire Electron application“, `electron.d.ts`); `window-<Nummer>` ist so über die Laufzeit der App eindeutig, beim Neuladen bleibt sie gleich (Übergabe an den neuen Bereich mit `reload`). Beim Schließen räumt `window-gone` ohne `reload` alles des Besitzers ab; ein Test zeigt, dass eine Verbindung derselben Kennung danach keine alte Shell findet, auch solange sie noch endet. Rot zuerst: Der Test „derselben Seitennummer, aber anderer Kennung“ scheiterte gegen den alten Stand. Korrektur: Der Verweis „ADR 0024 F5“ oben war falsch; gemeint sind ADR 0024, Abschnitt „Was ein Client darf, steht im Vertrag“ (Zeilen 18–20) und Q5 in `src/shared/contract/define.ts:51` (`terminal.*`, `shell.*` bleiben `window`). Prüfungen: typecheck (alle Teile, mit vue-tsc), oxlint, ESLint auf den geänderten Dateien, format:check, quality:static, quality:change --base origin/main ohne neuen Befund; Vitest node für terminal, quit, windows, ipc/routes, shared/sessions, shared/terminal, system-monitor, sessions, app, page, ports: 2011 grün (9 übersprungen); build:e2e; E2E `--files=11,03,shell` 26/26 grün.
