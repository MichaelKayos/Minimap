# 54: Erweiterungen und Ereignisse lesen: Ereignisstrom abonnieren und nachlesen

**What to build:** Das Fenster abonniert Ereignisse und liest Verpasstes nach über denselben Strom des Katalogs wie jeder andere Aufrufer.

**Type:** task

**Blocked by:** agenten-zugriff/54, agenten-zugriff/38, workflow-board/68, agenten-zugriff/42

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 9 · Entscheidungen 76, 128, 97, 107

**Anforderungen:** A2, A4, A5

Einträge (3): `events.subscribe`, `events.ack`, `events.since`. Einordnung je Eintrag: [Tabelle](../../architecture/research/einordnung/c-erweiterungen.md), Gruppe ER-1. Den Strom für Aufrufer des Katalogs baut agenten-zugriff/42 in Schritt 1; dieses Ticket hängt die drei Einträge des Fensters daran.

## Abnahmekriterien

- [ ] Jeder Eintrag der Gruppe ist eine Operation des Katalogs mit Wirkung, Stufe und Antwortform aus der Tabelle, oder er fällt auf die dort genannte Operation. Die Route des Fensters ruft denselben Handler durch das Tor; die CLI liefert gegen einen Kern ohne Fenster dasselbe Ergebnis.
  - Prüfung: standard · Test je Operation: ein Handler, Fenster und CLI, gleiche Antwort · manual
- [ ] Vor dem Bau ist je Eintrag am Dienst bestätigt, dass Einordnung und Stufe der Tabelle stimmen. Jede Abweichung steht mit Grund unter `## Comments`, und die Tabelle ist nachgeführt.
  - Prüfung: critical · Kommentar im Ticket; geänderte Zeilen der Tabelle im Diff · manual
- [ ] Jede Operation nimmt die Umgebung vom Aufrufer oder als Argument (agenten-zugriff/54), läuft ohne Fenster und berührt nur Daten dieses Ordners.
  - Prüfung: critical · Test im Zusammenbau ohne Fenster und mit zwei Ordnern · manual
- [ ] Ein Aufrufer unter der Stufe der Tabelle wird mit einem geschlossenen Grund abgewiesen; keine Antwort enthält ein Geheimnis (Schlüssel, Token).
  - Prüfung: standard · Test je Art von Aufrufer und Stufe · manual
- [ ] Was heute nur als Ereignis antwortet, antwortet als Ergebnis oder als Strom mit Momentaufnahme; ein Paar aus Beobachten und Abbestellen wird ein Strom.
  - Prüfung: standard · Test je betroffener Operation · manual
- [ ] `events.subscribe` und `events.since` fallen auf den Strom aus agenten-zugriff/42: ein Handler, keine zweite Operation. `events.ack` ist die Quittung im Protokoll des Stroms (`slow-consumer`) und keine Operation.
  - Prüfung: standard · Test: Fenster und Tür bekommen für dasselbe Abo dieselben Ereignisse in derselben Folge · manual
- [ ] Das Fenster bekommt als `owner` dieselben Ereignisse wie heute, auch die des Profils und `events.extension`.
  - Prüfung: standard · Bestehende Tests des Ereignisstroms laufen; die betroffenen E2E-Journeys · manual
- [ ] Die Verbindung `extension-host` abonniert wie heute; ihr Umzug auf die Art `plugin` gehört zu 62.
  - Prüfung: review · Kein Umbau des Erweiterungs-Hosts im Diff · manual

## Comments
