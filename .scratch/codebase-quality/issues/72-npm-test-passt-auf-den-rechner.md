# 72: `npm test` passt auf den Entwicklungsrechner

**What to build:** `npm test` wird mit Vorgabewerten auf dem Entwicklungsrechner (7 GB) vom Kernel beendet, weil das Projekt `dom` mit `vmThreads` über 4,6 GB wächst.

**Type:** bug

**Blocked by:** 71

**Status:** ready-for-agent

Plan: [Politur](../../technik/specs/politur.md), Paket 0.1. Belege im [Review](../../../docs/review/foundation-review-2.md).

## Was passiert

`npm test` wird mit Vorgabewerten auf dem Entwicklungsrechner (7 GB) vom Kernel beendet, weil das Projekt `dom` mit `vmThreads` über 4,6 GB wächst.

## Entwurf

Bezug: Review 2.1. **Was:** `npm test` wird mit Vorgabewerten vom Kernel beendet: Das Projekt `dom` läuft mit `pool: 'vmThreads'` in einem Prozess, der über 4,6 GB wächst. Die Zahl der Worker oder der Speicher je Worker wird in `vitest.config.ts` begrenzt (die Namen der Optionen in der Doku von Vitest 5 nachlesen, nicht raten), sodass niemand eine Umgebungsvariable kennen muss. CI darf mehr nehmen.

## Abnahmekriterien

- [ ] `systemd-run --user --scope -p MemoryMax=4G -p MemorySwapMax=0 npm test` läuft dreimal hintereinander durch; Spitze des Speichers (`/usr/bin/time -v`) steht im Ticket.
- [ ] Die Laufzeit steht daneben, mit dem Wert vorher (71 s mit drei Workern).
- [ ] [ADR 0010](../../../docs/adr/0010-komponententests-mit-happy-dom.md) nennt die Grenze und den Grund; `technik/152` verweist darauf.
- [ ] CLAUDE.md sagt in einem Satz, dass zwei Läufe von `npm run check` nicht nebeneinander laufen.

## Comments

- 2026-12-09, angelegt aus dem Plan Politur, Welle 0.
