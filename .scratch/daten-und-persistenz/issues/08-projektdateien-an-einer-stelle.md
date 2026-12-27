# 08: Was Minimap im Projekt ablegt, an einer Stelle

**What to build:** Eine Liste der Pfade, die Minimap unter `.minimap/` im Projekt liest und schreibt, wie `APP_FILES` für die App-Daten; die verstreuten Textpfade, zuerst `.minimap/chats`, nutzen sie.

**Type:** task

**Status:** needs-triage

## Befund

- `.minimap/chats` steht als Text oder `childEntry`-Kette an mindestens zwölf Stellen: `src/main/agent-inbox/artifacts.ts:71`, `inactive.ts:49`, `claim-proof.ts:16`, `exchange-history.ts:20`, `exchange.ts:132`, `coordinator.ts:249`, `jobs.ts:68`, `index.ts:80`, `checkpoint.ts:115`, `inbox-ignore.ts:35`, `src/main/adapters/git-cli/git-cli.ts:187`, `src/main/adapters/ripgrep/text-search.ts:28`.
- Weitere Pfade (`.minimap/workflow.json`, `setup.json`, `worktree.json`, `templates/`, `studio/`, `reviews/`) haben je eigene Konstanten in ihren Modulen. Es gibt keine Stelle, die sagt, was Minimap im Projekt ablegt; für Nutzer und für `.gitignore`-Hinweise wäre das die Quelle.
- PR #49 (gemergt) hat `.minimap/extensions/` (`src/main/ipc/plugins/user-extensions.ts:50`, `extension-tools.ts:97`, `extension-development.ts:77`), `.minimap/extension-settings/` (`src/main/ipc/routes/extension-api-store.ts:25`) und das Lesen von `.minimap/agents` (`src/main/agent-profiles/read.ts`) gebracht; die Liste nimmt sie auf.

## Abnahmekriterien

- [ ] Eine Liste in `src/shared` nennt jeden Pfad unter `.minimap/`, den die App liest oder schreibt, mit einem Satz Zweck je Eintrag.
  - Prüfung: standard · Abgleich der Liste gegen grep nach .minimap unter src · manual
- [ ] Die zwölf Stellen für `.minimap/chats` nutzen die Liste; kein Textpfad `.minimap/chats` bleibt außerhalb der Liste.
  - Prüfung: standard · bestehende Tests der Inbox grün · manual
- [ ] Die Karte (`specs/karte.md`, Befund 9) verweist auf die Liste.
  - Prüfung: standard · Verweis vorhanden · manual

## Comments

- 2026-12-18: PR #49 ist gemergt (94b02eb4a), Ticket kann beginnen. Die Liste muss die neuen Pfade `.minimap/extensions/` und `.minimap/extension-settings/` gleich mit aufnehmen.
