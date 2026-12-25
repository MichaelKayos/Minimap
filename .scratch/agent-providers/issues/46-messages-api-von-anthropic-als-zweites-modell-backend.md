# 46: Messages-API von Anthropic als zweites Modell-Backend

**What to build:** Ein zweiter Adapter von `ModelApi` für die Messages-API von Anthropic, mit dem Schlüssel aus dem Schlüsselbund.

**Type:** task

**Blocked by:** 45

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 8 · Entscheidungen 25, 155

**Anforderungen:** A7

## Abnahmekriterien

- [ ] Eine native Session läuft über die Messages-API mit dem Schlüssel aus dem Schlüsselbund; ohne Schlüssel antwortet der Start mit einem geschlossenen Grund.
  - Prüfung: standard · Test gegen eine aufgezeichnete Antwort unter `fixtures/` · manual
- [ ] Der Schlüssel erscheint in keinem Log, Journal oder Ereignis und nie im Fenster.
  - Prüfung: critical · Test sucht den Wert · manual
- [ ] Der Adapter besteht denselben Konformitätstest wie der erste; kein Zweig im Harness fragt nach dem Anbieter.
  - Prüfung: standard · Konformitätstest; Suche im Code · manual
- [ ] Jeder Anbieter über Schlüssel hat dieselben Fähigkeiten im Composer; was ein Endpunkt nicht trägt, nennt er als Fähigkeit.
  - Prüfung: review · Vergleich der Fähigkeiten beider Adapter im Kommentar des Tickets · manual

## Comments
