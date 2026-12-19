# 48: M15 · Projektzuordnung und Arbeitskopien prüfen

**What to build:** Eine prüfbare Regel für Projektidentität und Herkunft von Dateien festlegen.

**Type:** research

**Status:** resolved

## Abnahmekriterien

- [x] Zwei Worktrees desselben Repositorys, separater Klon mit identischer Remote, Fork und Ordner ohne Repository anhand reproduzierbarer Fälle unterscheiden.
- [x] Umzug, erneute Belegung eines alten Pfads und gelöschten Worktree prüfen. Bei Zweifel manuelle Wiederverknüpfung verlangen.
- [x] Für gleiche relative Pfade mit verschiedenen Inhalten festhalten, wie Arbeitskopie und Dateiversion vor Öffnen, Übergabe und Export geprüft werden.

## Comments

Welle 0 · [Plan und Prüfumfang](../specs/m15-plan.md) · [Produktregel](../spec.md#m15--dauerhaft-bearbeitbare-arbeitsstände) · [D01, D02, D30, D31](../specs/m15-entscheidungen.md)

Ergebnis als Entscheidungsnachweis mit reproduzierbaren Fällen, Grenzen und Empfehlung ablegen. Keine Produktänderung aus diesem Ticket.

17.12.2026 · Forschungsnachweis abgeschlossen. Windows-Dateisystem und lokale Git-Fälle. Fehlender Worktree anhand vorhandener Tests, Fork als lokales Modell. Kein produktiver Worktree wurde entfernt. [Prüfprotokoll](../research/m15/README.md). Keine Produktabnahme.

Der erste Lauf von `npm run check` meldete `ELSPROBLEMS`, `extraneous: @xterm/addon-webgl@0.19.0` und `missing: oxlint-tsgolint@7.0.2009`. Nach `npm install --no-save` waren die Abhängigkeiten konsistent. Die Wiederholung scheiterte in der Testsuite.

    FAIL |lint| tests/lint/reichweite-der-shells.test.ts
    TestTimeoutError: Test timed out in 5000ms.
    Test Files  1 failed | 1497 passed | 2 skipped (1500)
    Tests  1 failed | 14933 passed | 43 skipped (14977)

Der isolierte Wiederholungslauf nach Ende der Suite bestand mit Standardfrist in 1.722 ms Testzeit. Der Gesamtcheck bleibt rot. `npm run quality:change -- --base origin/main` bestand separat.

## Answer

Projekt-ID und konkrete Arbeitskopie getrennt führen. Gemeinsames Git-Verzeichnis als Hinweis verwenden. Klone getrennt halten. Bei unklarer Bindung zur Wiederverknüpfung auffordern. D46 ändert die Ansicht und erhält diese Trennung. [Untersuchung und Grenzen](../research/m15/48-projekt.md)
