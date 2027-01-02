---
stage: backlog
---

# 550: Ein Workflow nennt das Recht, mit dem er in einem Chat läuft

**What to build:** Verwendet ein Workflow einen Chat weiter, steht am Schritt, mit welchem Zugriff er läuft und warum er nicht beginnt.

**Type:** task

**Blocked by:** None

**Status:** needs-triage

Verwandt: 545, 546, 548

## Anlass

Entscheidung der Projektleitung am 02.01.2027 zu #476: Das heutige Verhalten genügt für 0.1.0.

**Nutzen:** Der Nutzer versteht, warum ein Workflow in einem Chat nur gelesen hat.

## Befund

- Nach einem Auftrag mit „Arbeitsordner“ stellt sich das Chatfeld selbst auf „Nur lesen“. Die nächste Nachricht ohne neue Wahl läuft so, und danach liest auch ein Workflow in diesem Chat nur.
- Dasselbe bewirkt eine Rückfrage oder die Bitte um Darstellung aus dem Chat (`use-native-text.ts`).
- Ist bei einem alten Entwurf unklar, ob „Nur lesen“ gewählt war, beginnt der Schritt nicht. Den Grund nennt er nicht. Ein Auftrag vom Handy liest in diesem Fall nur, auch ohne Hinweis.

## Abnahmekriterien

- [ ] Der Schritt nennt den Zugriff, mit dem er im Chat läuft.
  - Prüfung: review · Komponententest
- [ ] Beginnt er wegen eines unklaren Zugriffs nicht, nennt er den Grund und was zu tun ist.
  - Prüfung: review · Test je Grund
- [ ] Entschieden ist, ob das Chatfeld nach einem Auftrag weiter von selbst auf „Nur lesen“ zurückspringt.
  - Prüfung: review · Entscheidung des Nutzers im Ticket

## Comments
