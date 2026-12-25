---
references: [".scratch/github/specs/kontrollzentrum.md","src/main/ports/github-client.ts"]
---

# 04: PR-Stapel nach dem Merge eines Vorgängers neu ausrichten

**What to build:** Zeige für abhängige PRs eine Vorschau der neuen Basis und der weiterhin offenen Blocker.

**Type:** task

**Status:** needs-triage

**Priorität:** P1

## Abnahmekriterien

- [ ] Ein Teststapel mit parallelen Nachfolgern zeigt die neue Reihenfolge. Kreise und uneindeutige Vorgänger sperren automatische Vorschläge.
- [ ] Lokale und entfernte Zieländerungen bleiben getrennt. Vor einem GitHub-Schreibauftrag werden Konto, Kopf und bisherige Basis erneut geprüft.
- [ ] Bei Teilfehlern zeigt die Ansicht die bereits geänderten PRs und einen sicheren Wiedereinstieg ohne stilles Umschreiben der Historie.

## Comments
