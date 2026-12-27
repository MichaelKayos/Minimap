# 02: Pakete veröffentlichen

**What to build:** Nutzer laden Minimap als fertiges Paket von GitHub Releases, prüfen es über SHA256 und finden eine Anleitung zum Installieren, Aktualisieren und Deinstallieren.

**Type:** task

**Blocked by:** 01, security/05

**Status:** needs-triage

## Abnahmekriterien

- [ ] Die Pakete für macOS (Apple silicon) und Windows x64 entstehen reproduzierbar aus dem Release-SHA, mit SHA256-Prüfsummen.
- [ ] Ein GitHub Release trägt Pakete, Prüfsummen und Changelog.
- [ ] Eine Anleitung beschreibt Installieren, Aktualisieren und Deinstallieren je Plattform, auch was beim Deinstallieren bleibt (Benutzerdatenordner).
- [ ] Ist ein Paket unsigniert oder nicht notarisiert, nennt die Anleitung die Warnung des Systems und den Weg daran vorbei, ohne sie kleinzureden.

## Comments

- 2026-12-10, angelegt aus der Produktrecherche vom 2026-12-10, Research-ID R03. Die Entscheidung zum Signieren steht in `security/05`.
- 2026-12-12: Bauen und Hochladen der Pakete übernimmt der GitHub-Actions-Workflow aus dem Feature [Release-Workflow](../../release-workflow/spec.md); Aktualisieren aus der App das Feature [Updates](../../updates/spec.md). Die Anleitung hier nennt beides.
- 2026-12-15: Der Release-Workflow ist entschieden ([Spezifikation](../../release-workflow/spec.md)): Pakete mit `SHA256SUMS.txt` und Herkunftsbescheinigung kommen aus [release-workflow/04](../../release-workflow/issues/04-release-entwurf.md). Vorerst kein Changelog (release-workflow/05); der Text des Releases wird im Entwurf von Hand ergänzt.
