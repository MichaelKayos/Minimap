# 45: OpenAI-kompatibler Adapter über API-Schlüssel als Modell-Backend

**What to build:** Ein Adapter von `ModelApi` für OpenAI-kompatible Endpunkte mit einstellbarer Adresse, mit dem Schlüssel aus dem Schlüsselbund.

**Type:** task

**Blocked by:** 43, 44, app-rahmen/123

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 8 · Entscheidungen 4, 25, 155

**Anforderungen:** A7

## Abnahmekriterien

- [ ] Eine native Session läuft gegen einen OpenAI-kompatiblen Endpunkt mit dem Schlüssel aus dem Schlüsselbund; ohne Schlüssel antwortet der Start mit einem geschlossenen Grund.
  - Prüfung: standard · Test gegen eine aufgezeichnete Antwort unter `fixtures/` · manual
- [ ] Die Adresse des Endpunkts und das Modell sind Einstellungen; eine Adresse außerhalb von `https` oder Loopback wird abgewiesen.
  - Prüfung: critical · Test je Fall · manual
- [ ] Der Schlüssel erscheint in keinem Log, Journal oder Ereignis und nie im Fenster.
  - Prüfung: critical · Test sucht den Wert · manual
- [ ] Der Adapter besteht den Konformitätstest des Ports und nennt als Fähigkeit, ob der Endpunkt Werkzeugaufrufe trägt; Verbrauch und Kosten stehen in der Auswertung des Laufs.
  - Prüfung: standard · Konformitätstest; Test mit einem Endpunkt ohne Werkzeugaufrufe · manual
- [ ] Die Einstellungsseite bietet den Schlüssel als `secret` an; Status als Wort.
  - Prüfung: review · Live-Prüfung · manual

## Comments
