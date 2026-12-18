# 10: Rechte und Einstellungen je Umgebung verwalten

**What to build:** Ergänze die Aktivierung aus 02 um globale und lokale Einstellungen, widerrufbare Freigaben und geprüfte Dateikopien. Netz bleibt bis 35 gesperrt.

**Type:** task

**Blocked by:** 05

**Status:** needs-triage

Plan: [Q17, Q31–32, Q67, Q75, Q81](../specs/entscheidungen.md) · [Auftrag 10](../specs/uebergabe.md#auftrag-10) · [Rechte und Isolation](../specs/sicherheit.md) · [Abnahme](../specs/umsetzung.md#gemeinsame-abnahme)

## Abnahmekriterien

- [ ] Projekt überschreibt globale Präferenzen. Ein-/Ausschalten verändert keine Agentenkonfiguration dauerhaft.
- [ ] Geprüfte Dateikopien respektieren Ablehnung, Einmalrecht und Widerruf. Direkte Netzzugriffe bleiben gesperrt.
- [ ] Tests prüfen Zielwechsel, fremde Pfade und Wiederherstellung ohne alte Freigabe.

## Comments
