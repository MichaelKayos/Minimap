---
stage: verify
---

# 31: Eine Prüfung vor dem Push

**What to build:** `npm run check:push` prüft vor dem Push, was sonst erst die CI meldet: Format, oxlint, ESLint für geänderte Dateien, toter Code, feste Texte, das Einstiegsbudget und die erzeugten Typen des Erweiterungspakets.

**Type:** task

**Status:** ready-for-agent

Anlass: [Retro zu PR #278](../../../docs/retros/pr-claude-sandbox-projekt-9ca4c4-ef5e7c0.md). Fünf von acht roten CI-Läufen kamen aus solchen Prüfungen. Kurz vor dem Merge kamen noch zwei dazu: das Budget und veraltete Typen in `packages/extension-api/types/`. `check:fast` deckt davon nur Typen und oxlint ab.

## Abnahmekriterien

- [x] Je ein absichtlicher Verstoß (Format, oxlint, `max-lines`, unbenutzter Typ, fester Text) macht `check:push` rot
  - Prüfung: standard · jeder Verstoß einzeln gemeldet · manual
  - Beleg: befehl · `npm run check:push` mit allen fünf Verstößen in einem Lauf: rot, jeder unter seinem Schritt gemeldet (siehe Comments) · cd6bea9d5
- [x] Das Einstiegsbudget wird geprüft, wenn sich etwas unter `src/renderer` oder `src/shared` geändert hat
  - Prüfung: standard · mit und ohne solche Änderung · manual
  - Beleg: befehl · `npm run check:push`: mit Änderung unter `src/shared` und `src/renderer` läuft „npm run build → npm run budget“ (und fing 14 Bytes zu viel), ohne eine solche Änderung nicht · cd6bea9d5
- [x] Ein geänderter Typ, den die Erweiterungs-API erreicht, ohne neu erzeugte Dateien macht `check:push` rot und nennt den Befehl zum Erzeugen
  - Prüfung: standard · Änderung an `src/shared/brands.ts` · manual
  - Beleg: befehl · `npm run check:push` nach einem neuen Typ in `src/shared/brands.ts`: „shared/brands.d.ts veraltet, neu schreiben mit `MINIMAP_API_TYPES=write npx vitest run --project lint tests/lint/typenpaket.test.ts`“ · cd6bea9d5
- [x] Die Laufzeit auf einem Entwicklungsrechner steht im Ticket
  - Prüfung: standard · gemessen, erster und zweiter Lauf · manual
  - Beleg: befehl · `npm run check:push`: erster Lauf 521 s, zweiter 226 s, beide unter Last · 2797ebb41
- [x] `AGENTS.md` grenzt `check:push` von `check:fast` und `quality:change` ab
  - Prüfung: review · keine doppelte Regel · manual
  - Beleg: commit · Eintrag unter „Commands“ in `AGENTS.md` · 5eae6b896

## Comments

### Umsetzung

Commits: f4482c4d1 (Befehl, Tests), 5eae6b896 (Doku und Skills), 2797ebb41 (Typfehler, den der erste Lauf fand), cd6bea9d5 (Kopfzeile).

**Laufzeit** auf einem Rechner mit 22 Kernen, während andere Sessions ihn auslasteten, `MINIMAP_TEST_WORKERS=4`, jeweils mit Build und Budget:

- Erster Lauf (ohne `.tsbuildinfo/`): 521 s, davon Typprüfung 454 s. Rot wegen des Typfehlers in `scripts/lib/check-push.mjs`.
- Zweiter Lauf: 226 s, grün. Typprüfung 124 s, oxlint 125 s, ESLint 112 s, Regeltests 94 s, `quality:static` 93 s, Build und Budget 71 s, Format 8 s.
- Ohne Build und Budget, bei mehr Last: 351 s, grün.

**Verstöße**, in einem Lauf, danach zurückgenommen: Format (`format:check`), `debugger` (oxlint), 401 Zeilen (ESLint `max-lines`), unbenutzter Typ in `src/shared/util/as-object.ts` (`quality:static`), fester Text in `TitleBarShell.vue` und veralteter Typ aus `src/shared/brands.ts` (Regeltests). Das Budget wurde auch rot: Der feste Text machte den Einstieg 980.664 Bytes groß, erlaubt sind 980.650. Der Stand des Zweigs liegt also dicht an der Grenze.

**Entscheidungen**

- `quality:static` statt `quality:change`: dieselbe Prüfung wie in der Schnellprüfung der CI, 19 bis 161 s statt 200 s (hier gemessen, grün) bis rund 7 min. Komplexität und CRAP prüft sie nicht. Sie hält beim ersten roten Block an: Ein unbenutzter Typ verdeckt einen Verstoß gegen die Grenzen, bis er behoben ist.
- Das Budget läuft auch nach Änderungen an `package.json`, `package-lock.json`, `electron.vite.config.ts`, `.fallowrc.jsonc` und am Budget selbst.
- Von den Regeltests laufen nur drei. Alle zusammen waren unter Last nach mehreren Minuten nicht fertig.

**Grenze:** ESLint sieht nur geänderte Dateien. Eine geänderte Regel in `eslint.config.js` prüft den Rest erst in der CI.

Von Hand zu prüfen: nichts.
