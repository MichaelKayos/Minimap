# 13: Systemmonitor lesen: Messwerte als Strom

**What to build:** Die Messwerte des Systemmonitors (Terminals, Prozesse, Speicher) sind als Strom über Fenster und CLI lesbar.

**Type:** task

**Blocked by:** agenten-zugriff/54, agenten-zugriff/38, workflow-board/68, 12

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 9 · Entscheidungen 76, 130, 97, 107

**Anforderungen:** A2, A4, A5

Einträge (2): `monitor.watch`, `monitor.unwatch`. Einordnung je Eintrag: [Tabelle](../../architecture/research/einordnung/c-uebrige.md), Gruppe UE-3. Eine Operation: `monitor.unwatch` ist das Ende des Stroms. Die Bindung an das Fenster ist hier kein eigenes Ticket, weil sie der ganze Inhalt dieser Gruppe ist.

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
- [ ] Gemessen wird nur, solange mindestens ein Abonnent den Strom hält, gleich ob Fenster oder anderer Aufrufer; ohne Abonnenten kostet der Monitor in Ruhe keine messbare CPU.
  - Prüfung: review · Messung über 60 Sekunden ohne Abonnenten, Wert im Kommentar des Tickets · manual
- [ ] Das Abo hängt am Abonnenten des Stroms statt am Fenster (`systemMonitor.watch(sender)`): Endet ein Abonnent, endet nur sein Abo, und die anderen bekommen weiter Werte.
  - Prüfung: standard · Test mit zwei Abonnenten, einer davon ohne Fenster · manual
- [ ] Der Strom zeigt einem anderen Aufrufer als dem Besitzer nur Terminals und Prozesse seiner Ordner.
  - Prüfung: critical · Test mit Terminals aus zwei Ordnern · manual

## Comments
