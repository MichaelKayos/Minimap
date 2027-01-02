# 02: Pakete veröffentlichen

**What to build:** Nutzer laden Minimap als fertiges Paket von GitHub Releases, prüfen es über SHA256 und finden eine Anleitung zum Installieren, Aktualisieren und Deinstallieren.

**Type:** task

**Blocked by:** 01, security/05

**Status:** needs-triage

## Abnahmeweg für 0.1.0

Für 0.1.0 gilt der [Ablauf im Release-Plan](../../releases/plan/0.1.0.md#010-aus-minimap-veröffentlichen). Die geplante [Pipeline](../../releases/issues/13-pipeline.md) soll den Paketbau starten und den Lauf anzeigen. Zur Abnahme gehört auch die Veröffentlichung des fertigen Entwurfs aus Minimap.

## Abnahmekriterien

- [ ] Die Pakete für macOS (Apple silicon) und Windows x64 entstehen reproduzierbar aus dem Release-SHA, mit SHA256-Prüfsummen. Für 0.1.0 gelten laut Release-Plan Windows x64 und Linux x64. macOS folgt später.
- [ ] Ein GitHub Release trägt Pakete, Prüfsummen und Changelog.
- [ ] Für 0.1.0 lässt sich der gesamte Ablauf vom Festlegen des Release-Stands über den Paketbau bis zur bestätigten Veröffentlichung auf GitHub in Minimap bedienen.
  - Prüfung: critical · Im Testrepository erscheint das Release genau einmal am geprüften Commit. Bei Abbruch vor der Freigabe, fehlenden Rechten oder roter Pflichtprüfung bleibt es unveröffentlicht. Bei ausbleibender Antwort wird der tatsächliche Stand geprüft. Der echte Plan bleibt unverändert. · manual
- [ ] Eine Anleitung beschreibt Installieren, Aktualisieren und Deinstallieren je Plattform, auch was beim Deinstallieren bleibt (Benutzerdatenordner).
- [ ] Ist ein Paket unsigniert oder nicht notarisiert, nennt die Anleitung die Warnung des Systems und den Weg daran vorbei, ohne sie kleinzureden.

## Comments

- 2026-12-10, angelegt aus der Produktrecherche vom 2026-12-10, Research-ID R03. Die Entscheidung zum Signieren steht in `security/05`.
- 2026-12-12: Bauen und Hochladen der Pakete übernimmt der GitHub-Actions-Workflow aus dem Feature [Release-Workflow](../../release-workflow/spec.md); Aktualisieren aus der App das Feature [Updates](../../updates/spec.md). Die Anleitung hier nennt beides.
- 2026-12-15: Der Release-Workflow ist entschieden ([Spezifikation](../../release-workflow/spec.md)): Pakete mit `SHA256SUMS.txt` und Herkunftsbescheinigung kommen aus [release-workflow/04](../../release-workflow/issues/04-release-entwurf.md). Vorerst kein Changelog (release-workflow/05); der Text des Releases wird im Entwurf von Hand ergänzt.
