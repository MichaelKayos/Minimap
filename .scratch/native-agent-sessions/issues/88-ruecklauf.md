# 88: Antworten beim koordinierenden Agenten zusammenführen

**What to build:** Ergebnisse an die auftraggebende Session zurückgeben und ihr die Weiterarbeit ermöglichen.

**Type:** task

**Blocked by:** 87

**Status:** needs-triage

[Session-Kommunikation und Delegation im Composer](../specs/session-kommunikation.md)

## Abnahmekriterien

- [ ] Ein Ergebnis erscheint genau einmal mit Quelle, Auftrag und Verweis. Teilantwort, Fehler, Rückfrage und abgeschlossenes Ergebnis bleiben unterscheidbar.
- [ ] Eine aktive Freigabe erlaubt die begrenzte automatische Fortsetzung nach einem Abschluss. Ein beschäftigter Koordinator wartet bis zum freien Turn. Ohne Freigabe bleibt das Ergebnis zum manuellen Übernehmen sichtbar.
- [ ] Tests prüfen verspätete und doppelte Antworten, zwei gegenläufige Aufträge, Widerruf, ausgeschöpftes Budget und Wiederanlauf. Keine Antwort löst allein eine Endlosschleife aus.

## Comments

18. Dezember 2026 · Die Routentests prüfen die automatische Rückgabe nach dem Quellturn, Zyklenschutz und Zuordnung per Befehls-ID. Nur die Auswertung der bereits freigegebenen Agentenaufträge startet automatisch.

`npm run quality:change -- --base HEAD` bestanden. `npm run check` blieb rot. Im letzten Gesamtlauf meldete Vitest `15 failed | 15632 passed | 44 skipped` und die Typprüfung `use-native-mail.ts(146,9): error TS2322`. Die Typzuordnung ist korrigiert, der separate Lauf von `npm run typecheck` bestand. Im seriellen Nachtest blieben nur Lint-Regeltests in elf Dateien mit `TestTimeoutError: Test timed out in 30000ms` bzw. `120000ms` offen. Daher bleiben Abnahmekriterien und Spalte bis zum grünen Gesamtlauf unverändert.

[Composer-Clickdummy mit Rundgang](../prototype/chef/README.md) · 18. Dezember 2026
- 2026-12-19: Umnummeriert von 52 auf 88; die Nummer war im Bereich doppelt vergeben (M15).
