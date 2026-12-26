---
stage: verify
---

# 40: Benachrichtigung führt ans Ziel

**What to build:** Ein Tipp auf eine Benachrichtigung öffnet die Session oder den Pull Request, der sie auslöste.

**Type:** task

**Blocked by:** None

**Status:** ready-for-agent

Plan: [Von der Idee zum Backlog](../specs/idee-bis-pr.md) · Entscheidungen 37

**Anforderungen:** A1

## Abnahmekriterien

- [x] Auf der offenen Seite und bei einem Start durch die Meldung öffnet sich das Ziel; die Kennung bleibt nicht in der Adresse.
  - Prüfung: standard · Komponententest · `Notice.test.ts`
- [ ] Am echten iPhone mit vertrautem Zertifikat geprüft.
  - Prüfung: review · von Hand · Nutzer

## Comments
