# 08: Lizenzen von @vue-flow fehlen in der Lizenzliste

**What to build:** `@vue-flow/background`, `@vue-flow/core` und `@vue-flow/node-resizer` werden in die Oberfläche gebündelt, stehen aber nicht in `BUNDLED_IN_RENDERER` (`scripts/licenses.mjs`); ihre Lizenztexte fehlen darum vermutlich in der ausgelieferten Lizenzdatei.

**Type:** bug

**Status:** ready-for-agent

## Was passiert

`@vue-flow/background`, `@vue-flow/core` und `@vue-flow/node-resizer` werden in die Oberfläche gebündelt, stehen aber nicht in `BUNDLED_IN_RENDERER` (`scripts/licenses.mjs`); ihre Lizenztexte fehlen darum vermutlich in der ausgelieferten Lizenzdatei.

## Was passieren sollte

Jedes Paket, das Vite in die Oberfläche bündelt und das nicht in `dependencies` steht, steht in `BUNDLED_IN_RENDERER`, und seine Lizenz landet in der erzeugten Lizenzdatei. Ein Test hält die Liste mit den tatsächlich gebündelten Paketen im Gleichschritt.

## Schritte zum Nachstellen

1. `node scripts/licenses.mjs` ausführen (wie in `build:win` / `build:linux`).
2. In der erzeugten Lizenzdatei nach `@vue-flow` suchen: kein Eintrag, obwohl `src/renderer/` `@vue-flow/core`, `@vue-flow/background` und `@vue-flow/node-resizer` importiert.

## Abnahmekriterien

- [ ] Ein Unit-Test vergleicht `BUNDLED_IN_RENDERER` mit den Paketen, die Code unter `src/renderer/` und `src/shared/` zur Laufzeit importiert und die nicht in `dependencies` stehen (Typ-Importe zählen nicht). Fehlt ein Paket oder steht eins zu viel in der Liste, schlägt er mit dem Paketnamen fehl.
- [ ] Der Test schlägt vor der Korrektur wegen der drei `@vue-flow/*`-Pakete fehl und ist danach grün.
- [ ] `@vue-flow/background`, `@vue-flow/core` und `@vue-flow/node-resizer` stehen in `BUNDLED_IN_RENDERER`; die Schritte zum Nachstellen zeigen danach ihre Lizenztexte in der erzeugten Lizenzdatei.
- [ ] `npm run check` grün.

## Comments

Gefunden in Ticket 05 (Entscheidung 1): fallow meldete die drei Pakete als „devDependency in Produktion“, und sie fehlten in der Liste. Ob die Lizenz in einer ausgelieferten App tatsächlich fehlte, ist nicht nachgeprüft.
