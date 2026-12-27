# 47: M15 · Speicherentscheidung absichern

**What to build:** SQLite für den privaten Bestand auf Eignung prüfen und eine begründete Speicherentscheidung vorlegen.

**Type:** research

**Status:** resolved

## Abnahmekriterien

- [x] Für macOS Apple Silicon, Windows x64 und Linux x64 Paketierung, Start und Migration mit isolierten Daten belegen oder eine Lücke melden.
- [x] Zwei Fenster schreiben gleichzeitig. Abbruch während der Transaktion hinterlässt eine vollständige Fassung. Neuere unbekannte Formate bleiben unverändert.
- [x] Platzbedarf und Wiederherstellung großer Historien messen. Umgang mit gelöschten Ständen und widerrufenen Rechten bei Rücksicherung festlegen.
- [x] Entscheid mit Alternativen dokumentieren. Ohne belastbare Transaktionen bleibt Ticket 49 blockiert.

## Comments

Welle 0 · [Plan und Prüfumfang](../specs/m15-plan.md) · [Produktregel](../spec.md#m15--dauerhaft-bearbeitbare-arbeitsstände) · [D05, D23, D24, D38, D39](../specs/m15-entscheidungen.md)

Ergebnis als Entscheidungsnachweis mit reproduzierbaren Fällen, Grenzen und Empfehlung ablegen. Keine Produktänderung aus diesem Ticket.

17.12.2026 · Forschungsnachweis abgeschlossen. Keine Freigabe für Installer, macOS oder Linux. Das Schema war synthetisch. Die offenen Plattformnachweise sind im Bericht aufgelistet. [Prüfprotokoll](../research/m15/README.md). Keine Produktabnahme.

Der erste Lauf von `npm run check` meldete `ELSPROBLEMS`, `extraneous: @xterm/addon-webgl@0.19.0` und `missing: oxlint-tsgolint@7.0.2009`. Nach `npm install --no-save` waren die Abhängigkeiten konsistent. Die Wiederholung scheiterte in der Testsuite.

    FAIL |lint| tests/lint/reichweite-der-shells.test.ts
    TestTimeoutError: Test timed out in 5000ms.
    Test Files  1 failed | 1497 passed | 2 skipped (1500)
    Tests  1 failed | 14933 passed | 43 skipped (14977)

Der isolierte Wiederholungslauf nach Ende der Suite bestand mit Standardfrist in 1.722 ms Testzeit. Der Gesamtcheck bleibt rot. `npm run quality:change -- --base origin/main` bestand separat.

## Answer

SQLite für das lokale Fundament empfohlen. Zwei Windows-ASAR-Läufe mit zwei Fenstern, Migration und Abbruch bestanden. Eine alte Sicherung enthielt gelöschte Inhalte und widerrufene Rechte. Deshalb nur isoliert wiederherstellen und gegen aktuelle Sperren abgleichen. [Untersuchung und Grenzen](../research/m15/47-speicher.md)
