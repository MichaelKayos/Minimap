# 41: Codex-Adapter gegen einen simulierten Provider prüfen

**What to build:** Prüfe am Codex-Adapter die Aushandlung des gemeinsamen Vertrags mit lokalem Provider-Double. Belasse die reale Fähigkeit bis zum Nachweis aus 25 deaktiviert.

**Type:** task

**Blocked by:** 20, 22

**Status:** needs-triage

Plan: [Q6, Q73–74, Q81](../specs/entscheidungen.md) · [Auftrag 41](../specs/uebergabe.md#auftrag-41) · [MCP und SDK](../specs/vertrag.md) · [Abnahme](../specs/umsetzung.md#gemeinsame-abnahme)

## Abnahmekriterien

- [ ] Quick und Custom durchlaufen die Teststrecke. Der Adapter meldet eine fehlende Fähigkeit ohne wirkungslose Aktion.
- [ ] Ein Test belegt den Abrufweg ohne Push und den Ausschluss eines zweiten Schreibers.
- [ ] SDK, Katalog und Vertrag bestehen unabhängig von Electron getestete Beispiele. Ohne Provider bleiben lokale Seiten nutzbar.

## Comments
