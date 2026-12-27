# 90: Den Chief-of-Staff-Ablauf durchgängig prüfen

**What to build:** Den vollständigen Ablauf mit isolierten Beispielsessions absichern und die Bedienung dokumentieren.

**Type:** task

**Blocked by:** 89

**Status:** needs-triage

[Session-Kommunikation und Delegation im Composer](../specs/session-kommunikation.md)

## Abnahmekriterien

- [ ] Eine E2E-Journey beginnt im aktiven Composer, erreicht eine laufende Session, startet eine weitere und führt beide Antworten im Council zusammen. Die Koordination bleibt im Ausgangschat.
- [ ] Ein zweiter Durchlauf prüft das Limit und den Widerruf während einer wartenden Zustellung. Bestehende Arbeit und Entwürfe bleiben intakt.
- [ ] Tastatur, Fokus, schmale und breite Fenster, DE und EN sowie Statuswörter sind in der App geprüft. Die Anleitung erklärt Freigabe, Datenfluss, Abbruch und Anbietergrenzen.

## Comments

18. Dezember 2026 · Beide Electron-Journeys in sessionen-befragen.e2e.mjs bestanden mit Testanbietern in einem isolierten Profil. Getestet wurden ein deutsches 1200-Pixel-Fenster und ein englisches 800-Pixel-Fenster. Die Anleitung steht in docs/session-kommunikation.md.

`npm run quality:change -- --base HEAD` bestanden. `npm run check` blieb rot. Im letzten Gesamtlauf meldete Vitest `15 failed | 15632 passed | 44 skipped` und die Typprüfung `use-native-mail.ts(146,9): error TS2322`. Die Typzuordnung ist korrigiert, der separate Lauf von `npm run typecheck` bestand. Im seriellen Nachtest blieben nur Lint-Regeltests in elf Dateien mit `TestTimeoutError: Test timed out in 30000ms` bzw. `120000ms` offen. Daher bleiben Abnahmekriterien und Spalte bis zum grünen Gesamtlauf unverändert.
- 2026-12-19: Umnummeriert von 54 auf 90; die Nummer war im Bereich doppelt vergeben (M15).
