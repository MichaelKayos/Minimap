# 46: M15 · Anbieter und Identitäten nachweisen

**What to build:** Festhalten, welche Fähigkeiten jede registrierte Laufzeit tatsächlich nachweist.

**Type:** research

**Status:** resolved

## Abnahmekriterien

- [x] Codex, Claude Code und registrierte Gemini-Zugänge je Instanz und Betriebsart getrennt auf Konto, Session, Agent und Wiederanbindung prüfen.
- [x] Messung, Grenze, Quellenanteile, Ereignisse, Werkzeuge, Verdichtungsauftrag und Abschluss einzeln mit Beleg oder als unbekannt ausweisen.
- [x] Kontowechsel und unklare Terminalidentität reproduzieren. Je Lücke den gesperrten Weg und die verbleibende Textübergabe dokumentieren.

## Comments

Welle 0 · [Plan und Prüfumfang](../specs/m15-plan.md) · [Produktregel](../spec.md#m15--dauerhaft-bearbeitbare-arbeitsstände) · [D18, D19, D28, D40, D41](../specs/m15-entscheidungen.md)

Ergebnis als Entscheidungsnachweis mit reproduzierbaren Fällen, Grenzen und Empfehlung ablegen. Keine Produktänderung aus diesem Ticket.

17.12.2026 · Forschungsnachweis abgeschlossen. Keine echte Anmeldung oder Modellanfrage. Die lokale Claude-Laufzeit und eine Symlinkprüfung waren ausgenommen. [Prüfprotokoll](../research/m15/README.md). Keine Produktabnahme.

Der erste Lauf von `npm run check` meldete `ELSPROBLEMS`, `extraneous: @xterm/addon-webgl@0.19.0` und `missing: oxlint-tsgolint@7.0.2009`. Nach `npm install --no-save` waren die Abhängigkeiten konsistent. Die Wiederholung scheiterte in der Testsuite.

    FAIL |lint| tests/lint/reichweite-der-shells.test.ts
    TestTimeoutError: Test timed out in 5000ms.
    Test Files  1 failed | 1497 passed | 2 skipped (1500)
    Tests  1 failed | 14933 passed | 43 skipped (14977)

Der isolierte Wiederholungslauf nach Ende der Suite bestand mit Standardfrist in 1.722 ms Testzeit. Der Gesamtcheck bleibt rot. `npm run quality:change -- --base origin/main` bestand separat.

## Answer

Native Kontoprüfung und Gesamtmessungen sind auf Vertragsebene belegt. Für externe Terminals fehlt der bestätigte Identitätsnachweis. Keine Dauerfreigabe daraus ableiten. Einzelanteile und native Verdichtungsaufträge sind weiterhin unbelegt. [Untersuchung und Grenzen](../research/m15/46-anbieter.md)
