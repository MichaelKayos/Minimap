# 85: Eine verknüpfte Session im Composer starten

**What to build:** Den vorhandenen Teamstart aus dem Composer mit vorausgefülltem Auftrag öffnen.

**Type:** task

**Blocked by:** 84

**Status:** needs-triage

[Session-Kommunikation und Delegation im Composer](../specs/session-kommunikation.md)

## Abnahmekriterien

- [ ] Neue Session übernimmt den gewählten Auftrag. Rolle, Anbieter, Modell, Arbeitsordner, Zugriff und mitgesendeter Kontext sind vor dem Start prüfbar.
- [ ] Teamstart und Composer nutzen dieselbe Verknüpfung und Start-ID. Doppelklick, Abbruch, abweichendes Konto und belegte Schreibreservierung erzeugen keinen zweiten Start.
- [ ] Die gestartete Session ist selbst adressierbar. Beide Seiten zeigen den Rückweg. Fortschritt, Rückfrage und Ergebnis erscheinen beim Auftrag, auch ohne geöffnetes Teamfenster.

## Comments

18. Dezember 2026 · Team und Composer starten eine verknüpfte Session mit eigenem Turn. Die Electron-Probe prüft den Rückweg zur Ausgangssession. Der Composer bietet für delegierte Arbeit nur Lesezugriff.

`npm run quality:change -- --base HEAD` bestanden. `npm run check` blieb rot. Im letzten Gesamtlauf meldete Vitest `15 failed | 15632 passed | 44 skipped` und die Typprüfung `use-native-mail.ts(146,9): error TS2322`. Die Typzuordnung ist korrigiert, der separate Lauf von `npm run typecheck` bestand. Im seriellen Nachtest blieben nur Lint-Regeltests in elf Dateien mit `TestTimeoutError: Test timed out in 30000ms` bzw. `120000ms` offen. Daher bleiben Abnahmekriterien und Spalte bis zum grünen Gesamtlauf unverändert.

[Composer-Clickdummy mit Rundgang](../prototype/chef/README.md) · 18. Dezember 2026
- 2026-12-19: Umnummeriert von 49 auf 85; die Nummer war im Bereich doppelt vergeben (M15).
