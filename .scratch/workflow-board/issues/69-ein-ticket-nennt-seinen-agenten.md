# 69: Ein Ticket nennt seinen Agenten

**What to build:** Der Kopf eines Tickets bekommt das Feld `agent: "<id>"`; das Board zeigt den Agenten als Wort und kann danach filtern.

**Type:** task

**Blocked by:** 72, agents-actors-and-personas/75

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 8 · Entscheidungen 37, 47, 63

**Anforderungen:** A18

## Abnahmekriterien

- [ ] Das Feld wird gelesen und geschrieben wie `epic` und `studio`; ein Ticket hat höchstens einen Agenten.
  - Prüfung: standard · Test des Ticket-Parsers mit Fällen unter `fixtures/` · manual
- [ ] Das Board zeigt den Agenten als Wort an der Karte; eine unbekannte Kennung erscheint als solche, nicht als Fehler.
  - Prüfung: standard · Komponententest · manual
- [ ] Zuweisen ist eine Operation des Katalogs (Stufe `control`).
  - Prüfung: standard · Test über das Tor · manual
- [ ] `docs/agents/issue-tracker.md` nennt das Feld.
  - Prüfung: standard · Abschnitt im Dokument · manual

## Comments
