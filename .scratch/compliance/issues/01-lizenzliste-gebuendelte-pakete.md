---
stage: verify
---

# 01: Lizenz von @xyflow/vue fehlt in der Lizenzliste

**Früher:** `codebase-quality/08`

**What to build:** `@xyflow/vue` (mit seinen Abhängigkeiten `@xyflow/system` und `@vueuse/core`) wird in die Oberfläche gebündelt, steht aber nicht in `BUNDLED_IN_RENDERER` (`scripts/licenses.mjs`); die Lizenztexte fehlen darum vermutlich in der ausgelieferten Lizenzdatei.

**Type:** bug

**Status:** ready-for-agent

## Was passiert

`@xyflow/vue` (mit seinen Abhängigkeiten `@xyflow/system` und `@vueuse/core`) wird in die Oberfläche gebündelt, steht aber nicht in `BUNDLED_IN_RENDERER` (`scripts/licenses.mjs`); die Lizenztexte fehlen darum vermutlich in der ausgelieferten Lizenzdatei.

## Was passieren sollte

Jedes Paket, das Vite in die Oberfläche bündelt und das nicht in `dependencies` steht, steht in `BUNDLED_IN_RENDERER`, und seine Lizenz landet in der erzeugten Lizenzdatei. Ein Test hält die Liste mit den tatsächlich gebündelten Paketen im Gleichschritt.

## Schritte zum Nachstellen

1. `node scripts/licenses.mjs` ausführen (wie in `build:win` / `build:linux`).
2. In der erzeugten Lizenzdatei nach `@xyflow` suchen: kein Eintrag für `@xyflow/vue`, `@xyflow/system` oder `@vueuse/core`, obwohl `src/renderer/` `@xyflow/vue` importiert (am 2026-12-07 nach dem Merge von PR20 so nachgestellt).

## Abnahmekriterien

- [x] Ein Unit-Test vergleicht `BUNDLED_IN_RENDERER` mit den Paketen, die Code unter `src/renderer/` und `src/shared/` zur Laufzeit importiert und die nicht in `dependencies` stehen (Typ-Importe zählen nicht). Fehlt ein Paket oder steht eins zu viel in der Liste, schlägt er mit dem Paketnamen fehl.
- [x] Der Test schlägt vor der Korrektur wegen `@xyflow/vue` fehl und ist danach grün.
- [x] `@xyflow/vue` steht in `BUNDLED_IN_RENDERER`; die Schritte zum Nachstellen zeigen danach die Lizenztexte von `@xyflow/vue`, `@xyflow/system` und `@vueuse/core` in der erzeugten Lizenzdatei.
- [x] `npm run check` grün.

## Comments

Gefunden in Ticket quality/12 (Entscheidung 1): fallow meldete die drei Pakete als „devDependency in Produktion“, und sie fehlten in der Liste. Ob die Lizenz in einer ausgelieferten App tatsächlich fehlte, ist nicht nachgeprüft.

Nach dem Merge von PR20 (2026-12-07): PR20 hat `@vue-flow/*` durch `@xyflow/vue` ersetzt; der Fehler besteht mit dem neuen Paket weiter (fallow meldet es als „devDependency in Produktion“, `BUNDLED_IN_RENDERER` kennt es nicht). Ticket darauf umgeschrieben.

Umgesetzt 2026-12-08 (6255b59, 817d51e): Die Liste steht jetzt in `scripts/bundled-in-renderer.mjs` (mit `.d.mts` für tsc), weil `licenses.mjs` beim Laden schreibt und ein Test es darum nicht importieren kann. Wächter: `tests/lint/gebuendelte-pakete.test.ts`; liest Importe per regulärem Ausdruck (auch `.vue`, ohne `*.test.ts`/`.d.ts`), Typ-Importe und reine `{ type … }`-Listen zählen nicht. Rot vor der Korrektur (`fehlt in scripts/bundled-in-renderer.mjs: @xyflow/vue`), danach grün. `node scripts/licenses.mjs`: 110 Pakete, darin `@xyflow/vue 2.0.3`, `@xyflow/system 1.0.1`, `@vueuse/core 14.4.0` (plus `@vueuse/metadata`, `@vueuse/shared`). Nicht geprüft: eine tatsächlich gepackte App.
