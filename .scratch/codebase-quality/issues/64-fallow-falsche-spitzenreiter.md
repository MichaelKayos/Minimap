---
stage: verify
---

# 64: fallow: `runCase` vereinfachen, Migrationsskripte einordnen

**What to build:** Vier der neun kritischen fallow-Befunde liegen nicht in der App: `runCase` in `tests/pty/conformance.ts` (zyklomatisch 28, kognitiv 25) und drei Funktionen in `scripts/scratch-migration/`. Sie verdecken die Befunde, die zählen.

**Type:** task

**Status:** resolved

Bezug: [Review](../../../docs/review/foundation-review.md), Abschnitt 6.1. Plan: [Fundament](../../technik/specs/fundament.md), Welle 1.

## Entwurf

- `tests/pty/conformance.ts:68`: `runCase` je Art des Falls in eine eigene Funktion teilen.
- `scripts/scratch-migration/{mapping,move,rewrite}.mjs`: Laut `docs/agents/scratch-migration/README.md` lassen sich die Skripte nach der Umstellung nicht erneut ausführen. Prüfen, ob etwas sie noch braucht (`areas.mjs` ist laut `.fallowrc.jsonc` eine Bibliothek). Wenn nicht: löschen und die Einträge in `.fallowrc.jsonc` entfernen. Wenn doch: unter `health.ignore` mit Begründung.

## Abnahmekriterien

- [x] `tests/pty/conformance.ts` hat keinen fallow-Befund mehr.
- [x] `scripts/scratch-migration/` hat keinen fallow-Befund mehr; was mit den Skripten geschah, steht unter `## Comments`.
- [x] `npm run check` grün.

## Comments

- 2026-12-08, angelegt aus dem Review `docs/review/foundation-review.md`, Abschnitt 6.1.
- Umsetzung (Branch `fund/codebase-quality-64`):
  - `runCase` in `tests/pty/conformance.ts` aufgeteilt in `observe`, `playStep`, `checkStarted`, `checkExit`, `checkOutput`; `runCase` ruft sie in der bisherigen Reihenfolge auf. Die Prüfungen selbst sind unverändert.
  - `scripts/scratch-migration/` komplett gelöscht (`mapping.mjs`, `move.mjs`, `rewrite.mjs`, `areas.mjs`, `pinned.tsv`). Grund: Die Migration ist durch (`docs/agents/scratch-migration/README.md`: „lassen sich danach nicht erneut ausführen“), und `areas.mjs` war nur noch von den Skripten selbst genutzt. Kein `health.ignore`-Eintrag.
  - Wer die Skripte sonst noch nutzte, geprüft per Suche im ganzen Repo (ohne `node_modules`, `.claude`, `.git`):
    - `.fallowrc.jsonc`: Einstiege `scripts/scratch-migration/{mapping,move,rewrite}.mjs` und der Kommentar zu `areas.mjs`. Entfernt.
    - `tests/unit/scripts/scratch-migration/rewrite.test.ts` führte `rewrite.mjs` in einem Temp-Ordner aus (2 Tests). Mit dem Skript gelöscht; der Ordner `tests/unit/scripts/` ist damit leer und weg.
    - Nur Dokumentation: `docs/agents/scratch-migration/README.md` (Protokoll der Migration, bleibt), `docs/agents/issue-tracker.md` (verweist dorthin, bleibt), `docs/review/foundation-review.md` (6.1 nennt das Vorgehen, bleibt).
    - `package.json` (scripts), `eslint.config.js`, `eslint-suppressions.json`, weitere `scripts/` und `tests/`: keine Nutzung.
  - Andere Tickets, die die Migrationsskripte betreffen (Berührung, nicht geändert): `codebase-quality/28` hat Kriterien für `mapping.mjs` `ticketInfo` und `rewrite.mjs` (`mapPath`, `rewriteLink`, Pfeilfunktionen); mit der Löschung sind sie gegenstandslos und sollten dort geschlossen oder verworfen werden. `codebase-quality/16` nennt `rewrite.test.ts` als neuen Test; der ist mit gelöscht. `codebase-quality/03` nennt `areas.mjs` als bewusst kein Einstieg; das gilt nicht mehr.
- Messung (`npm run quality`, Coverage aus `npm test` vorhanden):
  - Vorher: 69 Befunde über der Schwelle, „Failed: health (69 above threshold)“. Darunter `tests/pty/conformance.ts:68 runCase` CRITICAL (28/25, CRAP 197.3), `scripts/scratch-migration/mapping.mjs:58 ticketInfo` CRITICAL (CRAP 132), `scripts/scratch-migration/rewrite.mjs:55 mapPath` und `:81 rewriteLink` CRITICAL (je CRAP 132), dazu weitere Pfeilfunktionen und `move.mjs` in den Listen.
  - Nachher: 60 Befunde („Failed: health (60 above threshold)“). `conformance.ts` und `scratch-migration/` erscheinen in keiner Liste mehr, auch nicht in „File health scores“. Die neuen Hilfsfunktionen liegen unter den Schwellen (Zyklomatik und kognitiv unter 20/15, CRAP unter 30).
- Tests:
  - `npm run test:pty` vorher und nachher: 15 bestanden, 1 übersprungen (ConPTY unter Windows, Grund in der Ausgabe: Ticket `technik/91`).
  - `npm test` vorher: 414 Dateien, 4392 Tests (4377 bestanden, 15 übersprungen; Zahl aus dem ersten Lauf). Nachher: 413 Dateien, 4390 (4375 bestanden, 15 übersprungen). Der Unterschied ist der gelöschte `rewrite.test.ts`. Die Konformitätstests in `npm test` (`conformance.fake.test.ts`, `conformance.unix.pty.test.ts`) laufen grün.
- `npm run check`: Der erste Lauf wurde beendet (Exit 137, vermutlich zu wenig Speicher bei parallelen Agenten, Ausgabe bricht bei einem Test-Lauf ab). Der zweite Lauf ist grün (Exit 0): Typecheck, Lint und `npm test` durch, `npm run quality` berichtend.
- Nicht geprüft: Konformität unter Windows (ConPTY, `technik/91`); im Rahmen dieses Tickets nicht betroffen, da der Windows-Treiber übersprungen wird.
- 2026-12-09, Review: alle Kriterien selbst geprüft. fallow (`npm run quality`) nennt weder `tests/pty/conformance.ts` noch `scripts/scratch-migration/` (60 Befunde); `npm run test:pty` 15 bestanden, 1 übersprungen (Windows); `npm run check` Exit 0. Aufteilung von `runCase` gleichwertig (gleiche Prüfungen, gleiche Reihenfolge). Gelöschter Test prüfte nur `rewrite.mjs`; keine weitere Nutzung der Skripte im Repo außer Doku und Tickets. Keine neuen Unterdrückungen. Erledigt.
