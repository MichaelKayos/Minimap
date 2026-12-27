# 26: Mehrere Instanzen und Konten verwalten

**What to build:** Je Profil Installation, Speicherbereich und Identität mit eigenem Verbindungszustand abbilden.

**Type:** task

**Blocked by:** 24, 25

**Status:** needs-triage

[Grundlage](../specs/architektur.md) · [Lieferplan](../specs/lieferplan.md) · Erweiterte Verwaltung

## Abnahmekriterien

- [ ] Gleiche Thread-ID in verschiedenen Speichern bleibt getrennt. Gemeinsamer tatsächlicher Speicher erlaubt keinen zweiten Besitzer.
- [ ] Kontowechsel, Abmeldung und Deinstallation erhalten Historie und verhindern unbestätigtes Fortsetzen.

## Comments
