# 02: Pakete veröffentlichen

**What to build:** Nutzer laden Minimap als fertiges Paket von GitHub Releases, prüfen es über SHA256 und finden eine Anleitung zum Installieren, Aktualisieren und Deinstallieren.

**Type:** task

**Blocked by:** 01, technik/107

**Status:** needs-triage

## Abnahmekriterien

- [ ] Die Pakete für macOS (Apple silicon) und Windows x64 entstehen reproduzierbar aus dem Release-SHA, mit SHA256-Prüfsummen.
- [ ] Ein GitHub Release trägt Pakete, Prüfsummen und Changelog.
- [ ] Eine Anleitung beschreibt Installieren, Aktualisieren und Deinstallieren je Plattform, auch was beim Deinstallieren bleibt (Benutzerdatenordner).
- [ ] Ist ein Paket unsigniert oder nicht notarisiert, nennt die Anleitung die Warnung des Systems und den Weg daran vorbei, ohne sie kleinzureden.

## Comments

- 2026-12-10, angelegt aus der Produktrecherche vom 2026-12-10, Research-ID R03. Die Entscheidung zum Signieren steht in `technik/107`.
