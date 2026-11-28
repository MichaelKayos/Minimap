# 18: Gerüst und Installation

**What to build:** Minimap lässt sich bauen, nach `/Applications` installieren und aus dem Dock starten. Es öffnet sich ein leeres Fenster im Darkmode. Darunter liegt das technische Gerüst aus [Spezifikation](../spec.md) Abschnitt 3 und 4: Electron mit electron-vite, TypeScript, Vue und Pinia, dazu Vitest für spätere Tests. Der Baustein **Plattform** kapselt die Login-Shell (macOS `zsh -l -i`), den Pfad zu `~/.claude` und die Taste Cmd, damit Windows später ohne Neuschreiben geht.

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

- [ ] `npm run install-app` baut eine arm64-`.app` mit electron-builder (ad-hoc signiert, keine `.dmg`) und ersetzt `/Applications/Minimap.app`
- [ ] Die App heißt Minimap, erscheint im Dock und nutzt das Standard-Symbol von Electron
- [ ] Das Fenster ist im Darkmode
- [ ] Der Baustein Plattform bietet: Befehl in der Login-Shell ausführen, Pfad zum Claude-Ordner, Taste für Kürzel (Cmd/Strg). Sonst nutzt der Code `path` und `os.homedir()`, keine festen Pfade
- [ ] `npm test` führt Vitest aus (darf anfangs leer sein)
