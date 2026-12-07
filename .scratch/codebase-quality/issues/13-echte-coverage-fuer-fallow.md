# 13: Echte Coverage für fallow

**What to build:** Vitest misst Coverage in `npm run check` und gibt sie an fallow, damit der CRAP-Wert auf gemessener statt geschätzter Abdeckung beruht; danach sind die CRAP-Befunde neu gezählt.

**Type:** task

**Blocked by:** 07

**Status:** ready-for-agent

## Abnahmekriterien

- [ ] `@vitest/coverage-v8` ist exakt gepinnt (gleiche Version wie `vitest`), ohne neuen Eintrag in `allowScripts`.
- [ ] `npm test` (oder ein Schritt in `npm run check`) schreibt Coverage in einem Format, das `fallow --coverage` liest; der Ordner ist in `.gitignore`.
- [ ] `npm run quality` nutzt diese Coverage, wenn sie da ist; ohne Coverage läuft es wie bisher (mit Hinweis).
- [ ] In CI (`checks.yml`) bekommt fallow die Coverage aus dem Testschritt.
- [ ] Die Laufzeit von `npm run check` ist vorher/nachher gemessen und im Ticket notiert.
- [ ] Ein neuer Bericht `../research/fallow/crap-<datum>.md` listet die CRAP-Befunde mit echter Coverage, als Grundlage für Ticket 17.
- [ ] `npm run check` grün, CI unter Windows und macOS grün.

## Comments

Entscheidung 6 in Ticket 05: Ohne Coverage schätzt fallow die Abdeckung aus dem Modulgraphen (171 der 227 Befunde waren nur CRAP). Bekannte Grenze: Pfade, die nur E2E prüft, zählen auch mit Coverage als ungetestet.
