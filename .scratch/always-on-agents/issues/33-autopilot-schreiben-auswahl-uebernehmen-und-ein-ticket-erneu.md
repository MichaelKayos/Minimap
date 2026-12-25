# 33: Autopilot schreiben: Auswahl übernehmen und ein Ticket erneut starten

**What to build:** Ein Aufrufer mit `control` schreibt die lokale Auswahl in die `spec.md` der Features und startet ein einzelnes Ticket erneut.

**Type:** task

**Blocked by:** agenten-zugriff/54, workflow-board/68, 32

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 9 · Entscheidungen 76, 118, 143, 146, 97, 107

**Anforderungen:** A2, A4, A11

Einträge (2): `autopilot.adoptSelection`, `autopilot.retry`. Einordnung je Eintrag: [Tabelle](../../architecture/research/einordnung/b-autopilot.md), Gruppe APS1. Nach E146 tragen die Operationen das Präfix `autopilots.*`, neben `autopilots.list`, `events`, `propose` und `withdraw` aus Pull Request #333; die Tabelle nennt noch `autopilot.*`. `autopilot.retry` steht in der Tabelle als offen (AP-F4); E118 hat `control` entschieden. `adoptSelection` ist nach Kommentar und Route eingeordnet, ohne Blick in den Dienst.

**Wartet auf:** Pull Request #333 in `main` (E143)

## Abnahmekriterien

- [ ] Jeder Eintrag der Gruppe ist eine Operation des Katalogs mit Wirkung, Stufe und Antwortform aus der Tabelle, oder er fällt auf die dort genannte Operation. Die Route des Fensters ruft denselben Handler durch das Tor; die CLI liefert gegen einen Kern ohne Fenster dasselbe Ergebnis.
  - Prüfung: standard · Test je Operation: ein Handler, Fenster und CLI, gleiche Antwort · manual
- [ ] Vor dem Bau ist je Eintrag am Dienst bestätigt, dass Einordnung und Stufe der Tabelle stimmen. Jede Abweichung steht mit Grund unter `## Comments`, und die Tabelle ist nachgeführt.
  - Prüfung: critical · Kommentar im Ticket; geänderte Zeilen der Tabelle im Diff · manual
- [ ] Jede Operation nimmt die Umgebung vom Aufrufer oder als Argument (agenten-zugriff/54), läuft ohne Fenster und berührt nur Daten dieses Ordners.
  - Prüfung: critical · Test im Zusammenbau ohne Fenster und mit zwei Ordnern · manual
- [ ] Jede Operation verlangt `control` im Ordner der Wirkung; ein Fehler antwortet mit einem geschlossenen Grund, und nichts bleibt halb geschrieben.
  - Prüfung: critical · Test je Art von Aufrufer; Test mit einem Abbruch mitten im Schreiben · manual
- [ ] `autopilot.retry` verlangt `control` (E118): Es startet genau ein benanntes Ticket, auch bei ausgeschaltetem oder angehaltenem Autopiloten, liefert die Kennung der Session und weigert sich mit einem geschlossenen Grund, wenn dort schon etwas läuft.
  - Prüfung: critical · Test mit dem Fake-Anbieter: aus, angehalten, belegt · manual
- [ ] Die Session aus `autopilot.retry` steht im Register des Kerns mit der Herkunft `automatic` und entsteht über denselben Weg wie die Starts des Autopiloten (30).
  - Prüfung: standard · Test: Eintrag im Register · manual
- [ ] `autopilot.adoptSelection` löscht die lokale Auswahl erst, nachdem jede `spec.md` geschrieben ist; scheitert ein Schreiben, bleibt die Auswahl erhalten.
  - Prüfung: critical · Test mit einem Abbruch beim Schreiben der zweiten Datei · manual

## Comments
