---
stage: verify
---
# 10: Lader für Nutzer-Erweiterungen: Orte, Vorrang, Renderer-Teile

**What to build:** Lädt Erweiterungen aus den Nutzerdaten und aus `.minimap/extensions/` des Ordners, mit Vorrang und Manifestprüfung, und setzt ihre Renderer-Teile mit gemeinsamem `vue`, `pinia` und API in die Behälter des Hosts.

**Type:** task

**Blocked by:** 09

**Status:** ready-for-agent

Plan: [spec.md](../spec.md), [Architektur](../specs/architektur.md).

## Abnahmekriterien

- [x] Orte und Vorrang nach Q16: Kern-IDs reserviert, Nutzerdaten schlagen Repository; Test mit Fixtures.
  - Beleg: test · tests/unit/main/ipc/plugins/user-extensions.test.ts, tests/unit/shared/extension-api/discover.test.ts mit fixtures/erweiterungen/orte/ grün im Endlauf · a6b862c2d
- [x] Ungültiges Manifest oder zu alte `minAppVersion`: Erweiterung als fehlgeschlagen mit Grund, Rest der App läuft.
  - Beleg: test · user-extensions.test.ts und SettingsExtensionsGroup.test.ts (Fehlschlag mit Grund als Wort) grün im Endlauf · a6b862c2d
- [ ] Renderer-Bündel laden unter der CSP des Fensters über ein eigenes Protokoll; der Renderer bleibt abgeschottet (`sandbox`, kein Node); gemeinsame Bibliotheken kommen vom Host (Q14).
- [x] Eine Beispiel-Erweiterung aus 09 erscheint mit Seite, Befehl und Einstellung; ihr Code startet erst beim ersten Gebrauch.
  - Beleg: test · tests/unit/packages/extension-api.test.ts („erscheint aus den Nutzerdaten mit Seite, Befehl und Einstellung, ohne dass ihr Code läuft“) grün im Endlauf · 9fb465dc1
- [x] Code aus dem Repository startet nur mit Vertrauen (bis 11 fertig ist: gar nicht).
  - Beleg: test · tests/unit/main/ipc/plugins/user-extensions.test.ts, tests/unit/main/ipc/plugins/extension-trust.test.ts grün im Endlauf · 382a310dd

## Comments

2026-12-17 (Orchestrator): Hinweis aus 07: Nutzer-Erweiterungen brauchen einen Weg vom Hauptprozess in die Liste (z. B. `extensions.list` plus Ereignis), ihre Einträge kommen zu `coreEntries`; `origins` in `use-extension-list.ts` auf alle drei Orte erweitern; `disabledPlugins` taugt für Nutzer-ids; Fehlschläge setzen `FailureReason` (src/shared/plugins/failure.ts).

2026-12-17 (Orchestrator): Hinweise aus 09: `readManifest` (src/shared/extension-api/manifest.ts) und `lazyExtension` nutzen; Kontext über `createExtensionApi(client, {id, settings: manifest.settings})`. Offen für 10: reservierte IDs, Vergleich mit `minAppVersion`, Tastenkürzel im Manifest.

2026-12-17 (Orchestrator): gebaut in Welle 17 (Lauf PR #49), Prüfung am Ende. Commits a6b862c2d, 020a5d32e, 9fb465dc1, a6ca5bee7, 49b60aa89. Orte und Vorrang (Nutzerdaten gewinnen), reservierte IDs (Kern-IDs, `host`), `minAppVersion` mit Semver, Protokoll `minimap-extension:` unter der CSP (`script-src 'self' minimap-extension:`), gemeinsame Module vue/pinia/API vom Host, Seiten `<id>.<seite>`, Befehle in der Suche, Einstellungen aus dem Manifest, Vertrag `user-extensions.list`. check:fast: Vitest 16081 grün; tsc, vue-tsc, oxlint einzeln grün; quality:change und fallow-Grenzen ohne Befund. Angepasste Erwartungen: Schemata in einem Aufruf (windows), compose, app-protocol/csp, SettingsExtensionsGroup (drei Abschnitte). Nicht im echten Fenster geprüft: Laden eines Moduls über das Schema in Electron (E2E am Ende). Abweichungen: keine Kürzel im Manifest, keine E2E-Journey (Ticket verlangt keine).

2026-12-18 (Orchestrator): Übergabe in die Prüfspalte, 4 von 5 Kriterien abgehakt. Endergebnisse (lokal, Linux, seriell, HEAD 6be2c25db): format, typecheck (mit vue-tsc), oxlint und ESLint (in Teilen) sauber; quality:static sauber; quality:change --base origin/main ohne Befund; Vitest node 10042 (26 übersprungen), node-io 159, dom 4004, renderer-node 2927, ssr 167, clickdummy 44, lint 453; build mit Budget, build:e2e grün; E2E (Fake) 176/176. CI (Hilfszweig ci/erweiterungen-bau): Linux, macOS und ESLint grün; Windows grün, der Test des MCP-Server-Modus nach d705df8a7; letzter CI-Lauf 50238128742 auf 6be2c25db ganz grün (Linux, macOS, Windows mit MCP-Server-Modus, ESLint). Nicht gelaufen (Speicher): `npm run check` mit Coverage in einem Zug und `check:full` (gepackte Fuses). Flakes: preview-watch unter Windows (unverändert), Zeitpunkt der Zustellung der Inbox unter Windows (`delivery.test.ts`, im zweiten Lauf grün). Offen: Kriterium 3 nur in Unit-Tests belegt (Protokoll, CSP, umgebogene Importe); Laden eines Bündels über `minimap-extension:` im echten Fenster fehlt als E2E, daher Prüfung von Hand. Von Hand prüfen: eine Nutzer-Erweiterung mit Seite im echten Fenster laden. Offene P2: Nutzerdaten hinter einem Symlink zeigen `invalid-manifest`; E2E für `minimap-extension:` im echten Fenster fehlt.
