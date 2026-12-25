# 22: Anbieter und Kosten schreiben: gewählter Anbieter und Summen fürs Projekt

**What to build:** Ein Aufrufer mit `control` merkt den zuletzt gewählten Anbieter eines Ordners und schreibt die Summen dieses Rechners ins Projekt.

**Type:** task

**Blocked by:** agenten-zugriff/54, workflow-board/68, 24

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 9 · Entscheidungen 76, 119, 97, 107

**Anforderungen:** A2, A4, A11

Einträge (2): `providers.remember`, `costs.saveTeamSnapshot`. Einordnung je Eintrag: [Tabelle](../../architecture/research/einordnung/b-anbieter-kosten.md), Gruppe PS1. Abweichend von der Tabelle stehen `costs.setPrices` und `costs.renameMachine` nicht hier: Nach E119 sind sie nur für den Menschen (25). Der fachliche Teil von `costs.exportCsv` kommt nicht dazu (E119). `costs.saveTeamSnapshot` ist nur nach Name, Schema und Route eingeordnet.

## Abnahmekriterien

- [ ] Jeder Eintrag der Gruppe ist eine Operation des Katalogs mit Wirkung, Stufe und Antwortform aus der Tabelle, oder er fällt auf die dort genannte Operation. Die Route des Fensters ruft denselben Handler durch das Tor; die CLI liefert gegen einen Kern ohne Fenster dasselbe Ergebnis.
  - Prüfung: standard · Test je Operation: ein Handler, Fenster und CLI, gleiche Antwort · manual
- [ ] Vor dem Bau ist je Eintrag am Dienst bestätigt, dass Einordnung und Stufe der Tabelle stimmen. Jede Abweichung steht mit Grund unter `## Comments`, und die Tabelle ist nachgeführt.
  - Prüfung: critical · Kommentar im Ticket; geänderte Zeilen der Tabelle im Diff · manual
- [ ] Jede Operation nimmt die Umgebung vom Aufrufer oder als Argument (agenten-zugriff/54), läuft ohne Fenster und berührt nur Daten dieses Ordners.
  - Prüfung: critical · Test im Zusammenbau ohne Fenster und mit zwei Ordnern · manual
- [ ] Jede Operation verlangt `control` im Ordner der Wirkung; ein Fehler antwortet mit einem geschlossenen Grund, und nichts bleibt halb geschrieben.
  - Prüfung: critical · Test je Art von Aufrufer; Test mit einem Abbruch mitten im Schreiben · manual
- [ ] `providers.remember` merkt den zuletzt gewählten Anbieter nur für den Ordner des Aufrufers; Vorgaben, Standardkonto und Richtlinie ändert es nicht.
  - Prüfung: critical · Test: Vorgaben und Richtlinie vor und nach dem Aufruf gleich; zweiter Ordner unberührt · manual
- [ ] `costs.saveTeamSnapshot` schreibt `.minimap/usage/<Bezeichnung>.json` nur auf einen ausdrücklichen Aufruf; kein Weg im Hintergrund ruft die Operation.
  - Prüfung: standard · Test: ohne Aufruf entsteht keine Datei · manual

## Comments
