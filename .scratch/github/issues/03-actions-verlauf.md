---
references: [".scratch/github/specs/kontrollzentrum.md","src/main/ports/github-client.ts"]
---

# 03: Ältere Actions-Läufe und vollständige Fehlerstellen untersuchen

**What to build:** Erweitere die commitbezogene Ansicht um weitere Seiten, Jobauswahl und abschnittsweise geladene Protokolle.

**Type:** task

**Status:** needs-triage

**Priorität:** P1

## Abnahmekriterien

- [ ] Ein Lauf außerhalb der ersten 100 und ein Fehler vor den letzten 64.000 Zeichen sind gezielt erreichbar.
- [ ] Job, Commit, Versuch und Konto bleiben sichtbar. Abgelaufene Logs und verweigerte Zugriffe erhalten unterschiedliche Hinweise.
- [ ] Nachladen verwendet GitHubClient und die vorhandene Maskierung. Eine Wiederholung prüft den Versuch erneut und verlangt eine eigene Bestätigung.

## Comments
