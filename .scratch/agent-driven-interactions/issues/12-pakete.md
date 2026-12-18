# 12: Arbeitsbereich und Veröffentlichungsprüfung bereitstellen

**What to build:** Überführe lokale Pakete in eine geprüfte, unveränderliche Fassung. Nutze für die Inhaltsprüfung die Regeln aus 26 und 27. Automatisiere Fremdpfad- und Fehlerfälle.

**Type:** task

**Blocked by:** 09, 10, 26, 27

**Status:** needs-triage

Plan: [Q30, Q62–64, Q81](../specs/entscheidungen.md) · [Auftrag 12](../specs/uebergabe.md#auftrag-12) · [Rechte und Isolation](../specs/sicherheit.md) · [Abnahme](../specs/umsetzung.md#gemeinsame-abnahme)

## Abnahmekriterien

- [ ] Inline und isoliertes Paket liefern dieselbe Darstellung. Pfadausbrüche und fremde Ressourcen werden abgelehnt.
- [ ] Ein Testlauf prüft Antwortweg, Fehler, Ressourcen und mehrere Breiten. Funktions- und Sicherheitsfehler sperren die Veröffentlichung.
- [ ] Entwurf zeigt Fortschritt und Gestaltungshinweise. Die bisherige Version bleibt bis zum erfolgreichen Wechsel bedienbar.
- [ ] Die Vorschau meldet Zyklen, ungültige Sprünge, unerreichbare Pflichtaufgaben und widersprüchliche Bewertung. Ausgelassene Prüfungen sind als solche sichtbar.

## Comments
