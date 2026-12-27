# 89: Ein Council mit bestehenden und neuen Sessions einberufen

**What to build:** Eine gemeinsame Frage an mehrere Sessions richten und ihre unabhängigen Einschätzungen vergleichen.

**Type:** task

**Blocked by:** 88

**Status:** needs-triage

[Session-Kommunikation und Delegation im Composer](../specs/session-kommunikation.md)

## Abnahmekriterien

- [ ] Menschen und freigegebene Agents können vorhandene und neu zu startende Sessions mischen. Die Vorschau zeigt Frage, Rollen, Empfänger und Aufwand. Zu große Gruppen werden vor dem ersten Start abgelehnt.
- [ ] Jede Stimme hat einen eigenen Status und Rückweg. Keine Session sieht automatisch die anderen Beiträge. Fehler lassen sich pro Ziel behandeln.
- [ ] Nach Abschluss oder explizitem vorzeitigem Zusammenführen entsteht höchstens ein automatischer Auswertungsturn. Die Synthese nennt Quellen, Dissens und fehlende Beiträge.
- [ ] Tests prüfen Teilausfall, verspätete Stimme, Abbruch und Wiederholung ohne erneute Zustellung an erfolgreiche Ziele.

- [ ] Bei vorzeitigem Zusammenführen bleibt der Zwischenstand gespeichert. Späte Stimmen bieten „Empfehlung aktualisieren“ an. Erst der ausdrückliche Klick löst die neue Auswertung aus. Bisherige Stände bleiben einsehbar.

## Comments

18. Dezember 2026 · Electron prüft ein Council aus laufender Migration und neuer QA sowie die manuelle Aktualisierung nach der zweiten Stimme. Der Routentest wiederholt nur das fehlgeschlagene Ziel.

`npm run quality:change -- --base HEAD` bestanden. `npm run check` blieb rot. Im letzten Gesamtlauf meldete Vitest `15 failed | 15632 passed | 44 skipped` und die Typprüfung `use-native-mail.ts(146,9): error TS2322`. Die Typzuordnung ist korrigiert, der separate Lauf von `npm run typecheck` bestand. Im seriellen Nachtest blieben nur Lint-Regeltests in elf Dateien mit `TestTimeoutError: Test timed out in 30000ms` bzw. `120000ms` offen. Daher bleiben Abnahmekriterien und Spalte bis zum grünen Gesamtlauf unverändert.

[Composer-Clickdummy mit Rundgang](../prototype/chef/README.md) · 18. Dezember 2026
- 2026-12-19: Umnummeriert von 53 auf 89; die Nummer war im Bereich doppelt vergeben (M15).
