# 08: Warteweisen und Zustellung wiederaufnehmen

**What to build:** Setze Zustellwiederholung, Ablauf und Korrekturen am Controller mit Fake-Uhr und Provider-Doubles um. Nutze dieselbe Ereignis-ID bis zur Bestätigung.

**Type:** task

**Blocked by:** 05

**Status:** needs-triage

Plan: [Q10, Q27–28, Q36–37, Q81](../specs/entscheidungen.md) · [Auftrag 08](../specs/uebergabe.md#auftrag-08) · [MCP und SDK](../specs/vertrag.md) · [Abnahme](../specs/umsetzung.md#gemeinsame-abnahme)

## Abnahmekriterien

- [ ] Alle drei Modi durchlaufen Neustart, Verbindungsabbruch und optionales Ablaufdatum. Fehlender Push zeigt ausstehende Zustellung.
- [ ] Korrekturen verweisen auf das Original. Ein neuer Lauf startet ausschließlich mit gültiger Erlaubnis.
- [ ] Nach Sessionende bleibt die Seite erhalten. Eine explizite Neuzuordnung überträgt keinen alten Auftrag stillschweigend.

## Comments
