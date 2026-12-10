# 53: Eigenes Menü „Diagnose“

**What to build:** Die Diagnose-Einträge ziehen aus „Hilfe“ in ein eigenes Menü „Diagnose“, auf allen drei Systemen, mit Texten in `de` und `en`.

**Type:** task

**Blocked by:** –

**Status:** ready-for-agent

Plan: [Politur](../../technik/specs/politur.md), Paket 6.10, Größe S, Modell `sonnet`.

## Entwurf

Bezug: Entscheidung 16 im Gespräch nach Welle 5; [technik/182](../../technik/issues/182-schutz-an-einer-stelle.md) (Auslegung dort: Eintrag unter „Hilfe“ statt eigenes Menü).

**Heute** (auf `4a1d3d96`): Die fünf Einträge `diagnostics-start`, `diagnostics-stop`, `diagnostics-folder`, `diagnostics-crash-folder` und `diagnostics-devtools` stehen im Register mit `menu: 'help', section: 'diagnostics'` (`src/shared/app-menu-commands.ts:149-168`). `AppSubmenu` kennt `'file' | 'view' | 'go' | 'help'` (Z. 36). `src/main/adapters/electron/menu-template.ts:163` baut „Hilfe“ aus `sectionsOf('help')`, Z. 178 die Reihenfolge der Menüs. Die Titel stehen unter `menu.diagnostics` in `src/shared/i18n/de/menu.ts:77-83` (und `en`); ein Titel für das Menü selbst fehlt.

**Was:**
- Ein neues Untermenü `diagnostics` in `AppSubmenu` und in `menu-template.ts`, mit diesen Einträgen in dieser Reihenfolge: Performance-Aufzeichnung starten, Aufzeichnung speichern, Diagnoseordner öffnen, Absturzberichte-Ordner öffnen, Entwicklerwerkzeuge öffnen.
- Das Menü steht unter macOS, Windows und Linux; Stelle in der Leiste: vor „Hilfe“.
- Titel des Menüs in `src/shared/i18n/de/menu.ts` („Diagnose“) und `en/menu.ts` („Diagnostics“).
- Was in technik/182 sonst entschieden ist, bleibt: Entwicklerwerkzeuge im Paket nur über diesen Eintrag; die Knöpfe „Neu laden“/„Warten“ bei hängender Seite bleiben.
- Das Rezept `docs/howto/menuebefehl-mit-kuerzel.md` nennt das neue Untermenü, falls es die Liste der Menüs aufzählt.

## Abnahmekriterien

- [ ] `tests/unit/main/adapters/electron/menu-template.test.ts`: Für `darwin`, `win32` und `linux` gibt es ein Menü „Diagnose“ mit den fünf Einträgen in der Reihenfolge oben, und „Hilfe“ enthält keinen davon.
- [ ] Im ausgelieferten Paket öffnen sich die Entwicklerwerkzeuge weiter nur über „Diagnose › Entwicklerwerkzeuge öffnen“ (bestehender Test angepasst, grün).

## Comments

- 2026-12-10, angelegt aus dem Gespräch nach Welle 5 (Plan Politur, Welle 6).

- 2026-12-10, umgesetzt (Paket 6.10): `AppSubmenu` kennt `diagnostics`; die fünf Einträge `diagnostics-*` stehen mit `menu: 'diagnostics'` im Register, `menu-template.ts` baut daraus das Menü „Diagnose“/„Diagnostics“ (Titel `menu.diagnostics.label` in `de` und `en`). Stelle: nach „Gehe zu“, vor „Fenster“ und „Hilfe“, auf allen drei Systemen gleich. Begründung: Unter macOS stehen „Fenster“ und „Hilfe“ nach Konvention am Ende der Leiste, ein eigenes Menü gehört davor; auf Windows und Linux gilt dieselbe Reihenfolge, damit die Leiste auf allen Systemen gleich bleibt. „Hilfe“ enthält nur noch „Über Minimap“ (nicht macOS) und „Protokoll-Ordner öffnen“. Keine Rolle `toggleDevTools` und kein Kürzel im Paket. Das Rezept zählt die Untermenüs nicht auf, daher unverändert.
  - Tests: `menu-template.test.ts` (neuer Fall je darwin/win32/linux, Reihenfolge der Menüleiste, Hilfe angepasst); E2E `09-diagnose-und-menue` (Menüleiste mit „Diagnose“; sonst suchte kein E2E-Fall über „Hilfe“, die Diagnose-Einträge laufen über `clickId`).
