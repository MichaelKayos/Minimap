# 124: Die „Probe Entfernen (inbox)“ kennt den Testhelfer des Servers

**What to build:** Die Probe ist wieder grün: Der Testhelfer `serve-inbox.testutil.ts` bindet die Erweiterung Inbox ein und gehört darum zu den Dateien, die mit ihr gehen.

**Type:** bug

**Status:** needs-triage

## Befund

Auf #428 (`c1e410b8b5`) scheitert der Job „Probe Entfernen (inbox)“ mit TS2307: `tests/unit/main/app/serve-inbox.testutil.ts` importiert `@src/main/ipc/plugins/inbox`, steht aber nicht in `scripts/quality/plugin-removal.json`. Die Datei kam mit remote-control/504 nach `main`. Der Job zählt nicht zu „CI grün“.

## Abnahmekriterien

- [ ] `npm run probe:remove -- inbox` besteht, ohne dass eine weitere Datei geduldet wird, die nicht zur Inbox gehört.
  - Prüfung: standard · Lauf der Probe; CI-Job grün · manual
- [ ] Die Tests, die den Helfer einbinden, gehen mit der Inbox oder kommen ohne sie aus.
  - Prüfung: review · Diff · manual

## Comments
