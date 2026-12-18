---
stage: verify
---

# 16: Befunde der Review

**What to build:** Alle P1 und P2 der Review über den ganzen Branch vom 2026-12-11 (Spec, Integration, Standards) und die Entscheidungen Q75–Q80.

**Type:** task

**Blocked by:** 14

**Status:** ready-for-agent

Plan: [spec.md](../spec.md), Q61, Q75–Q81.

## Abnahmekriterien

- [x] Worktree-Pfade werden plattformfest verglichen; eine gestartete, nicht gefundene Session belegt ihren Platz auch unter Windows (Integration P1).
- [x] Ein Start, der das Ticket nicht aus der Auslöserspalte bewegt, zählt als *Start gescheitert*; der Dialog übernimmt keine Vorlage mit leerem Ziel oder Ziel links der Auslöserspalte (Q76).
- [x] „Erneut starten“ lehnt bei unbekanntem Status ab (Q75) und bei fehlendem Worktree-Ordner mit „Worktree fehlt“ (Q77).
- [x] Gründe gescheiterter Starts als Wort aus dem Katalog; unter „Ausgabe“ nur echte Ausgabe (Q78, Standards P1).
- [x] Knopf zeigt vor dem ersten Lesen „Autopilot an“ bzw. „Autopilot aus“ (Q79); „Letzte Läufe“ mit Start und Ende (Q80).
- [x] Gescheitert und blockiert außerhalb der Auswahl erscheint unter „Blockiert“ (Q61).
- [x] Die übrigen P2 der drei Reviews sind behoben oder mit Grund hier vermerkt.
- [x] Unit-Tests für jedes geänderte Verhalten.

## Comments

**2026-12-12, gebaut** von drei Writern (16a Wächter/Start, 16b Oberfläche parallel, dann 16c Abgleich, Doku, Q82, Q84) und einer Behebung für E2E 32 (`3c4da5d0`: „gerade gestartet“ endet, wenn die Session wieder weg ist oder Git den Worktree als aufgeräumt bestätigt).
Prüfung: `npm run check` grün (679 Dateien, 8224 Tests, Coverage, Build, Budget, quality 27/27); `quality:change -- --base 3a6a769d` ohne neue Befunde; Fake-E2E 176 von 184, davon E2E 30–32 grün. Rot: sieben Fälle mit Zwischenablage (01, 02, 10, 11, dreimal 12), weil die Zwischenablage der Maschine gerade für jeden Prozess gesperrt ist (`Clipboard.SetText` scheitert auch außerhalb der App); E2E 05 (Raster, Hauptprozess-Verzögerung 630 ms statt < 500 ms bei 100 % CPU) einzeln grün.
Nicht behoben, weil falsch: Standards P2-7 `'reason' in` in `start-ticket.ts` (Ergebnis kann ein Text sein).
