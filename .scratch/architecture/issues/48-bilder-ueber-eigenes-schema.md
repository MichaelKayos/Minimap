---
stage: verify
---

# 48: Bilder über ein eigenes Schema statt als Bytes über IPC

**Früher:** `technik/87`

**What to build:** Bilder gehen heute als `Uint8Array` über IPC: Vorschau (bis 20 MB), Canvas (bis zu 50 Vorschauen in einem Ereignis), Ticket-Bilder (bis 10 MB) und das Anlegen eines Tickets (bis 5 × 10 MB). Sie werden über ein eigenes Schema ausgeliefert, das nur innerhalb der Umgebung auflöst.

**Type:** task

**Blocked by:** 37, dateien/15

**Status:** ready-for-agent

Bezug: [Review](../../../docs/review/tauri-readiness.md), Abschnitt E1. Plan: [Tauri-Bereitschaft](../specs/tauri-readiness.md).

## Entwurf

- `protocol.handle` für ein Schema, das über `resolveEntry` (Ticket 37) auflöst, mit `O_NOFOLLOW`, erkanntem Inhaltstyp und einem Sandbox-Header für SVG.
- Gemeinsam mit dem Schema `minimap-preview:` aus `dateien/15` an einer Stelle registrieren; CSP in `src/renderer/index.html:7` anpassen.
- In drei Schritten: Schema und Vorschaubild; Canvas-Dateien (`contract/canvas.ts:11-17,45`, `explorer/canvas-watch.ts:207`); Ticket-Bilder (`workflow/images.ts`, `workflow.ticketImage`).
- Das Hochladen beim Anlegen eines Tickets bleibt eine Anfrage mit Bytes.

## Dateien

- siehe Review, Abschnitt E

## Abnahmekriterien

- [x] Kein Ereignis des Vertrags trägt mehr Bildbytes.
- [x] Test: Das Schema liefert nichts außerhalb der Umgebung, auch nicht über Links.
- [x] SVG wird mit Sandbox-Header ausgeliefert, mit Test.
- [x] `npm run check` grün.

## Comments

- 2026-12-12, Welle 0, Basis `47ca5910c`. 1. Bilder beim Lesen über fenstergebundene Ressourcen mit geprüften Pfaden, Typen und Größen bereitstellen. 2. Keine weiteren Rechte beim Wechsel von Umgebung oder Worktree. Uploads bleiben Byte-Anfragen. 3. Abhängigkeiten 37 und dateien/15 sind auf der Basis implementiert und werden mitgeprüft.

- 2026-12-12, Gebaut in Welle 2, Prüfung am Ende. `de096a68a`, `459c481c6`, `35ac03887`, `11a823e2f`. Vorschau, Canvas und Ticketbilder erhalten widerrufbare Ressourcenadressen. Die Zuordnung gilt im ausstellenden Fenster-Bereich und wird beim Abruf erneut geprüft. Der Handler kennt nur die geheime URL, keine unabhängig bestätigte Absender-ID. Uploads bleiben Byte-Anfragen. Tests für die Zuordnung, Typen, SVG, Inhaltsgrenzen und Widerruf sowie ein Verzeichnislink unter Windows bestanden.

- 2026-12-12, `c84cb8f0d` behebt die vom Audit erkannten vier Test-Grenzverletzungen. Nach `a4865eb1d` verlieren entfernte Worktrees ihre Adressen unmittelbar. Beim Abruf wird zusätzlich die Ordneridentität geprüft. `4944ebfb5` erhält die SVG-Vorschau bei einem internen DTD-Teil. Die Vorprüfung lädt keine externen Inhalte und ersetzt keine Entitäten. Die Sandbox bleibt aktiv.

- 2026-12-12, Integrierter Stand `46a3b850a` unter Windows x64. `npm run check` mit `MINIMAP_TEST_WORKERS=3` bestanden, 773 Dateien, 9.083 Tests bestanden und 36 übersprungen. Typprüfung, Lint, Build, Einstiegsbudget und gemessene Qualität grün. `npm run quality:change -- --base 47ca5910c` bestanden, keine neue Komplexität, Duplikate oder toter Code. Der erste Gesamtlauf meldete viermal `Failed to start threads worker` bei 8.965 bestandenen Tests. Die vier Dateien bestanden auf Basis und Zweig mit je 83/83. Die sechs Zeitüberschreitungen im Schnelllauf betrafen Setup, Epics und die Unix-Simulation. Die drei Dateien bestanden auf beiden Ständen mit je 66/66. Die vier verletzten Testgrenzen und die auffälligen Funktionen im ersten Audit wurden korrigiert.

- 2026-12-13, Auf `a72322a1c` unter Windows x64 bestand `npm run check` im Gesamtlauf mit drei Vitest-Workern. 9.083 Tests bestanden, 36 übersprungen, 773 Dateien. `quality:change -- --base 47ca5910c` bestand. 58 native PTY-Fälle, 14 Browserfälle sowie alle Electron-Stufen bestanden (Fake 215, ein Linux-Fall übersprungen, real 4, sprache 1, englisch 1). `npm run check:full` endete erst beim Paketstarttest mit Exit 1: „App (PID 48348) nach 15 s nicht beendet. Noch laufende Prozesse: Minimap.exe (38824)“. Der isolierte Wiederholungslauf von `node scripts/package/check-package.mjs` bestand ohne Restprozesse. Die Ursache des sporadisch verzögerten Endes ist offen.
