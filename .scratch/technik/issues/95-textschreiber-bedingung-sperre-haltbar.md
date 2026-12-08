# 95: Textschreiber: Bedingung vor jedem Umbenennen, Sperre je Ziel, haltbar

**What to build:** Der Textschreiber des Datei-Ports prüft seine Bedingung vor jedem Umbenennversuch neu, schreibt je Ziel nacheinander, legt mit `absent` nichts über eine inzwischen entstandene Datei, und das Ergebnis behält die Rechte der Datei und übersteht einen Stromausfall.

**Type:** task

**Status:** ready-for-agent

Bezug: [Review](../../../docs/review/foundation-review.md), Abschnitt 3.3. Plan: [Fundament](../specs/fundament.md), Welle 0.

## Entwurf

- `replaceWith` (`src/main/adapters/node-files/text-files.ts:60-70`) wiederholt `rename` bis zu zehnmal im Abstand von 20 ms, ohne `refusal()` erneut zu fragen. Unter Windows greift die Wiederholung genau dann, wenn ein anderer Prozess die Datei hält. Vor jedem Versuch die Bedingung neu prüfen.
- Eine Sperre je Zielpfad im Adapter (eine Kette je Pfad): Zwei `writeText` auf dasselbe Ziel laufen nacheinander. `serially` in `workflow/write.ts:45` bleibt für Abläufe aus mehreren Schritten; `saveCanvas` ist damit auch geschützt.
- `expect: 'absent'`: mit `link(temp, target)` anlegen (scheitert mit `EEXIST`) und die Temp-Datei danach löschen, statt `lstat` und `rename`. Wo das Dateisystem keine harten Verweise kann, der Weg von `createExclusive`.
- Vor dem Umbenennen die Temp-Datei mit `fsync` sichern und den Modus der vorhandenen Datei übernehmen.
- Liegengebliebene `.<name>.minimap-*.tmp` desselben Ziels, die älter als eine Stunde sind, räumt der nächste Schreibvorgang weg.
- Die Fälle stehen als JSON-Tabelle neben den anderen Fixtures des Adapters (Ausgangszustand, Aufruf, Störung, erwartetes Ergebnis).

## Abnahmekriterien

- [ ] Test: Ändert sich die Datei, während `rename` mit `EBUSY` wiederholt wird, ist das Ergebnis `changed`, und die fremde Änderung bleibt stehen.
- [ ] Test: Entsteht die Datei zwischen Prüfung und Anlegen, ist das Ergebnis bei `absent` `exists`, und ihr Inhalt bleibt.
- [ ] Test: Zwei gleichzeitige `writeText` mit demselben `{ sha256 }` auf dasselbe Ziel ergeben einmal `saved` und einmal `changed`.
- [ ] Test (nicht unter Windows): Eine Datei mit Modus `0755` hat ihn nach dem Schreiben noch.
- [ ] Die Fälle laufen aus einer JSON-Tabelle.
- [ ] `npm run check` grün.

## Comments

- 2026-12-08, angelegt aus dem Review `docs/review/foundation-review.md`, Abschnitt 3.3.
