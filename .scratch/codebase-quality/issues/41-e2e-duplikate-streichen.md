# 41: E2E-Fälle streichen, die Unit-Tests schon ganz prüfen

**What to build:** Die 14 E2E-Fälle, deren Verhalten vorhandene Vitest-Tests nach der Erkundung ohne Rest prüfen, sind aus `tests/e2e/minimap.e2e.mjs` entfernt.

**Type:** task

**Status:** needs-triage

## Abnahmekriterien

- [ ] Für jeden Fall ist der genannte Unit-Test gegen jede Assertion des E2E-Falls gelesen; was nicht gedeckt ist, bekommt einen Unit-Test, oder der Fall bleibt (mit Grund unter `## Comments`).
- [ ] Entfernt (Zeile am Stand `58c9055`, Unit-Test):
  - [ ] 2206 Git-Branch in der Statusleiste (`src/main/git/branch.test.ts`, `branch-watch.test.ts`)
  - [ ] 3323 startende Session bleibt an einer Stelle (`src/renderer/src/raster-tiles.test.ts`)
  - [ ] 3726 Fehler des Hauptprozesses ins Protokoll (`src/main/logger.test.ts`)
  - [ ] 4298 BOM, Zeilenenden, fehlender Zeilenumbruch (`src/main/explorer/save.test.ts`, `preview/edit-model.test.ts`)
  - [ ] 4662 Speichern fragt bei geänderter Datei (`preview/edit-model.test.ts`, `save.test.ts`)
  - [ ] 4686 eigenes Speichern löst keinen Hinweis aus (`preview/edit-model.test.ts`)
  - [ ] 4702 Datei verschwindet, Speichern legt neu an (`preview/edit-model.test.ts`, `save.test.ts`)
  - [ ] 4719 Änderungen bleiben, wenn die Datei zu groß wird (`preview/edit-model.test.ts`, `preview.test.ts`)
  - [ ] 4786 Automatisch speichern pausiert bei Änderung von außen (`preview/auto-saver.test.ts`)
  - [ ] 5018 Menü fügt nichts ein, wenn das Terminal nicht bedienbar ist (`insert-target.test.ts`, `attach-outcome.test.ts`)
  - [ ] 5628 ✕ schließt eine Hälfte (`split-view.test.ts`)
  - [ ] 5889 Kontextmenü „Daneben öffnen“, Reihenfolge, Ausgrauung (`src/main/explorer/entry-menu.test.ts`)
  - [ ] 6206 Herkunft in Kachel, Kopfzeile, Auswahl (`status.test.ts`, `jsonl-reader.test.ts`)
  - [ ] 6455 Projektname vor `node_modules` (`search/file-index.test.ts`)
- [ ] Hilfen, die nur diese Fälle nutzten, sind mit entfernt; `docs/electron-testing.md` („Was die Suite prüft“) ist nachgeführt.
- [ ] `npm run test:e2e` grün; die Laufzeit der Stufe `fake` vorher und nachher ist notiert (erwartet knapp 2 Minuten weniger).

## Comments

Aus `../research/tests/e2e-zu-unit-2026-12-08.md`. Braucht keine neue Infrastruktur. Die 14 sind Kandidaten: Gelesen wurde in der Erkundung nur ein Teil der Unit-Tests (`edit-model.test.ts`, `raster-tiles.test.ts`, `branch.test.ts`); bei 5628 (✕-Klick) und 5889 (Ordner melden `canOpenBeside: false`) bleibt ein kleiner Rest, den der Split-Smoke beziehungsweise ein Store-Test abdeckt. Die elf übrigen Duplikate der Erkundung haben einen kleinen Rest und fallen mit ihrem Bereichsticket weg. Zeilen verschieben sich; die Titel stehen im Bericht.
