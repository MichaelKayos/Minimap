# 07: Pull-Request-Skills im frischen Klon

**What to build:** Das Skript für die Akten der Pull Requests läuft mit Node allein, ohne `npm install`.

**Type:** task

**Status:** ready-for-agent

Plan: [Delivery System](../spec.md) · Entscheidungen D1

**Anlass:** Im frischen Klon bricht `node .claude/skills/claim-pr/pr-record.mjs --fields` mit `ERR_MODULE_NOT_FOUND` für `yaml` ab (nachgestellt am 28.12.). 14 Skills nennen dieses Skript, darunter `start-pr`, `claim-pr` und `continue-pr`. Die Skripte von `session-channel` und `product-team` laufen dort.

**Weg:** Wie beim Projekt-Kit und den Diagrammen ein lesbares Bündel einchecken, mit einem Test, der es mit der Quelle vergleicht. Der Aufruf `node .claude/skills/claim-pr/pr-record.mjs` bleibt.

**Wo:** `.claude/skills/claim-pr/`, `scripts/lib/pr-record.mjs`, `record-file.mjs`, `record-folder.mjs`; Vorbild `scripts/project-kit/bundle.mjs`; Test `tests/unit/scripts/skill-skripte.test.ts`.

**Grenzen:** `idea` und `pr-report` laden ebenfalls Pakete und bleiben hier außen vor. Format und Sperre der Akten ändern sich nicht.

## Abnahmekriterien

- [ ] In einem frischen Klon ohne `node_modules` laufen `--fields`, `--new`, `--set` und `--sync`.
  - Prüfung: critical · Test in einem Ordner ohne `node_modules` · manual
- [ ] Das Bündel ist lesbar, nennt die Lizenzen der enthaltenen Pakete und keinen Pfad des Baurechners.
  - Prüfung: standard · Test · manual
- [ ] Ein Test wird rot, wenn Quelle und Bündel auseinanderlaufen, und nennt den Befehl zum Neubauen.
  - Prüfung: standard · Test mit geänderter Quelle · manual
- [ ] Alle vorhandenen Tests zu den Akten laufen unverändert.
  - Prüfung: critical · Lauf der Tests `pr-record*` und `record-file` · manual

## Comments
