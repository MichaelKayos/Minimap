# 20: Sync über Ausfälle und Neustart prüfen

**What to build:** Die drei Betriebsarten mit kontrollierbaren Dateiereignissen und echten temporären Ordnern prüfen.

**Type:** task

**Blocked by:** 19

**Status:** needs-triage

[Ausbaustufe 2.0](../specs/import-plan.md) · [Spezifikation](../specs/import.md)

## Abnahmekriterien

- [ ] Eine Nutzerreise verbindet einen früheren Import, bestätigt überwachte Änderungen und prüft anschließend automatische Übernahme mit lokalem Konflikt.
- [ ] Pause, Wiederöffnen, Quellausfall und Rückkehr erzeugen weder Doppelimporte noch unbeabsichtigte Löschungen. Eine Massenlöschung wartet auf Bestätigung.
- [ ] Tests prüfen den unveränderten Quellbestand, die Wiederherstellung und das Ende aller Wächter. Bericht nennt geprüfte Systeme und verbleibende Grenzen.

## Comments
