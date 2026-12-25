# 31: Studio schreiben: Prototypen, Rückmeldungen und Aufträge

**What to build:** Prototypen anlegen, umbenennen, löschen und einer Session zuordnen, Rückmeldungen anlegen, ändern und löschen und Aufträge anlegen, zurückhalten und verwerfen gehen über Fenster, CLI und MCP.

**Type:** task

**Blocked by:** agenten-zugriff/54, workflow-board/68, 33

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 9 · Entscheidungen 76, 127, 129, 97, 107

**Anforderungen:** A2, A4, A11

Einträge (10): `studio.create`, `studio.rename`, `studio.remove`, `studio.assign`, `studioNotes.create`, `studioNotes.change`, `studioNotes.restore`, `studioNotes.remove`, `studioHandoffs.hold`, `studioHandoffs.discard`. Einordnung je Eintrag: [Tabelle](../../architecture/research/einordnung/c-studio.md), Gruppe ST-3. `studio.rename` bleibt Operation, obwohl die Oberfläche es nicht anbietet (E127). „Auftrag anlegen“ stammt aus `studioHandoffs.send` und `apply`; die beiden Einträge stehen bei 39.

## Abnahmekriterien

- [ ] Jeder Eintrag der Gruppe ist eine Operation des Katalogs mit Wirkung, Stufe und Antwortform aus der Tabelle, oder er fällt auf die dort genannte Operation. Die Route des Fensters ruft denselben Handler durch das Tor; die CLI liefert gegen einen Kern ohne Fenster dasselbe Ergebnis.
  - Prüfung: standard · Test je Operation: ein Handler, Fenster und CLI, gleiche Antwort · manual
- [ ] Vor dem Bau ist je Eintrag am Dienst bestätigt, dass Einordnung und Stufe der Tabelle stimmen. Jede Abweichung steht mit Grund unter `## Comments`, und die Tabelle ist nachgeführt.
  - Prüfung: critical · Kommentar im Ticket; geänderte Zeilen der Tabelle im Diff · manual
- [ ] Jede Operation nimmt die Umgebung vom Aufrufer oder als Argument (agenten-zugriff/54), läuft ohne Fenster und berührt nur Daten dieses Ordners.
  - Prüfung: critical · Test im Zusammenbau ohne Fenster und mit zwei Ordnern · manual
- [ ] Jede Operation verlangt `control` im Ordner der Wirkung; ein Fehler antwortet mit einem geschlossenen Grund, und nichts bleibt halb geschrieben.
  - Prüfung: critical · Test je Art von Aufrufer; Test mit einem Abbruch mitten im Schreiben · manual
- [ ] „Auftrag anlegen“ ist eine eigene Operation mit `control`, getrennt vom Zustellen (E127): Sie schreibt die Auftragsdatei im Arbeitsordner und den Eintrag im Journal und tippt nichts in ein Terminal.
  - Prüfung: critical · Test je Art von Aufrufer; Test: Nach dem Anlegen ist kein Terminal beschrieben · manual
- [ ] `studioNotes.create` nimmt `captureId` nur vom Fenster, weil die Aufnahme aus `browser.capture` fensterprivat ist (E129); ein anderer Aufrufer legt eine Rückmeldung ohne Aufnahme an.
  - Prüfung: standard · Test: `captureId` von einem `external`-Aufrufer antwortet mit einem geschlossenen Grund · manual
- [ ] `studio.remove` und `studioNotes.change` schreiben nur gegen den gelesenen Stand; `studio.create` antwortet bei vergebener Kennung mit `exists`.
  - Prüfung: standard · Test je Grund · manual

## Comments
