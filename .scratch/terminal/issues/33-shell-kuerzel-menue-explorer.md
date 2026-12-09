# 33: Shell: Kürzel, Menüeintrag und „Terminal hier öffnen“

**What to build:** „Neues Terminal“ gibt es auch als Tastenkürzel (`Strg+Umschalt+`` / `⌘+Umschalt+``) und als Menüeintrag unter „Neue Session“; im Datei-Explorer öffnet „Terminal hier öffnen“ eine Shell im gewählten Ordner.

**Type:** task

**Blocked by:** 29

**Status:** needs-triage

Plan: [Shell](../specs/shell.md), Entscheidungen 4, 6, 17.

## Entwurf

- Kürzel: `src/shared/menu-keys.ts`, Befehl in `src/shared/app-menu-commands.ts` (ohne `startsSession`, also auch ohne Claude Code an), Menü in `src/main/menu/menu-template.ts`.
- Prüfen: Auf deutscher Tastatur ist `` ` `` eine Tottaste. Geht das Kürzel dort nicht zuverlässig, eine Ausweichtaste vorschlagen und im Ticket festhalten.
- Explorer: `src/main/explorer/context-menu.ts`, Eintrag nur an Ordnern.

## Abnahmekriterien

- [ ] Das Kürzel ist `Strg+Umschalt+`` unter Windows und Linux, `⌃⇧`` unter macOS (Entscheidung 17), erkannt an der Taste `Backquote`, nicht am Zeichen. Es öffnet eine Shell, auch mit deutscher Tastatur (von Hand geprüft, im Ticket vermerkt).
- [ ] Der Menüeintrag „Neues Terminal“ steht unter „Neue Session“ und zeigt das Kürzel; er ist auch ohne Claude Code an.
- [ ] Rechtsklick auf einen Ordner im Explorer bietet „Terminal hier öffnen“; die Shell startet in diesem Ordner. An Dateien gibt es den Eintrag nicht.
- [ ] Texte auf Deutsch und Englisch.
- [ ] `npm run check` und `npm run quality:change` grün.

## Comments

- 2026-12-09, angelegt aus dem Grilling zur Shell.
