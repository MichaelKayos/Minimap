# 131: Entscheidungen von Explorer und Adaptern nach `shared`

**What to build:** Der Explorer und drei Adapter treffen Entscheidungen, die nach der Leitregel in `src/shared` gehören, darunter eine Sortierung mit `Intl.Collator('de')`, die ein Backend in Rust nicht nachbilden kann.

**Type:** task

**Blocked by:** 111

**Status:** ready-for-agent

Bezug: [Review](../../../docs/review/foundation-review.md), Abschnitt 4.7. Plan: [Fundament](../specs/fundament.md), Welle 3.

## Entwurf

- Explorer: `startsProgram` (`open-entry.ts:42`), die Einordnung der Vorschau (`preview.ts:10-20,60-78`), `BLOCKED` (`delete.ts:65`), `describe` (`save.ts:49`).
- Sortierung: `explorer/entries.ts:15,52` sortiert mit `Intl.Collator('de')` im Hauptprozess. Der Hauptprozess liefert unsortiert, die Oberfläche sortiert in der Sprache der App.
- Adapter: `gitdirTarget`/`locateGit` (`adapters/node-files/git-files.ts:47-69`) und das Lesen von HEAD (`git/branch.ts:27-33`); das Mischen der Einstellungen, `repositoryRoot` und `localSettingsFiles` (`adapters/claude-data/settings.ts:42-105`); die Regel fürs Einfügen (Text vor Bild vor Dateien) in `adapters/electron/clipboard-paste.ts:19-36`. Die Adapter liefern rohe Fakten, `src/shared` entscheidet.
- Fixtures je Entscheidung.

## Abnahmekriterien

- [ ] Die genannten Entscheidungen stehen in `src/shared` mit Tabellen.
- [ ] `src/main` enthält kein `Intl.Collator`.
- [ ] Die drei Adapter enthalten nur noch Lesen und Weiterreichen.
- [ ] `npm run check` grün.

## Comments

- 2026-12-08, angelegt aus dem Review `docs/review/foundation-review.md`, Abschnitt 4.7.
