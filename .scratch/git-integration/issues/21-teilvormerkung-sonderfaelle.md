---
references: [".scratch/git-integration/research/git-control-center/paritaet.md","docs/adr/0045-kontrollzentrum-git.md"]
---

# 21: Teilvormerkung für neue, gelöschte und umbenannte Dateien

**What to build:** Erweitere die Zeilenauswahl des Kontrollzentrums um die noch ausgeschlossenen Dateiarten.

**Type:** task

**Status:** needs-triage

**Priorität:** P1

## Abnahmekriterien

- [ ] Für jede Dateiart zeigen Vorschau und Ergebnis, welche Zeilen in Index und Arbeitskopie verbleiben.
- [ ] Tests prüfen fehlenden Schlussumbruch, CRLF, leere Dateien und Sonderzeichen im Pfad mit echtem Git.
- [ ] Ändert sich der Ausgangsstand, wird neu geladen. Nicht eindeutig anwendbare Auswahlen bleiben mit Begründung gesperrt.

## Comments
