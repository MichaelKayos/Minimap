# 46: Shell: Kürzel, Menüeintrag und „Terminal hier öffnen“

**What to build:** „Neues Terminal“ gibt es auch als Tastenkürzel (`Strg+Umschalt+`` / `⌘+Umschalt+``) und als Menüeintrag unter „Neue Session“; im Datei-Explorer öffnet „Terminal hier öffnen“ eine Shell im gewählten Ordner.

**Type:** task

**Blocked by:** 42

**Status:** ready-for-agent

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
- 2026-12-10, Triage: Gebaut auf dem Stand von 42 (`b42bbdc9`), parallel zu 43, 48, 49. Das Kürzel folgt Entscheidung 17 (`⌃⇧`` unter macOS), nicht dem `⌘` in „What to build“.
- 2026-12-10, Triage: Ein Beschleuniger von Electron erkennt das Zeichen, nicht die Lage der Taste. Darum hört das Fenster selbst auf `event.code === 'Backquote'` mit Strg+Umschalt ohne Alt und Cmd (`useWindowKey` im Erfassen, vor xterm), auf allen Systemen; das Menü zeigt das Kürzel nur (`registerAccelerator: false`, damit es unter Windows und Linux nicht ein zweites Mal auslöst). Unter macOS kennt Electron diese Option nicht; dort verhindert `preventDefault` im Fenster das Menü-Kürzel, von Hand noch nicht geprüft. Die Prüfung mit deutscher Tastatur bleibt von Hand offen.
- 2026-12-10, Triage: Ob ein Eintrag ein Ordner ist, entscheidet der Hauptprozess (`files.kind`), nicht die Oberfläche; „Terminal hier öffnen“ geht auch ohne Claude Code. `shell.open` bekommt den Ordner relativ zur Umgebung und prüft ihn selbst (`files.resolve`, nur Ordner in der Umgebung, auch über einen Verweis nach drinnen); sonst antwortet es `no-folder`, und die Shell gilt als beendet (bis 43 „Start gescheitert“ zeigt).
