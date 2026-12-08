# 139: Ein Modul für Hinweise

**What to build:** Die Oberfläche hat drei Systeme für Hinweise mit je eigenen Zeitgebern. Eines schließt einen Hinweis, indem es seinen übersetzten Text mit einem Katalogeintrag vergleicht.

**Type:** task

**Status:** ready-for-agent

Bezug: [Review](../../../docs/review/foundation-review.md), Abschnitt 7. Plan: [Fundament](../specs/fundament.md), Welle 4.

## Entwurf

- Heute: `terminals.notice` und `stopNotice` mit Halten beim Überfahren (`stores/terminals.ts:147-188`), `ticketNotice` und `boardNotice` (`stores/workflow.ts:305-319`), `window-notices.ts`. `stores/workflow.ts:1077` vergleicht `notice.text` mit einem Text aus dem Katalog.
- Ein Modul mit `{ id, kind, tone, action?, ttl }`; Schließen nach `id` oder `kind`. Halten beim Überfahren und mit Fokus einmal.
- Status immer auch als Wort (Grundsatz des Produkts): Der Ton steht nie allein in der Farbe. Ansage über `announcer.ts` an einer Stelle.

## Abnahmekriterien

- [ ] Ein Modul, drei Nutzer; kein Vergleich von Hinweistext mit Katalogtext.
- [ ] Test: Halten beim Überfahren, Ablauf, Schließen nach `kind`.
- [ ] `npm run check` grün.

## Comments

- 2026-12-08, angelegt aus dem Review `docs/review/foundation-review.md`, Abschnitt 7.
