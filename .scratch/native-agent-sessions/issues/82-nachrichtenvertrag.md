# 82: Nachrichten zwischen Sessions eindeutig zuordnen

**What to build:** Einen gemeinsamen Vertrag für Nachrichten, Empfänger und Rückwege im nativen Chat einführen.

**Type:** task

**Status:** needs-triage

[Session-Kommunikation und Delegation im Composer](../specs/session-kommunikation.md)

## Abnahmekriterien

- [ ] Valibot prüft Nachricht, Empfänger, Auftrag, Antwortbezug und Status mit festen Grenzen. Quelle, Akteur und Ordner stammen aus dem steuernden Fenster oder dem gebundenen Lauf.
- [ ] Ein lokales Journal speichert den Zustand je Ziel vor der Zustellung. Gleiche ID und gleicher Inhalt ergeben denselben Beleg, abweichender Inhalt wird abgewiesen.
- [ ] Tests decken identische Titel, Umbenennen, unbekannte IDs, fremde Ordner, Selbstversand, ungültige Daten und Neustart ab. Bisherige Verläufe bleiben lesbar.

## Comments

18. Dezember 2026 · Valibot und das lokale Journal sind in den Routentests mit gleichen Titeln, abweichendem Inhalt, Fremdordner, Neustart und ungültigen Eingaben geprüft.

`npm run quality:change -- --base HEAD` bestanden. `npm run check` blieb rot. Im letzten Gesamtlauf meldete Vitest `15 failed | 15632 passed | 44 skipped` und die Typprüfung `use-native-mail.ts(146,9): error TS2322`. Die Typzuordnung ist korrigiert, der separate Lauf von `npm run typecheck` bestand. Im seriellen Nachtest blieben nur Lint-Regeltests in elf Dateien mit `TestTimeoutError: Test timed out in 30000ms` bzw. `120000ms` offen. Daher bleiben Abnahmekriterien und Spalte bis zum grünen Gesamtlauf unverändert.
- 2026-12-19: Umnummeriert von 46 auf 82; die Nummer war im Bereich doppelt vergeben (M15).
