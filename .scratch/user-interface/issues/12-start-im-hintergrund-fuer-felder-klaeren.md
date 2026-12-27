---
stage: verify
references:
  - .scratch/app-rahmen/specs/felder.md
  - .scratch/app-rahmen/issues/39-jede-session-und-datei-nur-einmal.md
---

# 12: Start im Hintergrund für Felder klären

**Früher:** `codebase-quality/79`

**What to build:** Klären und aufräumen, wie eine neue Session in einem Feld startet. PR 20 hat `startInBackground` in `stores/new-session.ts` für das Board bewusst entfernt; die Felder-Arbeit (app-rahmen/38, 39) hält es intern am Leben für `startInPane` und `startInActivePane`.

**Type:** task

**Status:** ready-for-agent

## Ausgangslage

- Beim Merge von PR 20 in die Felder-Arbeit blieb `startInBackground` als nicht exportierter Schnellstart ohne Anfrage und Ticket erhalten, samt lokalem Typ `BackgroundStart`. 39 hat ihm `request` und `ticket` zurückgegeben.
- Inzwischen gibt es den Composable `use-create-start` (architecture/105) für den Start nach dem Anlegen.
- Zwei Wege für „Session starten und danach zeigen“ sind eine versteckte Kopplung.

## Offen für die Triage

- Lässt sich der Start in ein Feld auf `use-create-start` oder einen gemeinsamen Weg mit dem Board stützen?
- Was passiert, wenn das Ziel-Feld sich ändert, bevor die Session ihre ID hat (heute: die Session läuft weiter, ohne Feld; siehe Comments in 39)?

## Kriterien (Entwurf)

- [x] Ein Weg für „Session im Hintergrund starten, danach in ein Ziel“; kein privater Doppelgänger in `new-session.ts`.
- [x] Verhalten der Felder unverändert (E2E app-rahmen/38, 39, 43 grün).
- [x] `npm run check` und `npm run quality:change` grün.

## Comments

- 2026-12-12, Welle 0, Basis `47ca5910c`. 1. Gemeinsamer Hintergrundstart für die vorhandenen Ziele. 2. Ändert sich das Ziel, bleibt eine bereits gestartete Session ohne Zuordnung zum alten Feld erhalten. Keine Änderung der Bedienung oder der Behandlung unvollständiger Worktrees.

- 2026-12-12, Gebaut in Welle 2, Prüfung am Ende. `329a97399`, `24c819046`. Die gemeinsame Funktion launch registriert die gestartete Session und verknüpft das Ticket unabhängig davon, ob das Zielfeld noch passt. 87 Tests in sechs Dateien bestanden.

- 2026-12-12, Integrierter Stand `46a3b850a` unter Windows x64. `npm run check` mit `MINIMAP_TEST_WORKERS=3` bestanden, 773 Dateien, 9.083 Tests bestanden und 36 übersprungen. Typprüfung, Lint, Build, Einstiegsbudget und gemessene Qualität grün. `npm run quality:change -- --base 47ca5910c` bestanden, keine neue Komplexität, Duplikate oder toter Code. Der erste Gesamtlauf meldete viermal `Failed to start threads worker` bei 8.965 bestandenen Tests. Die vier Dateien bestanden auf Basis und Zweig mit je 83/83. Die sechs Zeitüberschreitungen im Schnelllauf betrafen Setup, Epics und die Unix-Simulation. Die drei Dateien bestanden auf beiden Ständen mit je 66/66. Die vier verletzten Testgrenzen und die auffälligen Funktionen im ersten Audit wurden korrigiert.

- 2026-12-13, Vollständiger Fake-Lauf mit 215 bestandenen Fällen und einem Linux-spezifischen Test unter Windows übersprungen. Die Fälle zu app-rahmen/38, 39 und 43 bestanden. Der neue Startweg ist auch mit geschlossenem oder anderweitig belegtem Zielfeld geprüft.

- 2026-12-13, Auf `a72322a1c` unter Windows x64 bestand `npm run check` im Gesamtlauf mit drei Vitest-Workern. 9.083 Tests bestanden, 36 übersprungen, 773 Dateien. `quality:change -- --base 47ca5910c` bestand. 58 native PTY-Fälle, 14 Browserfälle sowie alle Electron-Stufen bestanden (Fake 215, ein Linux-Fall übersprungen, real 4, sprache 1, englisch 1). `npm run check:full` endete erst beim Paketstarttest mit Exit 1: „App (PID 48348) nach 15 s nicht beendet. Noch laufende Prozesse: Minimap.exe (38824)“. Der isolierte Wiederholungslauf von `node scripts/package/check-package.mjs` bestand ohne Restprozesse. Die Ursache des sporadisch verzögerten Endes ist offen.
