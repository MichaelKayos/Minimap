---
references: [".scratch/git-integration/research/git-control-center/paritaet.md","docs/adr/0045-kontrollzentrum-git.md"]
---

# 36: Vue-Diffs und Kompatibilität mit externen Syntaxdefinitionen bewerten

**What to build:** Prüfe Vue-Hervorhebung in der Diff-Ansicht und kläre den Bedarf an TextMate-Grammatiken und Marktplatz-Erweiterungen.

**Type:** research

**Status:** needs-triage

**Priorität:** P2

## Abnahmekriterien

- [ ] Ein Vergleich mit derselben Vue-Datei dokumentiert Template, Skript und Stil in beiden Farbschemata.
- [ ] Die Bewertung trennt Darstellungsfehler von fehlenden Grammatikformaten und nennt Auswirkungen auf Startzeit und Paketgröße.
- [ ] Die Entscheidung beschreibt Nutzen, Lizenz- und Vertrauensgrenzen für externe Erweiterungen und dokumentiert bewusst ausgelassene Funktionen.

## Comments
