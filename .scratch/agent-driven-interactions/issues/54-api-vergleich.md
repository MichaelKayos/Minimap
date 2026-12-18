# 54: API-Verträge und Verbraucher vergleichen

**What to build:** Stelle vorgegebene API-Änderungen samt betroffenen Verbrauchern gegenüber und frage den Migrationsweg ab.

**Type:** task

**Blocked by:** 37, 42

**Status:** needs-triage

Plan: [E11, Q85](../specs/entscheidungen.md) · [Fachregeln](../specs/komponenten.md) · [Auftrag 54](../specs/uebergabe.md#auftrag-54) · [Prüfwege](../prototype/auswahlseiten/index.html#api) · [Abnahme](../specs/umsetzung.md#gemeinsame-abnahme)

## Umfang und Prüfung

Referenz mit `node .scratch/agent-driven-interactions/specs/mcp/quick.mjs api` aus dem Projektordner. Die Produktprüfung nutzt lokale Fixtures und Test-Provider. Keine Importe aus .scratch im Produktcode. Registriere den Typ mit Eingabeschema, Antwortvertrag und Fehlerfällen für get_docs.

## Abnahmekriterien

- [ ] Entferntes Feld, geänderter Typ und neues optionales Feld sind im Fixture getrennt erkennbar. Unbekannte Verbraucher gelten nicht als Kompatibilitätsnachweis.
- [ ] Der Nutzer kann bestehenden Vertrag, neue Version oder Vertagung wählen. Vorschau und Antwort enthalten dieselben changeIds, policy und note.
- [ ] Der Vertrag bleibt unverändert. Kein Aufruf eines realen Endpunkts. Tests prüfen doppelte IDs und fehlende Auswahl.

## Comments
