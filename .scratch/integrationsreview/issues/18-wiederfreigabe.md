# 18: Widerruf im bestehenden manuellen Lauf auflösen

**What to build:** Aus dem blockierten Schritt die konkrete Fassung erneut prüfen lassen oder den Lauf sicher abbrechen.

**Type:** task

**Blocked by:** 01

**Status:** needs-triage

[IR-18](../specs/befunde.md) · P2 · BPMN · Fehlende Fähigkeit · 2–3 PT · Sicherheit mittel · Vor Merge nein

## Auswirkung

Nach einem Rechteentzug fehlt ein eindeutiger Weg, dieselbe Aufgabe erneut freizugeben.

## Ziel

Aus dem blockierten Schritt die konkrete Fassung erneut prüfen lassen oder den Lauf sicher abbrechen.

## Schritte zum Nachstellen

Im manuellen Lauf Recht widerrufen und die blockierte Aufgabe öffnen. Die veröffentlichte Fassung soll gleich bleiben.

src/shared/contract/workflow-runs.ts:78–94, src/main/workflows/monitor/index.ts:146–148, triggers/index.ts:77. Die Freigabe über Start oder Aktivierung ist keine gezielte Fortsetzung gemäß workflows/spec.md Q66–67.

## Abnahmekriterien

- [ ] Bei unveränderter Fassung kann der Nutzer nur das entzogene Recht erneut bestätigen. Lauf-ID und Aufgabe bleiben erhalten.
- [ ] Bei geänderter Fassung keine Übernahme alter Rechte. Abbruch und Wiederfreigabe erzeugen höchstens eine Wirkung.

## Comments

Nur Vorschlag aus dem [Integrationsreview](../specs/verbesserungsplan.md). Abhängigkeit gemäß Tracker. [Prüfstand und Belege](../specs/pruefprotokoll.md).
