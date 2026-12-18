---
stage: verify
---

# 32: Attach vor dem ersten Bild reproduzierbar prüfen

**Früher:** `technik/193`

**What to build:** Unter Last wird die Fehlermeldung im Test zum ersten Bild, bevor das Ende des Prozesses eintrifft. Die Fälle 07:90 und 07:130 scheiterten auch auf der Basis von PR 35.

**Type:** task

**Status:** ready-for-agent

## Entscheidungen

1. Nur für die beiden Fixtures zum frühen Ende die Reihenfolge von Ausgabe und Exit deterministisch machen. 2. Die echten Bytes, Exit-Nachweise und erneuten Versuche erhalten. Der späte Fehler bleibt ein eigener Fall.

## Abnahmekriterien

- [x] Die Fälle zum frühen und späten Ende unterscheiden sich reproduzierbar.
- [x] Die bisherigen Assertions, Produktfristen und die echte PTY bleiben erhalten.

## Comments

- 2026-12-12, Welle 0. Aus den Nachprüfungen von PR 35, Basis `47ca5910c`.

- 2026-12-12, Gebaut in Welle 4, Prüfung am Ende. `bd7a1fd7c`. Der Fake-Einstieg legt ausschließlich für die beiden Fixtures zum frühen Attach-Ende die letzte Ausgabe direkt vor die echte Exit-Meldung. 35 fokussierte Tests bestanden. Keine Änderung der Produktfristen.

- 2026-12-12, Integrierter Stand `46a3b850a` unter Windows x64. `npm run check` mit `MINIMAP_TEST_WORKERS=3` bestanden, 773 Dateien, 9.083 Tests bestanden und 36 übersprungen. Typprüfung, Lint, Build, Einstiegsbudget und gemessene Qualität grün. `npm run quality:change -- --base 47ca5910c` bestanden, keine neue Komplexität, Duplikate oder toter Code.
