# Lokale Prüfungen: App-Rahmen M1 (Tickets 16 bis 20)

Geprüfter Stand: `c4d295ffc`, Branch `pr-357/stand` (25. Dezember 2026). **Behebung:** FORMAT-1 behoben mit `f7e1724df`, dem neuen Kandidaten. Er unterscheidet sich von `c4d295ffc` nur im Umbruch dieser einen Zeile; `format:check`, ESLint der Datei und der Regeltest (16 von 16) sind darauf grün, die übrigen Ergebnisse gelten weiter.

## FORMAT-1. P1 · Die Formatprüfung ist rot

**Stelle:** tests/lint/importeure-der-rahmen-stores.test.ts:26

**Befund:** `npm run format:check` meldet diese eine Datei, auf `main` (`bd8fa8bdc`) ist die Prüfung grün. Ebenso rot auf `b620a65c8` und `931bd6965`. Die CI würde daran scheitern.

**Vorschlag:** Ein Commit direkt auf `c4d295ffc`, der nur diese Datei mit oxfmt formatiert. Dann gelten die übrigen Ergebnisse weiter.

## Ergebnisse

| Prüfung | Ergebnis |
| --- | --- |
| `check:fast -- origin/main` | grün, 11 883 Tests in 1496 Dateien (mit Git 2.56) |
| `check:push -- --voll` | nur `format:check` rot; ESLint, oxlint, Regeltests (97), `quality:static`, alle Typprüfungen samt vue-tsc, Build und Budget grün |
| `quality:change` | kein sicherer neuer Befund; ein Wert aus geschätzter Coverage (`scripts/quality/quality.mjs:161` `frameBoundary`, CRAP 30), den die CI misst |
| E2E, ganze erste Stufe | 249 von 254 im ersten Lauf (als root). In der Wiederholung ohne CAP_DAC_OVERRIDE und mit `ELECTRON_DISABLE_SANDBOX=1` alle fünf grün: `dateien-loeschen:132`, `ticket-anlegen:79`, `ticket-weiterschieben:103`, `abnahme-im-worktree:168`, `erweiterungen-vertrauen:61`. `erweiterungen-vertrauen:61` wackelt auch auf `main` (Vergleich über je vier Läufe) |

**Urteil:** Rahmen 1 bis 3 frei für den Prüfstand mit `f7e1724df0ce7358b2234a7c0308b0306aaebf17`. Kein offener P0 oder P1. Nicht geprüft: macOS, Windows.

**Nachtrag:** „Kein offener P1“ gilt nicht mehr, siehe [Urteile zu den Tickets](ticket-urteile-rahmen-m1.md).
