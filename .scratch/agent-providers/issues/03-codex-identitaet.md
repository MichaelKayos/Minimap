# 03: Identität und Lebensdauer des Codex-Terminals belegen

**What to build:** Direktstart, vorab erzeugten Thread und gemeinsamen App Server nach Q58 vergleichen.

**Type:** research

**Status:** needs-triage

[Grundlage](../specs/codex.md) · [Lieferplan](../specs/lieferplan.md) · Grundlage

## Abnahmekriterien

- [ ] Die Gegenprobe aus der Codex-Spezifikation dokumentiert zwei eigene Starts, externen Start, Threadwechsel, Reload und Prozessende je CLI-Version und System.
- [ ] Für jeden Weg sind Konto, tatsächlicher Speicher, Bindung vor dem ersten Turn und exklusive Freigabe nachgewiesen oder als offen markiert. Keine Zuordnung per --last.

## Comments

12. Dezember 2026 · [Überlagerungsversuch](../research/codex/README.md) in a405d610. Drei direkte PTYs hatten vor dem ersten Turn keine belegte ID. Sicherer experimenteller Start nach Q57 ist unabhängig prüfbar. Die Voraussetzungen für ein reguläres Fortsetzen bleiben offen.

12. Dezember 2026 · [Versuch und offene Nachweise](../research/codex/README.md) · [Folgen für die Umsetzung](../research/README.md).
