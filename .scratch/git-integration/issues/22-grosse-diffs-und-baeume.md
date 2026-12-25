---
references: [".scratch/git-integration/research/git-control-center/paritaet.md","docs/adr/0045-kontrollzentrum-git.md"]
---

# 22: Große Diffs und Revisionsbäume abschnittsweise laden

**What to build:** Mache Dateien über der bisherigen Textgrenze und Bäume jenseits des Ausgabelimits durchsuchbar.

**Type:** task

**Status:** needs-triage

**Priorität:** P1

## Abnahmekriterien

- [ ] Tests erreichen die letzte Datei eines abgeschnittenen Baums und eine Änderung hinter 128 Ki Zeichen.
- [ ] Die Suche nennt ihren Umfang und setzt an einer stabilen Revision fort. Teilansichten erlauben keine unvollständigen Schreibaufträge.
- [ ] Bei Wechsel der Revision werden verspätete Ergebnisse verworfen. Ein Messprotokoll nennt Ladezeit und Speicherverbrauch.

## Comments
