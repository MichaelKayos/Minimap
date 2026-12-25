# 32: Autopilot lesen: Konfiguration, Stand und Vorschau für Pull Requests

**What to build:** Fenster, CLI und Agenten lesen Konfiguration und Stand des Autopiloten eines Ordners, den Stand auch als Strom, dazu Optionen und Vorschau für einen Pull Request.

**Type:** task

**Blocked by:** agenten-zugriff/54, agenten-zugriff/38, workflow-board/68, 30, 29

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 9 · Entscheidungen 76, 118, 143, 146, 151, 97, 107

**Anforderungen:** A2, A4, A5

Einträge (4): `autopilot.prOptions`, `autopilot.prPreview`, `autopilot.config`, `autopilot.state`. Einordnung je Eintrag: [Tabelle](../../architecture/research/einordnung/b-autopilot.md), Gruppe APL1. Nach E146 tragen die Operationen das Präfix `autopilots.*`, neben `autopilots.list`, `events`, `propose` und `withdraw` aus Pull Request #333; die Tabelle nennt noch `autopilot.*`. `autopilot.dialog` bleibt fensterprivat und steht in keiner Gruppe. `autopilot.state` kann unter `stuck` die Ausgabe eines Fehlstarts tragen; sie bereinigt always-on-agents/29, darum ist es Blocker. Die Einträge `autopilot-proposals.list` und `.discard` aus Pull Request #333 kennt die Tabelle nicht; sie gehören nicht zu diesem Ticket. `prPreview` und `prOptions` sind nach Kommentar und Route eingeordnet, ohne Blick in den Dienst.

**Wartet auf:** Pull Request #333 in `main` (E143)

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
- [ ] Die Operationen tragen das Präfix `autopilots.*` (E146) und stehen neben den Operationen aus Pull Request #333; ein zweites Präfix `autopilot.*` gibt es im Katalog nicht.
  - Prüfung: standard · Test über `catalog.list` · manual
- [ ] `autopilot.state` antwortet als Ergebnis und als Strom (`autopilot.changed`) aus dem Wächter, den der Kern hält (30). Solange ein Aufrufer den Strom abonniert, liest der Wächter auch ausgeschaltet, wie heute bei offenem Dialog; ohne Wächter kommt der Stand aus dem Gespeicherten.
  - Prüfung: standard · Test mit dem Fake-Anbieter: ausgeschaltet mit und ohne Abonnent · manual
- [ ] `autopilot.prPreview` startet nichts: Nach der Vorschau steht keine neue Session im Register.
  - Prüfung: critical · Test mit dem Fake-Anbieter: Register vor und nach der Vorschau gleich · manual

## Comments
