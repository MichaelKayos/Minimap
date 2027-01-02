# 09: Das Projekt-Kit im eigenen Repository

**What to build:** `.minimap/kit.mjs` liegt eingecheckt in diesem Repository, sodass jeder Klon Board, Tickets und Blocker ohne `npm install` und ohne App abfragt.

**Type:** task

**Status:** ready-for-agent

Plan: [Delivery System](../spec.md) · Entscheidungen D1

**Anlass:** Wir liefern das Kit aus, haben es selbst aber nicht. Mit einer Kopie der Vorlage beantwortete ein frischer Klon am 28.12. sechs probierte Befehle.

**Wo:** Vorlage `packages/project-kit/kit.mjs.txt`, `npm run kit:build`, `tests/unit/scripts/project-kit.test.ts`, Ausnahmen für Format, Lint und Analyse; ein Satz in `ENVIRONMENT.md` oder `AGENTS.md`.

**Grenzen:** Kopieren nach `docs/projekt-kit.md`, Abschnitt „Von Hand“. Die Datei hat rund 18.700 Zeilen und liegt damit doppelt im Repository; `kit:build` schreibt deshalb beide zusammen. Die App führt das Kit weiter nie aus (ADR 0055).

## Abnahmekriterien

- [ ] Ein frischer Klon ohne `node_modules` beantwortet `node .minimap/kit.mjs stand`.
  - Prüfung: critical · Lauf in einem frischen Klon · manual
- [ ] `npm run kit:build` schreibt Vorlage und Kopie gleich; ein Test wird rot, wenn sie sich unterscheiden.
  - Prüfung: standard · Test · manual
- [ ] Format, Lint, Analyse und Paketbau behandeln die Kopie nicht als eigenen Quelltext.
  - Prüfung: review · `check:push` und `quality:change` ohne Befund zur Datei · manual
- [ ] Die Anleitung für Agenten nennt das Kit an einer Stelle, mit einem Beispiel.
  - Prüfung: standard · Lesen · manual

## Comments
