# 02: Gerüst und Installation

**Früher:** `technik/05`, davor `session-app/18`

**What to build:** Minimap lässt sich bauen, nach `/Applications` installieren und aus dem Dock starten. Es öffnet sich ein leeres Fenster im Darkmode. Darunter liegt das technische Gerüst aus [Spezifikation](../../sessions/specs/session-app.md) Abschnitt 3 und 4: Electron mit electron-vite, TypeScript, Vue und Pinia, dazu Vitest für spätere Tests. Der Baustein **Plattform** kapselt die Login-Shell (macOS `zsh -l -i`), den Pfad zu `~/.claude` und die Taste Cmd, damit Windows später ohne Neuschreiben geht.

**Blocked by:** None (can start immediately)

**Status:** resolved

- [x] `npm run install-app` baut eine arm64-`.app` mit electron-builder (ad-hoc signiert, keine `.dmg`) und ersetzt `/Applications/Minimap.app`
- [x] Die App heißt Minimap, erscheint im Dock und nutzt das Standard-Symbol von Electron
- [x] Das Fenster ist im Darkmode
- [x] Der Baustein Plattform bietet: Befehl in der Login-Shell ausführen, Pfad zum Claude-Ordner, Taste für Kürzel (Cmd/Strg). Sonst nutzt der Code `path` und `os.homedir()`, keine festen Pfade
- [x] `npm test` führt Vitest aus (darf anfangs leer sein)

## Comments

### Beim Abschluss nachgetragen (2026-12-01)

- Nachträglich am heutigen Stand geprüft: `npm test`, Paketierungs-Einstellungen, Code und die installierte App (arm64, ad-hoc signiert, Electron-Symbol, im Dock nicht ausgeblendet). `npm run install-app` wurde dabei nicht neu ausgeführt. Die Schnittstelle von „Plattform“ wurde später für Windows umgebaut.
