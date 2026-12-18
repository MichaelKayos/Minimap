---
stage: verify
---
# 12: Erweiterungs-Host-Prozess, Vertrag ext.<id> und Fehlerverhalten

**What to build:** Startet die Haupt-Teile der Nutzer-Erweiterungen in einem gemeinsamen `utilityProcess`, verbindet ihren Vertragsbereich `ext.<id>.*` per MessagePort mit dem Renderer-Teil und regelt Absturz, Neustart und abgesicherten Start (Q12, Q20, Q23).

**Type:** task

**Blocked by:** 10, architecture/115

**Status:** ready-for-agent

Plan: [spec.md](../spec.md), [Architektur](../specs/architektur.md).

## Abnahmekriterien

- [x] Haupt-Teile laufen im Erweiterungs-Host; Aufrufe in beide Richtungen werden auf beiden Seiten mit denselben Valibot-Schemas geprüft.
  - Beleg: test · tests/unit/shared/extension-api/own-contract.test.ts, tests/unit/extension-host/run.test.ts grün im Endlauf · 87dc9e02c
- [x] Die API v1 erreicht der Host nur über den MessagePort zum Hauptprozess.
  - Beleg: test · tests/unit/main/ipc/plugins/extension-host.test.ts, tests/unit/main/adapters/electron/extension-host-port.test.ts grün im Endlauf · 7460242a2
- [x] Absturz oder Endlosschleife einer Erweiterung lässt das App-Fenster bedienbar; der Host startet einmal neu, danach wird die Erweiterung mit Grund aus geschlossener Menge abgeschaltet und leise gemeldet; ihre Einstellungen bleiben.
  - Beleg: test · E2E 16-minimap-einstellen/erweiterung-abgestuerzt (Fake) grün: nach dem zweiten Absturz abgeschaltet mit Grund, Fenster bedienbar · 6be2c25db
  - Beleg: test · tests/unit/main/app/extension-host-parts.test.ts (Ping, ein Neustart, too-slow) grün im Endlauf · 2eb8c1958
- [x] Abgesicherter Start ohne Nutzer-Erweiterungen über Menü und Kommandozeilen-Schalter.
  - Beleg: test · E2E erweiterung-abgestuerzt: `--safe-mode` und Menü `restart-without-extensions` · 6be2c25db
- [x] E2E mit einer Probe-Erweiterung, die abstürzt.
  - Beleg: test · E2E 16-minimap-einstellen/erweiterung-abgestuerzt mit fixtures/erweiterungen/absturz-probe · 658985c72

## Comments

2026-12-17 (Orchestrator): Clickdummy 06 abgenommen: abgesicherter Start zeigt ein leises Wort „ohne Erweiterungen“ in der Statusleiste; Absturzmeldung ohne Aktionsknopf.

2026-12-17 (Orchestrator): Hinweise aus architecture/114: Der Host ruft `connectFrames(stream, { build })` mit demselben Build wie der Kern, dann `createApi(result.transport)`; bei `{ reason }` (z. B. `build-mismatch`) melden und enden, Neustart ist eine neue Verbindung. Ereignisse haben noch kein `clients`; `broadcaster` geht nur an Fenster. Handler-Fehler einer Nachricht vom Host stehen nur im Protokoll.

2026-12-17 (Orchestrator): Hinweise aus architecture/115: Einstieg `src/extension-host/index.ts` (ruft `connectToCore(process.parentPort)`) als eigenes Bündel bauen (z. B. `?modulePath`), Pfad an `electronHostSpawn(modulePath)`. Zusammenbau: `const ipc = extensionHostIpc(electronHostSpawn(path)); router.serve(ipc, { build, boot, scopes, opened }); const host = ipc.start(build)`, beide Male derselbe `build`, `host.dispose()` in den Lebenszyklus. Für Neustart fehlt am Handle von `start` ein `onExit` mit Exit-Code. Noch einzustellen: `stdio`/stderr-Weitergabe (wie PTY-Helfer), Protokoll beim Abbruch im Einstieg, was der Host nach `connectToCore` lädt. Fallow-Einstieg in .fallowrc.jsonc („gebaut ab erweiterungen/12“) prüfen. E2E muss belegen: Grund vor close() kommt an, `event.ports` im Hilfsprozess, Absturz schließt Verbindung.

2026-12-17 (Orchestrator): Hinweis aus 07: Prop `safeMode` und Ereignis `restart` an `SettingsExtensions` sind nicht verbunden; das Wort „ohne Erweiterungen“ in der Statusleiste fehlt noch.

2026-12-17 (Orchestrator): Hinweise aus 09: Nach `slow-consumer` neue Übergabe, dann `catchUp(events, cursor, handle)` (src/shared/extension-api/catch-up.ts) mit der letzten id; bei `expired` Stand neu lesen. `load-failed` aus `lazyExtension` ist das Signal, eine Erweiterung mit Grund abzuschalten.

2026-12-17 (Orchestrator): Hinweis aus 10: `mainEntries()` in src/main/ipc/plugins/user-extensions.ts liefert die Einträge für die Übergabe an den Host; der Haupt-Teil wird noch nicht gestartet.

2026-12-17 (Orchestrator): Hinweise aus 11: `mainEntries()` liefert nur Nutzerdaten-Erweiterungen; vertraute Ordner-Erweiterungen mit `main` stehen in `folders` (je `scope`: `root`, `ready` mit `digests`). Beim Start eines Haupt-Teils aus dem Ordner die Bytes gegen `digests` prüfen (wie `readTrusted` fürs Protokoll), sonst läuft zwischen Liste und Start ungeprüfter Code. Abgesicherter Start startet einfach nichts aus `folder`.

2026-12-17 (Orchestrator): gebaut in Welle 19 (Lauf PR #49), Prüfung am Ende. Commits 306092829, 87dc9e02c, 7460242a2, 1282dc9f1, 83f077a55, 658985c72, f4568e5d5, 695595f22, b99ce19be, 52fba7447. Host-Prozess (`src/extension-host/run.ts`, eigenes Bündel `out/main/extension-host.js`), Aufsicht mit Ping 5 s/10 s, ein Neustart, dann Abschalten der zuletzt aktiven Erweiterung mit `crashed` (nur im Speicher), Vertrag `ext.<id>.*` mit Standard-Schema auf beiden Seiten, abgesicherter Start über `--safe-mode` und Hilfe-Menü (über den Ablauf beim Beenden), Wort „ohne Erweiterungen“ in der Statusleiste. check:fast: Vitest 9821 grün; Typen grün (E2E nach Fix), oxlint und vue-tsc einzeln grün; quality:change und fallow-Grenzen ohne Befund; electron-vite build grün. E2E-Journey `16-minimap-einstellen/erweiterung-abgestuerzt` geschrieben, läuft am Ende. Abweichungen: Absturzmeldung erreicht nur Fenster, die beim Absturz offen sind; slow-consumer führt zum Neustart des Hosts; Build-Kennung = App-Version; Haupt-Teile aktivieren beim Host-Start (nicht lazy); `uses` im Host nicht beachtet; Handler ohne `environment`; Haupt-Teil muss ein ESM-Bündel ohne relative Importe sein; abgebrochene Rückfrage lässt den Neustart-Wunsch hängen; geteiltes Chunk 1,2 MB. **Für das Review:** prüfen, ob der Start eines Haupt-Teils aus einem vertrauten Ordner die Bytes gegen `digests` prüft (Hinweis aus 11).

2026-12-18 (Orchestrator): Übergabe in die Prüfspalte, 5 von 5 Kriterien abgehakt. Endergebnisse (lokal, Linux, seriell, HEAD 6be2c25db): format, typecheck (mit vue-tsc), oxlint und ESLint (in Teilen) sauber; quality:static sauber; quality:change --base origin/main ohne Befund; Vitest node 10042 (26 übersprungen), node-io 159, dom 4004, renderer-node 2927, ssr 167, clickdummy 44, lint 453; build mit Budget, build:e2e grün; E2E (Fake) 176/176. CI (Hilfszweig ci/erweiterungen-bau): Linux, macOS und ESLint grün; Windows grün, der Test des MCP-Server-Modus nach d705df8a7; letzter CI-Lauf 50238128742 auf 6be2c25db ganz grün (Linux, macOS, Windows mit MCP-Server-Modus, ESLint). Nicht gelaufen (Speicher): `npm run check` mit Coverage in einem Zug und `check:full` (gepackte Fuses). Flakes: preview-watch unter Windows (unverändert), Zeitpunkt der Zustellung der Inbox unter Windows (`delivery.test.ts`, im zweiten Lauf grün). Hinweis aus 11 geprüft: Der Start eines Haupt-Teils aus einem vertrauten Ordner liest die Bytes über `readTrusted` gegen `digests` (src/main/ipc/plugins/user-extensions.ts). Von Hand prüfen: echter abgesicherter Start (`--safe-mode`) und die Absturzmeldung in der gepackten App. Offene P2: Ein später geöffnetes Fenster zeigt die Absturzmeldung nicht nach; Bildschirmfoto des abgesicherten Starts nur im Renderer nachgestellt, Absturzmeldung nicht aufgenommen; `plugin-failures` wird erst gelesen, wenn die Liste einmal gezeigt wurde; Build-Prüfung ist tautologisch (Build = Version).

2026-12-18 (Orchestrator): Entscheidung des Nutzers (Q6): Eine Absturzmeldung erscheint nicht noch einmal in Fenstern, die später geöffnet werden; das Wort „fehlgeschlagen“ in der Liste reicht. Der P2-Befund „spätere Fenster zeigen den Hinweis nicht“ ist damit so gewollt.
