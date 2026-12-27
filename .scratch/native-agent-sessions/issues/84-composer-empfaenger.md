# 84: Im Composer per @ oder Menü adressieren

**What to build:** Über die vorhandene Referenzauswahl eine Session finden, direkt anschreiben und die Antwort im Ausgangschat lesen.

**Type:** task

**Blocked by:** 83

**Status:** needs-triage

[Session-Kommunikation und Delegation im Composer](../specs/session-kommunikation.md)

## Abnahmekriterien

- [ ] @ und die sichtbare Menüaktion öffnen dieselbe Sessionsuche. Dateien, Skills, E-Mail-Adressen und normales Senden behalten ihr Verhalten.
- [ ] Name, Ordnerpfad innerhalb des Projekts, Anbieter und Status unterscheiden Treffer. Auswahl, Entfernen, Escape und Fokus funktionieren per Tastatur und Maus.
- [ ] Adresszeile, Aktion und Vorschau zeigen das tatsächliche Ziel und den geteilten Inhalt. Wechsel des Ziels, Fehler oder Neuladen senden niemals versehentlich lokal.
- [ ] Beide Verläufe zeigen Herkunft und Zustand sowie Antworten mit Sprung zur Gegenseite. Tests prüfen schmale Ansicht, DE und EN, Entwurfserhalt und erneutes Senden.

## Comments

18. Dezember 2026 · Die Komponententests prüfen @ mit Tab neben Dateien und Skills, unveränderte E-Mail-Adressen, den Empfängerwechsel und die Wiederherstellung des Entwurfs. Die beiden Electron-Fälle verwenden Deutsch und Englisch.

`npm run quality:change -- --base HEAD` bestanden. `npm run check` blieb rot. Im letzten Gesamtlauf meldete Vitest `15 failed | 15632 passed | 44 skipped` und die Typprüfung `use-native-mail.ts(146,9): error TS2322`. Die Typzuordnung ist korrigiert, der separate Lauf von `npm run typecheck` bestand. Im seriellen Nachtest blieben nur Lint-Regeltests in elf Dateien mit `TestTimeoutError: Test timed out in 30000ms` bzw. `120000ms` offen. Daher bleiben Abnahmekriterien und Spalte bis zum grünen Gesamtlauf unverändert.

[Composer-Clickdummy mit Rundgang](../prototype/chef/README.md) · 18. Dezember 2026
- 2026-12-19: Umnummeriert von 48 auf 84; die Nummer war im Bereich doppelt vergeben (M15).
