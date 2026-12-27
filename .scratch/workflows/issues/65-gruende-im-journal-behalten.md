---
stage: verify
---

# 65: Grund und Nachweis einer Entscheidung behalten

**What to build:** Der Freitext, den ein Mensch beim Bestätigen eingibt, bleibt im Laufjournal und im exportierten Bericht. Auf Wunsch schreibt ein Gate seine Entscheidung in ein Dokument des Projekts, ohne eine weitere Agenten-Session.

**Type:** task

**Status:** ready-for-human

Herkunft: [Wertstrom](../../../docs/wertstrom/luecken.md) · Lücke 4 · Einstieg `readDecision` in `src/shared/workflows/decision.ts` · verwandt: [40](40-menschliche-aufgaben-mit-arten-und-ausgaengen.md)

Als Prüfer möchte ich später nachlesen, warum ein Gate bestanden oder übersprungen wurde, auch auf einem anderen Rechner.

## Abnahmekriterien

- [x] Journal und Bericht zeigen je Entscheidung Wahl, Werte, Freitext und Zeitpunkt.
  - Prüfung: standard · Test von Journal und Bericht · manual
  - Beleg: test · tests/unit/main/workflows/runs/journal.test.ts, tests/unit/renderer/src/components/workflows/monitor/RunMonitor.test.ts · 0091c39c2
- [x] Geheimnisse im Freitext werden wie andere Werte abgewiesen.
  - Prüfung: critical · Test mit hinterlegtem Geheimnis · manual
  - Beleg: test · tests/unit/main/workflows/runs/journal.test.ts (Geheimnis im Grund) · 0091c39c2
- [x] Ein Gate mit Zieldokument fügt genau eine Tabellenzeile an und überschreibt eine zwischenzeitliche Änderung nicht.
  - Prüfung: critical · Test mit geänderter Datei · manual
  - Beleg: test · tests/unit/main/workflows/services/decision-row.test.ts (genau eine Zeile, Änderung während des Eintragens) · 0091c39c2

## Comments

- 2026-12-23: gebaut in [PR 335](https://github.com/MichaelKayos/Minimap/pull/335), CI grün auf 0091c39c2. Kehrt die Entscheidung aus workflows/16 um, Freitext nicht ins Journal zu schreiben. In der App angesehen: fünf Läufe, fünf Zeilen, `|` im Grund maskiert.
