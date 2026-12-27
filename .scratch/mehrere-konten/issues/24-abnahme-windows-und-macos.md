---
description: "Die Abnahme mit echten Konten unter Windows x64 und macOS nachholen."
---
# 24: Abnahme unter Windows und macOS

**What to build:** Wer einen Rechner mit Windows x64 oder macOS (Apple silicon) hat, prüft im gebauten Paket dieselben Punkte wie in 13.

**Type:** review

**Blocked by:** 13

**Status:** ready-for-human

**Plan:** [Entwurf](../specs/konten.md) D29 · [ADR 0037](../../../docs/adr/0037-konten-als-eigene-konfigurationsordner.md)

## Abnahmekriterien

- [ ] Die Kriterien aus [13](13-abnahme-mit-echten-konten.md) sind unter Windows x64 geprüft.
  - Prüfung: critical · Abnahme · manual
- [ ] Die Kriterien aus [13](13-abnahme-mit-echten-konten.md) sind unter macOS geprüft, dazu der Schlüsselbund je Ordner.
  - Prüfung: critical · Abnahme · manual
- [ ] Codex startet als Terminal-Session auf beiden Systemen (Liste in [15](15-codex-terminal-auf-allen-systemen.md)).
  - Prüfung: critical · Abnahme · manual
- [ ] Unter Windows ist geprüft, was mit einem Worktree geschieht, den Git in WSL angelegt hat: Sein Verweis nennt `/mnt/c/…`, damit gilt sein Projekt als nicht feststellbar (D24).
  - Prüfung: standard · Abnahme · manual

## Comments

2026-12-24: Angelegt nach dem Grilling zu den Restpunkten (D23 bis D30).
