---
references: [".scratch/github/specs/kontrollzentrum.md","src/main/ports/github-client.ts"]
---

# 02: Große Review-Eingänge vollständig nachladen

**What to build:** Lade über den bestehenden GitHubClient weitere Review-Anfragen und Diskussionen für den geprüften PR nach.

**Type:** task

**Status:** needs-triage

**Priorität:** P1

## Abnahmekriterien

- [ ] Proben mit mehr als 50 Anfragen und 100 Threads zeigen korrekte Zähler ohne Duplikate.
- [ ] Abbruch, Ratenlimit oder fehlende Rechte lassen den Teilstand erkennbar. Ein Wechsel von Konto, Repository oder Kopf verwirft veraltete Antworten.
- [ ] Ein unvollständiges Ergebnis erteilt keine Merge-Freigabe. Ohne ausdrücklichen Abgleich gibt es keinen Netzzugriff.

## Comments
