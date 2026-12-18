---
stage: verify
---
# 07: Einstellungsseite der App mit Liste der Erweiterungen

**What to build:** Baut die app-weite Einstellungsseite nach dem Clickdummy, mit der Liste der Erweiterungen, Ein/Aus für optionale Kern-Erweiterungen ohne Neustart und den Einstellungen jeder Erweiterung aus ihrem Schema.

**Type:** task

**Blocked by:** 03, 06

**Status:** ready-for-agent

Plan: [spec.md](../spec.md), [Architektur](../specs/architektur.md).

## Abnahmekriterien

- [x] Ein/Aus schaltet eine optionale Kern-Erweiterung ohne Neustart ab und an; der Zustand bleibt über einen Neustart erhalten.
  - Beleg: test · tests/unit/renderer/src/components/settings/SettingsExtensionsGroup.test.ts (ohne Neustart, `disabledPlugins` gemerkt) grün im Endlauf · 97b38dc73
  - Beleg: test · E2E 16-minimap-einstellen/erweiterung-abschalten (Fake) grün · 6be2c25db
- [x] Status je Erweiterung als Wort aus dem Katalog, de und en.
  - Beleg: test · SettingsExtensionsGroup.test.ts („Status als Wort“, „Englisch aus dem Katalog“) grün im Endlauf · ab3f5248d
- [ ] Einstellungen aus dem Schema einer Erweiterung werden angezeigt, geprüft und gespeichert: app-weit in den Nutzerdaten, je Ordner unter `.minimap/` (Q18); ungültige Werte fallen auf Vorgaben zurück.
- [ ] Tastatur: Seite vollständig bedienbar, Fokus und Esc wie die anderen Seiten; E2E deckt Abschalten und Wiedereinschalten ab.

## Comments

2026-12-17 (Orchestrator): Clickdummy 06 abgenommen (Entscheidungen dort). Entwürfe `SettingsExtensions.vue`, `ExtensionRow.vue`, `ExtensionSettingsFields.vue`, `extension-view.ts`, `texte.ts` unter `.scratch/erweiterungen/prototype/einstellungen/` ziehen unverändert nach `src/`; Gruppe am Ende mit Eintrag in `SETTINGS_GROUPS`; Summenzeile bei Fehlern.

2026-12-17 (Orchestrator): gebaut in Welle 9 (Lauf PR #49), Prüfung am Ende. Commits 97b38dc73, ab3f5248d, bd603c04c, 777f527db, 3048ef066, 245d6aac9, aab0ce610. check:fast: Vitest 9655 grün; tsc, vue-tsc, oxlint einzeln grün; ESLint geänderte Dateien 0; Lint-Tests gezielt 198; quality:change und fallow-Grenzen ohne Befund. Screenshots /tmp/…/shots-07/ ohne optische Abweichung zum Clickdummy. Entscheidungen: Schalter als Einstellung `disabledPlugins` (keine neuen Vertragseinträge); Zustand `off` in `switchedOrder`; Entwürfe als Umbenennung nach src/ gezogen, kleine Umbauten für Lint (stateWord, ExtensionDeveloper.vue). Geänderte Erwartungen: Tests der Gruppen-Reihenfolge kennen `extensions`, Vorgaben `disabledPlugins: []`. **Offen:** Einstellungen je Ordner unter `.minimap/` (Q18) – Form in der API geht an Ticket 09; E2E-Journey `16-minimap-einstellen/erweiterung-abschalten` geschrieben, läuft in der Prüfung am Ende.

2026-12-18 (Orchestrator): Übergabe in die Prüfspalte, 2 von 4 Kriterien abgehakt. Endergebnisse (lokal, Linux, seriell, HEAD 6be2c25db): format, typecheck (mit vue-tsc), oxlint und ESLint (in Teilen) sauber; quality:static sauber; quality:change --base origin/main ohne Befund; Vitest node 10042 (26 übersprungen), node-io 159, dom 4004, renderer-node 2927, ssr 167, clickdummy 44, lint 453; build mit Budget, build:e2e grün; E2E (Fake) 176/176. CI (Hilfszweig ci/erweiterungen-bau): Linux, macOS und ESLint grün; Windows grün, der Test des MCP-Server-Modus nach d705df8a7; letzter CI-Lauf 50238128742 auf 6be2c25db ganz grün (Linux, macOS, Windows mit MCP-Server-Modus, ESLint). Nicht gelaufen (Speicher): `npm run check` mit Coverage in einem Zug und `check:full` (gepackte Fuses). Flakes: preview-watch unter Windows (unverändert), Zeitpunkt der Zustellung der Inbox unter Windows (`delivery.test.ts`, im zweiten Lauf grün). Offen: Kriterium 3 nur app-weit: Die Seite zeigt, prüft und speichert Einstellungen aus dem Schema in den Nutzerdaten (`settingChange` in use-extension-list.ts); Einstellungen je Ordner gibt es seit 09 in der API (`scope: 'folder'`, `.minimap/extension-settings/<id>.json`), die Seite zeigt sie aber nicht. Kriterium 4: Die E2E-Journey deckt Abschalten und Wiedereinschalten ab; „vollständig mit der Tastatur bedienbar, Fokus und Esc wie die anderen Seiten“ ist Prüfung von Hand. Von Hand prüfen: Tastatur und Fokus der Gruppe Erweiterungen, Spalte des Status. Offene P2: `plugin-failures` wird erst gelesen, wenn die Liste einmal gezeigt wurde; die Spalte des Status steht je Abschnitt an anderer Stelle (wie im Clickdummy); Ereignis „Erweiterung an/aus“ (Q29) fehlt.
