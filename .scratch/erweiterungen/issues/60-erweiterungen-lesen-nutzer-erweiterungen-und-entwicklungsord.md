# 60: Erweiterungen lesen: Nutzer-Erweiterungen und Entwicklungsordner

**What to build:** Die Nutzer-Erweiterungen eines Ordners mit Schalter, Vertrauen und Status und der Entwicklungsordner sind über Fenster, CLI und MCP lesbar.

**Type:** task

**Blocked by:** agenten-zugriff/54, agenten-zugriff/38, workflow-board/68, 54

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 9 · Entscheidungen 76, 128, 97, 107

**Anforderungen:** A2, A4, A5

Einträge (2): `userExtensions.list`, `extensionDevelopment.state`. Einordnung je Eintrag: [Tabelle](../../architecture/research/einordnung/c-erweiterungen.md), Gruppe ER-2.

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
- [ ] Installierte Erweiterungen mit Schalter, Vertrauen, Status und beigetragenen Operationen sind lesbar; der Status kommt als Strom (`user-extensions.status`).
  - Prüfung: standard · Test mit Erweiterungen unter `fixtures/` · manual
- [ ] Lesen ändert nichts: `userExtensions.list` stößt als Operation den Abgleich der laufenden Haupt-Teile (`host.refresh`) nicht mehr an; das Fenster löst ihn getrennt aus.
  - Prüfung: standard · Test: Zahl der Abgleiche vor und nach dem Lesen gleich · manual
- [ ] `extensionDevelopment.state` nennt `here` nur dem Fenster, weil der Wert am rufenden Fenster hängt; ein anderer Aufrufer bekommt den Stand ohne dieses Feld.
  - Prüfung: standard · Test je Art von Aufrufer · manual

## Comments
