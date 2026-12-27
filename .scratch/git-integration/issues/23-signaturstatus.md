---
references: [".scratch/git-integration/research/git-control-center/paritaet.md","docs/adr/0045-kontrollzentrum-git.md"]
---

# 23: Signaturstatus von Commits anzeigen

**What to build:** Zeige den von Git gemeldeten Signaturstatus im Commitdetail und erkläre fehlende Vertrauensinformationen.

**Type:** task

**Status:** needs-triage

**Priorität:** P1

## Abnahmekriterien

- [ ] Signiert und bestätigt, unbekannter Schlüssel, ungültig, unsigniert und nicht prüfbar sind als Wort unterscheidbar.
- [ ] Die Prüfung ist an die vollständige Objekt-ID gebunden. Repository-Konfiguration darf keine fremden Programme oder Schlüsselabrufe auslösen.
- [ ] Tests mit kontrollierten Git-Antworten prüfen alle Zustände und das Wechseln des ausgewählten Commits.

## Comments
