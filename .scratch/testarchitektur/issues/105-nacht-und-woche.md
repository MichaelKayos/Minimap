---
stage: verify
---

# 105: Ein Nachtlauf und ein Wochenlauf

**What to build:** Statt drei Nachtläufen gibt es einen, der nur bei neuem Stand von `main` läuft; Flake-Lauf und volle Unit-Tests unter Windows und macOS laufen wöchentlich.

**Type:** task

**Blocked by:** 98, 103

**Status:** ready-for-agent

Plan: [Teststufen](../specs/teststufen.md) · Entscheidungen 2, 3, 7, 8

**Anforderungen:** A5, A9, A10

„Nachtlauf melden“, `nachstarten.yml` und `scripts/lib/nachtlauf.mjs` hängen an den Namen der Workflows. Die Caches für Windows und macOS füllt heute der nächtliche Lauf von `checks.yml`. Der Zeitplan muss die Verspätung von GitHub einrechnen.

## Abnahmekriterien

- [x] Der Nachtlauf fährt Plattform-Suite, PTY und Paket, E2E auf drei Systemen, Rauchtest im Browser, Probe und Node 26
  - Prüfung: standard · `ci-workflows`-Test · manual
  - Beleg: test · `tests/unit/scripts/ci-workflows-stufen.test.ts` rechnet die Bedingungen je Auslöser aus · testarchitektur/105
- [x] Ohne neuen Commit seit dem letzten vollständigen Nachtlauf startet nur die Abfrage; ein roter Lauf zählt nicht als erledigt
  - Prüfung: standard · Test der Entscheidung · manual
  - Beleg: test · `tests/unit/scripts/nachtlauf-noetig.test.ts` · testarchitektur/105
- [ ] Rote Fälle und Eingriffe des Gerüsts werden wie bisher Issues
  - Prüfung: standard · `nachtlauf`-Tests und ein echter Lauf · manual
- [x] Flake-Lauf und volle Unit-Tests unter Windows und macOS laufen einmal je Woche und von Hand
  - Prüfung: standard · `ci-workflows`-Test · manual
  - Beleg: test · `tests/unit/scripts/ci-workflows-stufen.test.ts` rechnet die Bedingungen je Auslöser aus · testarchitektur/105
- [ ] Eine Woche lang endet der Nachtlauf vor 6 Uhr UTC
  - Prüfung: standard · Lauf-IDs mit Endzeit · manual
- [ ] README-Screenshots, E2E-Zeiten und Caches entstehen weiter
  - Prüfung: review · je ein Beleg aus einem Lauf · manual

## Comments

**Umgesetzt (23.12.2026):**

- Der Nachtlauf bleibt `electron-e2e.yml` unter seinem Namen und ruft `checks.yml` mit `teil: nacht` auf; „Nachtlauf melden“ und nachstarten.yml hören auf den Namen. Geplant 20:23 UTC, der Wochenlauf Sonntag 06:17 UTC.
- Mit dem Label `alle-systeme` laufen im PR jetzt auch die Plattform-Jobs.
- Offen, erst nach dem Merge zu belegen: ein geplanter Lauf mit Issues, eine Woche mit Ende vor 6 Uhr UTC, Screenshots, Zeiten und Caches.

**2026-12-23.** Ins Nachprüfen: Der Nachtlauf lief einmal von Hand auf dem Branch (Lauf 51435464039). macOS-Jobs brachen in fünf Versuchen nach 15 bis 21 Minuten ohne Runner ab; erst im sechsten liefen alle drei Teile der E2E, der dritte mit zwei roten Fällen (Ticket 98). Paket, weitere Stufen und README-Screenshots unter macOS liefen darum nie. „Nachtlauf melden“ mit `--dry-run` machte aus den zwei Fällen zwei Issues, ohne sie anzulegen. Offen ist, was erst geplante Läufe auf `main` zeigen.

**2026-12-24.** Lauf 51531420682 (`2d3850994`, von Hand mit `systeme: alle`) war ganz grün, auch Paket und weitere Stufen unter macOS. Screenshots und E2E-Zeiten gehören nicht zu einem Lauf von Hand.
