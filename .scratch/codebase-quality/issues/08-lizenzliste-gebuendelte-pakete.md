# 08: Lizenzliste: gebündelte Pakete vollständig und geprüft

**What to build:** `@vue-flow/*` kommt in `BUNDLED_IN_RENDERER` (`scripts/licenses.mjs`), und ein Test stellt sicher, dass die Liste zu den Paketen passt, die die Oberfläche wirklich bündelt.

**Type:** task

**Status:** ready-for-agent

## Abnahmekriterien

- [ ] `@vue-flow/background`, `@vue-flow/core` und `@vue-flow/node-resizer` stehen in `BUNDLED_IN_RENDERER`; ihre Lizenztexte landen in der erzeugten Lizenzdatei.
- [ ] Ein Unit-Test vergleicht `BUNDLED_IN_RENDERER` mit den Paketen, die Code unter `src/renderer/` und `src/shared/` zur Laufzeit importiert und die nicht in `dependencies` stehen (Typ-Importe zählen nicht). Fehlt ein Paket oder steht eins zu viel in der Liste, schlägt er mit dem Paketnamen fehl.
- [ ] Der Test schlägt fehl, wenn man einen Eintrag entfernt (geprüft und zurückgenommen).
- [ ] `npm run check` grün.

## Comments

Befund aus Ticket 05, Entscheidung 1: fallow meldete die drei Pakete als „devDependency in Produktion“, und sie fehlten in der Liste. Ob die Lizenz in der ausgelieferten App fehlte, ist nicht nachgeprüft.
