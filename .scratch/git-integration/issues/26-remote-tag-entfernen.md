---
references: [".scratch/git-integration/research/git-control-center/paritaet.md","docs/adr/0045-kontrollzentrum-git.md"]
---

# 26: Entferntes Tag mit geprüftem Ziel löschen

**What to build:** Ergänze die bestehende Tag-Veröffentlichung um einen separat bestätigten Löschauftrag.

**Type:** task

**Status:** needs-triage

**Priorität:** P1

## Abnahmekriterien

- [ ] Die Vorschau zeigt Repository, Remote, vollständigen Tag-Namen und erwartete Objekt-ID, auch bei annotierten Tags.
- [ ] Eine zwischenzeitliche Änderung verhindert das Löschen am Server. Ohne sichere Bedingung bleibt die Aktion gesperrt.
- [ ] Lokales Tag und gleichnamiger Branch bleiben erhalten. Abbruch und Verbindungsabbruch werden mit simulierten Zielen geprüft.

## Comments
