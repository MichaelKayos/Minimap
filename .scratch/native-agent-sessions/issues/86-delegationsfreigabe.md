# 86: Autonome Arbeit je Session begrenzen

**What to build:** Eine widerrufbare Freigabe mit Zielauswahl und gemeinsamem Budget im Hauptprozess verwalten.

**Type:** task

**Blocked by:** 82

**Status:** needs-triage

[Session-Kommunikation und Delegation im Composer](../specs/session-kommunikation.md)

## Abnahmekriterien

- [ ] Die Freigabe ist an Session, Konto, Ordner und erlaubte Aktionen gebunden. Ohne aktive Freigabe kann kein Agent selbst senden oder starten.
- [ ] Der Composer zeigt verbleibende Aktionen, Starts, Parallelität und Ablauf. Ändern und Widerrufen erfordern eine menschliche Aktion. Menschen können weiterhin selbst senden.
- [ ] Atomare Reservierungen verhindern Überziehung bei parallelen Anfragen. Tests mit falscher Uhr prüfen Ablauf, Widerruf in der Warteschlange, Neustart und fehlende Vererbung.
- [ ] Die Freigabe erweitert weder Datei- noch Shellrechte. Ein verweigerter Auftrag zeigt den konkreten Grund und eine mögliche nächste Aktion.

## Comments

18. Dezember 2026 · Die Routentests prüfen Freigabe, Ablauf mit simulierter Uhr, parallele Reservierung, fehlende Vererbung und Rückgabe vor dem Start. Die englische Electron-Probe erreicht das Limit und widerruft die wartende Zustellung.

`npm run quality:change -- --base HEAD` bestanden. `npm run check` blieb rot. Im letzten Gesamtlauf meldete Vitest `15 failed | 15632 passed | 44 skipped` und die Typprüfung `use-native-mail.ts(146,9): error TS2322`. Die Typzuordnung ist korrigiert, der separate Lauf von `npm run typecheck` bestand. Im seriellen Nachtest blieben nur Lint-Regeltests in elf Dateien mit `TestTimeoutError: Test timed out in 30000ms` bzw. `120000ms` offen. Daher bleiben Abnahmekriterien und Spalte bis zum grünen Gesamtlauf unverändert.

[Composer-Clickdummy mit Rundgang](../prototype/chef/README.md) · 18. Dezember 2026
- 2026-12-19: Umnummeriert von 50 auf 86; die Nummer war im Bereich doppelt vergeben (M15).
