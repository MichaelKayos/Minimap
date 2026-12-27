# 83: Freie und beschäftigte Sessions direkt erreichen

**What to build:** Direktnachrichten im Hauptprozess geordnet als eigenen Turn zustellen und die Antwort dem Absender zuordnen.

**Type:** task

**Blocked by:** 82

**Status:** needs-triage

[Session-Kommunikation und Delegation im Composer](../specs/session-kommunikation.md)

## Abnahmekriterien

- [ ] Eine freie Session erhält genau den ausgewählten Text mit Herkunft. Konto, Ordnerregel, Kontrolle und Schreibreservierung werden direkt vor dem Start geprüft.
- [ ] Bei laufendem Turn oder offener Freigabe wartet die Nachricht. Lokale Folgeaufträge haben Vorrang. Weder Entwurf noch Freigabe noch laufender Turn werden verändert.
- [ ] Abbruch vor dem Start, konkurrierende Fenster, unklarer Start und Wiederanlauf sind mit Anbieter-Fakes geprüft. Kein zweiter Prozess schreibt ins Gespräch.
- [ ] Nur der zugeordnete Turn liefert die Antwort. Ein späterer Turn und fremde Verläufe bleiben außen vor.

## Comments

18. Dezember 2026 · Die Routentests prüfen wartende Nachrichten bei Rückfragen, Fensterkontrolle, Abbruch, Neustart und unklare Annahme. Der Electron-Test bestätigt den Erhalt des fremden Entwurfs.

`npm run quality:change -- --base HEAD` bestanden. `npm run check` blieb rot. Im letzten Gesamtlauf meldete Vitest `15 failed | 15632 passed | 44 skipped` und die Typprüfung `use-native-mail.ts(146,9): error TS2322`. Die Typzuordnung ist korrigiert, der separate Lauf von `npm run typecheck` bestand. Im seriellen Nachtest blieben nur Lint-Regeltests in elf Dateien mit `TestTimeoutError: Test timed out in 30000ms` bzw. `120000ms` offen. Daher bleiben Abnahmekriterien und Spalte bis zum grünen Gesamtlauf unverändert.
- 2026-12-19: Umnummeriert von 47 auf 83; die Nummer war im Bereich doppelt vergeben (M15).
