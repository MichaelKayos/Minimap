---
stage: verify
references:
  - .scratch/app-rahmen/specs/einstellungen-neu.md
  - .scratch/app-rahmen/prototype/einstellungen-neu/README.md
---

# 84: Einstellungen: ein Abschnitt zur Zeit, Gliederung mit Filter

**What to build:** Die Seite Einstellungen zeigt genau einen Abschnitt; die Gliederung in der Seitenleiste wählt ihn, zweistufig für Gruppen mit Unterpunkten, mit Filterfeld darüber. Ohne Gliederung (Seitenleiste eingeklappt oder schmal) stehen Filter und Auswahlfeld „Gruppe › Abschnitt“ oben auf der Seite. Strg+, (macOS Cmd+,) öffnet die Seite mit dem Fokus im Filter. Dazu das gemeinsame Gerüst: die Zeile (`SettingsRow`), sofort speichern mit einer Frist und Schreiben beim Verlassen, ungültige Zahlen als Wort.

**Type:** task

**Status:** ready-for-agent

## Ausgangslage

Plan: Entscheidungen 2, 3, 4, 7, 8, 16, 17. Entwürfe zum Umzug nach `src/` (wie sie sind, Rezept `implement-ticket` Schritt 1): `Seite.vue`, `Gliederung.vue`, `SettingsRow.vue`, `abschnitte.ts`, `eintraege.ts`, `speichern.ts`, `einstellungen.css`, die Wörter aus `texte.ts` in den Katalog. Reine Teile (Register, Filter, Bereichswort) nach `src/renderer/src/settings/`, `useSaveSoon` nach `composables/use-save-soon.ts` (Schichten in `docs/architecture.md`). Nicht mit: `tooltips.ts` und die CSS-Regeln, die Hinweissätze ausblenden oder fremde Komponenten per `display: contents` umbauen; das sind Krücken des Clickdummys, 86, 89 und 90 ändern die Komponenten selbst. Ersetzt werden `components/frame/SettingsPage.vue`, `SettingsOutline.vue`, `settings-groups.ts` und `components/settings/settings.css`. Im Clickdummy hängt der Rahmen (`Fenster.vue`) die Entwürfe per Teleport ein und fängt Strg+, ab; in der App gehören Seite und Gliederung an die Stellen der alten Komponenten, das Kürzel ins Register der Befehle (`src/shared/app-menu-commands.ts`, Menü).

**84 besitzt die gemeinsamen Dateien**, damit Welle 2 nicht kollidiert: das vollständige Register aller Gruppen und Abschnitte (Allgemein, Dokumente, Anbieter › Vorgaben und Verbindungen und Diagnose, Inbox mit vier Abschnitten, Autopilot, Workflow › Board und Vorlagen, Erweiterungen, MCP-Server), den vollständigen Filterindex (`eintraege.ts`), das gemeinsame CSS und alle Wörter der Seite im Katalog (de und en, in beiden `index.ts` eingetragen). Die Tickets der Welle 2 legen ihre Abschnittskomponenten als eigene Dateien an und tauschen je eine Zeile der Zuordnung Abschnitt → Komponente.

**Bis Welle 2 liefert**, zeigt jeder Abschnitt die alte Komponente, die ihn heute enthält: Allgemein `SettingsGeneral`, Dokumente `SettingsDocuments`, Anbieter › Vorgaben `SettingsProviders` (Verbindungen und Diagnose bis 86 leer), Inbox › Nachrichten die heutige `InboxSettings` (die übrigen drei bis 87 leer), Autopilot und Workflow › Board `SettingsFolder` (Vorlagen bis 90 leer), Erweiterungen `SettingsExtensionsGroup`, MCP-Server `SettingsMcpServerGroup` (aus mcp-server/07 bis 09, bleibt so).

**Weg und Aufräumen:** `actions.settings(group)` (`composables/use-sidebar-actions.ts`) behält seine Aufrufer; alte Gruppen-IDs bilden auf Abschnitte ab (`folder` → `autopilot`, `providers` → `providers`, `mcp-server` → `mcp-server`). 84 löscht `SettingsPage.vue`, `SettingsOutline.vue`, `settings/settings-groups.ts`, `composables/use-settings-sections.ts` und den Sprung im Store `settings-page` (ersetzt durch den gezeigten Abschnitt). Später gelöscht: `SettingsGeneral`, `SettingsDocuments` (85), `SettingsProviders` und der Entwurf mit „Speichern“ (86), der Reiter Einstellungen der Inbox (87), der Reiter Einstellungen des Autopilot-Dialogs (89), `SettingsFolder`, `use-settings-links.ts` und `WorkflowConfigDialog` (90).

**Tests, die das Alte prüfen** (umschreiben, nicht streichen): `tests/unit/renderer/src/components/frame/SettingsPage.test.ts`, `SettingsPage.links.test.ts`, `SidePanel.settings.test.ts` (`aria-current` wird `page`), `settings/settings-groups.node.test.ts`, `stores/settings-page.node.test.ts`, `search/sources/actions.node.test.ts:119` (`go-settings` bekommt Tasten), `tests/unit/main/menu/app-menu-items.test.ts`; E2E unter `tests/e2e/jobs/16-minimap-einstellen/` (`einstellungen-oeffnen` mit den alten Namen der Gliederung, die übrigen Specs dort über `ausgangslage.mjs`) und `tests/e2e/sprache/einstellungen.e2e.mjs`.

**Strg+,:** `go-settings` (`src/shared/app-menu-commands.ts`) ist nur mit geöffnetem Ordner aktiv (`inEnvironment`); das Kürzel gilt in allen Ansichten eines geöffneten Ordners, nicht auf der Startseite.

## Abnahmekriterien

- [x] Die Seite zeigt genau einen Abschnitt; `h1` als „Gruppe / Abschnitt“, für Abschnitte nur dieses Ordners „Dieser Ordner · <Name>“ rechts im Kopf (Unit-Test der Komponente)
- [x] Die Gliederung listet die Gruppen; die Gruppe des gezeigten Abschnitts klappt ihre Unterpunkte auf, der gezeigte trägt `aria-current="page"`; jeder Eintrag ist ein eigener Tab-Stopp (Unit-Test)
- [x] Ist die Gliederung nicht sichtbar, stehen Filter und ein Auswahlfeld mit „Gruppe › Abschnitt“ oben auf der Seite (Unit-Test)
- [x] Filter: findet Einstellungen nach der Beschriftung ihrer Zeile, Enter öffnet den ersten Treffer, Pfeiltasten wandern durch die Treffer, Esc leert erst den Filter, nach der Wahl ist er leer; ohne Treffer „Keine Einstellung“; der Treffer springt zur Zeile und markiert sie kurz (Unit-Tests der reinen Logik als `*.node.test.ts` und der Komponente)
- [x] Strg+, (macOS Cmd+,) öffnet die Seite und setzt den Fokus in den Filter, in jeder Ansicht eines geöffneten Ordners; das Kürzel steht im Register und im Menü (Unit-Test des Registers, bestehende Menütests grün)
- [x] `useSaveSoon`: eine Frist für alle Abschnitte, beim Aushängen schreibt eine wartende Änderung sofort; ein ungültiges Zahlenfeld trägt `aria-invalid`, die Zeile nennt den Bereich als Wort, geschrieben wird nichts (Unit-Tests)
- [ ] Zeilen 44 px hoch, Bedienelement rechts, schmal (Container unter 520 px) gestapelt, ein Haken bleibt neben seiner Beschriftung (Unit-Test der Klassen oder E2E-Messung)
- [x] Gruppen Erweiterungen und MCP-Server als eigene Gruppen ohne Unterpunkte nach Workflow; `actions.settings(group)` öffnet für jede alte Gruppen-ID den passenden Abschnitt; die gelöschten Dateien sind weg, die Tests des Alten umgeschrieben (Unit-Tests, bestehende E2E in `jobs/16` angepasst)
- [x] Alle Texte aus dem Katalog de und en; keine erklärenden Sätze oder Tooltips
- [x] `docs/architecture.md` (Zeile Einstellungen) und `docs/user-flows.md` beschreiben die neue Seite
- [x] E2E in `tests/e2e/jobs/16-minimap-einstellen/`: Strg+, öffnen, Filter tippen, mit Enter zur Zeile springen; Gliederung zu einem Unterpunkt
- [x] `npm run check:fast`, betroffene E2E und `npm run quality:change` grün; CI grün

## Comments

- 2026-12-18: Gebaut in Welle 1, Prüfung am Ende. Commits 007ab2eaf, e8b3eb2e6, 1a299d7bd, a04054b6b, 364866d7e, d17174695. `check:fast` grün bis auf `extension-trust.test.ts` (EPERM symlink, Windows-Konto, nicht 84). Neue Support-Funktion `pressSettingsKey` in `tests/e2e/support/system.mjs`. Abweichungen: Inbox-Abschnitte heißen `inbox-execution`, `inbox-communication`, `inbox-connections`; Seite unter `components/settings/`; Zeilenhöhe und Stapeln nur über Klassen geprüft.

- 2026-12-19: CI grün auf 368087cbf (PR #121, alle Jobs). Review (Spec, Integration, Standards) ohne P0; P1 und P2 behoben. Offen von Hand: Zeilen 44 px hoch, Bedienelement rechts, schmal (Conta.
