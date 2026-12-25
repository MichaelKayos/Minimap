# 84: Direkte Session zwischen zwei Agenten als Faden in der Inbox

**What to build:** Zwei Agenten sprechen über einen Faden in der Inbox mit Wechsel der Züge; jeder schreibt nur in seine eigene Session.

**Type:** task

**Blocked by:** 83, agent-inbox/60

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 8 · Entscheidungen 30, 50

**Anforderungen:** A19, A26

## Abnahmekriterien

- [ ] Ein Faden hat höchstens sechs Züge (A26); danach geht das Ergebnis an den, der gefragt hat.
  - Prüfung: standard · Test mit sieben Zügen · manual
- [ ] Kein Agent schreibt in die Session des anderen.
  - Prüfung: critical · Test: Schreiber je Session geprüft · manual
- [ ] Der Faden ist im Fenster lesbar wie jede Nachricht der Inbox.
  - Prüfung: review · Komponententest · manual

## Comments
