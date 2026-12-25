# 12: `sessions.answer`: Freigaben als gespeicherte Unterbrechung

**What to build:** Eine Freigabe, die ein Backend meldet, liegt als Unterbrechung im Journal der Session und wird über `sessions.answer` beantwortet.

**Type:** task

**Blocked by:** 11

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 6 · Entscheidungen 33, 99, 148

**Anforderungen:** A12, A17, A23

## Abnahmekriterien

- [ ] Eine offene Freigabe überdauert einen Neustart des Kerns, soweit das Backend den Lauf noch hält; sonst steht sie als verfallen im Journal.
  - Prüfung: standard · Test mit Neustart zwischen Frage und Antwort · manual
- [ ] `sessions.answer` nimmt das Tor vom Fenster und von einem `external`-Aufrufer mit `control` an; ein Gerät mit dem Schalter „Zusatzrechte“ kommt mit agenten-zugriff/49 dazu. Ein Aufrufer der Art `minimap-agent` wird immer abgewiesen, auch für die eigene Session (E99).
  - Prüfung: critical · Test je Art von Aufrufer · manual
- [ ] Die offene Freigabe nennt, welche Antworten zulässig sind (`availableDecisions`); `sessions.answer` weist jede andere ab.
  - Prüfung: critical · Test mit einer Antwort außerhalb der Liste · manual
- [ ] Zwei Antworten auf dieselbe Freigabe: Die erste gilt, die zweite bekommt einen geschlossenen Grund.
  - Prüfung: review · Test mit zwei gleichzeitigen Antworten · manual
- [ ] Die Karte im Fenster beantwortet Freigaben über dieselbe Operation.
  - Prüfung: standard · Bestehende Tests der Freigabe-Karte laufen · manual

## Comments
