# 24: Kern-Erweiterungen tragen Operationen zur Agenten-API bei

**What to build:** Eine Kern-Erweiterung erklärt Operationen in `definePlugin` und gibt ihre Handler im Haupt-Teil; der Katalog ist die Vereinigung aus Kern und Erweiterungen, und `tools/list` des Servers `minimap` nennt sie nur, solange die Erweiterung für den Ordner des Aufrufers an ist ([ADR 0047](../../../docs/adr/0047-ein-server-minimap-fuer-agenten-api-und-interaktionen.md)).

**Type:** task

**Status:** needs-triage

Baut auf #280 (`feature/agenten-zugriff`) auf, als Folgearbeit nach dessen Merge. Vorbild: Ereignisse je Erweiterung nach [ADR 0033](../../../docs/adr/0033-ereignisse-gehoeren-ihrer-erweiterung.md) (`definePlugin` → `events`, `eventOwner`). Offene Frage 4 der ADR (Grund für einen Aufruf bei ausgeschalteter Erweiterung) vor dem Bau klären.

## Abnahmekriterien

- [ ] `definePlugin` nimmt Operationen (mit `defineOperation`, Kennung `<id der Erweiterung>.<verb>`); der Katalog vereinigt sie mit `AGENT_OPERATIONS`, eine doppelte Kennung scheitert beim Übersetzen oder im Test des Registers.
  - Prüfung: standard · Unit-Test des Katalogs mit einer Erweiterung im Test · manual
- [ ] Fehlt der Handler einer beigetragenen Operation, scheitert das Übersetzen wie bei Operationen des Kerns (`OperationHandlers`).
  - Prüfung: standard · Typtest · manual
- [ ] `tools/list` des Servers `minimap` und die Hilfe der CLI hängen vom Aufrufer ab: Operationen einer Erweiterung fehlen, wenn sie global aus ist oder für die Umgebung des Aufrufers aus (Wahl je Ordner, bei `interactions` nach Q75, Q92); ein Aufruf antwortet dann mit dem in der ADR entschiedenen Grund, sein Handler läuft nicht.
  - Prüfung: standard · Test: Erweiterung an, aus global, aus nur für einen Ordner · manual
- [ ] Ein Schalter mitten in der Session wirkt beim nächsten Aufruf; mit `list_changed` (falls 23 es belegt) meldet der Server die neue Liste.
  - Prüfung: standard · Test mit Fake-Erweiterung · manual
- [ ] Rezepte `docs/howto/neue-operation-der-agenten-api.md` und `docs/howto/neue-kern-erweiterung.md` nennen den Weg; `docs/architecture.md` beschreibt den vereinigten Katalog.
  - Prüfung: review · Inhalt mit dem Code vergleichen · manual

## Comments
