# 03: JSON aus Dateitext an einer Stelle lesen

**What to build:** Ein Helfer in `src/shared/util/` liest JSON aus Dateitext (BOM entfernen, Fehler als `undefined` oder Grund), und alle Stellen in `src/shared`, die heute selbst `JSON.parse` mit `try` schreiben, nutzen ihn.

**Type:** task

**Status:** needs-triage

## Befund

- `parsedJson` liegt in `src/shared/workflow/repo-config.ts:73`, wird aber auch von `src/shared/sessions/extension-arguments.ts:1`, `src/main/adapters/extensions/protocol.ts:7` und `src/main/adapters/node-files/inventory-settings.ts:5` genutzt. Wer ihn sucht, findet ihn nicht im Board-Modul.
- Eigene Varianten: `src/shared/workflow/repo-config.ts:19`, `src/shared/canvas/parse.ts:75`, `src/shared/studio/prototype-file.ts:84` (eigener Ausdruck `/^﻿/` statt `stripBom`), `src/shared/git/worktree-setup.ts:48` (ohne BOM-Entfernung: Eine mit BOM gespeicherte `.minimap/worktree.json` gilt als leer, die Befehle fehlen still).
- Handwächter statt `isRecord`: `src/shared/canvas/parse.ts:79`, `src/shared/workflow/repo-config.ts:23`.
- `daten-und-persistenz/10` behob den BOM-Fehler für `workflow.json`, `setup.json` und Canvas; `worktree.json` und Prototyp-Dateien gehören nicht dazu. Dieses Ticket verhindert die nächste Stelle.

## Abnahmekriterien

- [ ] Ein Modul unter `src/shared/util/` bietet das Lesen von JSON aus Dateitext; `parsedJson` zieht dorthin, die Importe in `src/shared/sessions/` und den Adaptern folgen.
  - Prüfung: standard · Kein Import von `parsedJson` aus `workflow/repo-config` mehr · manual
- [ ] `canvas/parse.ts`, `studio/prototype-file.ts`, `git/worktree-setup.ts` und `workflow/repo-config.ts` nutzen den Helfer und `isRecord`; ihr Verhalten bei ungültigem JSON bleibt gleich.
  - Prüfung: standard · Bestehende Tests grün, Ergebnisse und Gründe unverändert · manual
- [ ] `.minimap/worktree.json` mit BOM liefert dieselben Befehle wie ohne.
  - Prüfung: standard · Neuer Fall in den Tests von `worktree-setup` (oder in `fixtures/worktree-setup/`) mit BOM · manual

## Comments
