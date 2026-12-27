# 87: Native Agents Nachrichten senden und Sessions starten lassen

**What to build:** Die freigegebenen Aktionen über strukturierte Anbieterwerkzeuge an den aktuellen Lauf binden.

**Type:** task

**Blocked by:** 83, 85, 86

**Status:** needs-triage

[Session-Kommunikation und Delegation im Composer](../specs/session-kommunikation.md)

## Abnahmekriterien

- [ ] Ein Agent findet nur erlaubte Ziele, kann sie direkt anschreiben, neue Sessions starten und den Status eigener Aufträge abrufen. Eine gestartete Session erhält nach eigener Freigabe dieselben Möglichkeiten.
- [ ] Agent und Mensch verwenden dieselbe Zustellung und denselben Teamstart. Gefälschte Absender, Text im Transkript, veraltete Aufrufe und unzulässige Ziele lösen keine Aktion aus.
- [ ] Ein unterstützter Anbieter ist anhand eines vollständigen Werkzeugaufrufs mit Rückgabe geprüft. Andere Anbieter zeigen die Einschränkung explizit. Keine globalen Konfigurationsänderungen.
- [ ] Ein Test weist nach, dass mehrere erlaubte Aktionen ohne Einzelfreigabe gelingen und die nächste Aktion über dem Limit ausbleibt.

## Comments

18. Dezember 2026 · Ein isolierter Codex-App-Server 0.175.0 hat minimap_sessions mit einem lokalen Modell-Ersatz aufgerufen und die Rückgabe erhalten. Senden, Council und Ablehnungen sind über den Protokolltest und die Hauptprozess-Tests geprüft. Andere Anbieter bleiben manuell bedienbar.

`npm run quality:change -- --base HEAD` bestanden. `npm run check` blieb rot. Im letzten Gesamtlauf meldete Vitest `15 failed | 15632 passed | 44 skipped` und die Typprüfung `use-native-mail.ts(146,9): error TS2322`. Die Typzuordnung ist korrigiert, der separate Lauf von `npm run typecheck` bestand. Im seriellen Nachtest blieben nur Lint-Regeltests in elf Dateien mit `TestTimeoutError: Test timed out in 30000ms` bzw. `120000ms` offen. Daher bleiben Abnahmekriterien und Spalte bis zum grünen Gesamtlauf unverändert.

[Composer-Clickdummy mit Rundgang](../prototype/chef/README.md) · 18. Dezember 2026
- 2026-12-19: Umnummeriert von 51 auf 87; die Nummer war im Bereich doppelt vergeben (M15).
