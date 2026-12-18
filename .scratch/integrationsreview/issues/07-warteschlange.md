---
stage: verify
---

# 07: Native Sessions in der Autopilot-Auswahl berücksichtigen

**What to build:** Native Übersicht und Änderungen für Auswahl und letzte Startprüfung berücksichtigen.

**Type:** task

**Blocked by:** 03

**Status:** resolved

[IR-07](../specs/befunde.md) · P1 · Board und Autopilot · Integrationslücke · 2–3 PT · Sicherheit hoch · Vor Merge ja

## Auswirkung

Ein bereits nativ bearbeitetes Ticket kann nochmals in einer anderen Arbeitskopie vergeben werden.

## Ziel

Native Übersicht und Änderungen für Auswahl und letzte Startprüfung berücksichtigen.

## Schritte zum Nachstellen

Bereites Ticket ohne Ticket-Worktree mit aktivem nativem Chat im Hauptordner verknüpfen. Die Oberfläche kennt ihn, der Wächter erhält nur die Terminal-Liste.

src/main/app/compose.ts:270–295, app/autopilot-parts.ts:49–61, sessions/sessions.ts:284–294 und src/shared/autopilot/queue.ts:180–222 gegenüber src/renderer/src/stores/sessions.ts:81. Q2 umfasst auch freie lebende Sessions.

## Abnahmekriterien

- [x] Verknüpfte aktive und freie native Sessions sperren den Start auch bei neuem Zielordner. Unbekannter Status löst keinen Start aus.
- [x] Ende, Verknüpfung während der Vorbereitung und Session-Wechsel wecken die Prüfung. Danach höchstens ein Start.

## Comments

Nur Vorschlag aus dem [Integrationsreview](../specs/verbesserungsplan.md). Abhängigkeit gemäß Tracker. [Prüfstand und Belege](../specs/pruefprotokoll.md).

14.12.2026 · Erster Lauf von `npm run check` abgebrochen (Exit 2). Der Registertest war während des Lint-Laufs nach `tests/unit/main/app/` verschoben worden. Ausgabe von ESLint 10.16.0 (Pfad gekürzt) `Error: ENOENT: no such file or directory, open '…\tests\unit\main\ipc\routes\handoff-terminal.test.ts'`. Gesamtlauf mit endgültiger Dateiliste neu gestartet.

14.12.2026 · Zweiter Lauf von `npm run check` (Exit 1) nach 12.641 bestandenen Tests bei `fallow health` gestoppt. Ausgabe `src/main/ipc/routes/new-session.ts:131 reserveManual` · `1 Funktionen über einer Schwelle, Deckel 0: Es kam etwas hinzu.` (CRAP 42,0 bei 0 % Abdeckung). Drei Routentests für Belegung, Umgebungswechsel und Widerruf ergänzt.

14.12.2026 · `npm run check` und `npm run quality:change -- --base b43da6fbf` bestanden. [Umsetzung, Regressionstests und verbleibende Grenzen](../specs/welle-b-pruefung.md). Zur gemeinsamen Prüfung vorgelegt.

14.12.2026 · Nach gemeinsamer Prüfung und ausdrücklicher Zustimmung auf `ec7f59c3c` geschlossen. Verknüpfte native und Terminal-Sessions werden bei der Auswahl und unmittelbar vor der Vergabe berücksichtigt. IR-10 bleibt eine eigene Prüfung. [Nachprüfung](../specs/welle-b-nachpruefung.md).
