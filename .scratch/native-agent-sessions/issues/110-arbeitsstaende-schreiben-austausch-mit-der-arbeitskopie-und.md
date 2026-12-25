# 110: Arbeitsstände schreiben: Austausch mit der Arbeitskopie und endgültiges Löschen

**What to build:** Ein Aufrufer mit `control` schreibt die bestätigte Austauschfassung in die Arbeitskopie, übernimmt eine bestätigte Vorschau in den Stand und löscht einen Stand endgültig.

**Type:** task

**Blocked by:** agenten-zugriff/54, workflow-board/68, 109, agenten-zugriff/40

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 9 · Entscheidungen 76, 120, 146, 97, 107

**Anforderungen:** A2, A4, A11

Einträge (3): `workContextExchange.write`, `workContextExchange.importApply`, `workContextDeletion.remove`. Einordnung je Eintrag: [Tabelle](../../architecture/research/einordnung/b-arbeitsstaende.md), Gruppe WS4. Die Erhebung ordnet die Einträge nach Name, Kommentar und Route ein, nicht nach dem Dienst `src/main/work-contexts/`; das Kriterium „am Dienst bestätigt“ trägt hier die ganze Einordnung. Die Erhebung empfiehlt, `workContextDeletion.remove` im Katalog als zerstörend zu kennzeichnen. Das Merkmal führt sessions/90 ein (E114); steht es beim Bau am Katalog, setzt dieses Ticket es.

## Abnahmekriterien

- [ ] Jeder Eintrag der Gruppe ist eine Operation des Katalogs mit Wirkung, Stufe und Antwortform aus der Tabelle, oder er fällt auf die dort genannte Operation. Die Route des Fensters ruft denselben Handler durch das Tor; die CLI liefert gegen einen Kern ohne Fenster dasselbe Ergebnis.
  - Prüfung: standard · Test je Operation: ein Handler, Fenster und CLI, gleiche Antwort · manual
- [ ] Vor dem Bau ist je Eintrag am Dienst bestätigt, dass Einordnung und Stufe der Tabelle stimmen. Jede Abweichung steht mit Grund unter `## Comments`, und die Tabelle ist nachgeführt.
  - Prüfung: critical · Kommentar im Ticket; geänderte Zeilen der Tabelle im Diff · manual
- [ ] Jede Operation nimmt die Umgebung vom Aufrufer oder als Argument (agenten-zugriff/54), läuft ohne Fenster und berührt nur Daten dieses Ordners.
  - Prüfung: critical · Test im Zusammenbau ohne Fenster und mit zwei Ordnern · manual
- [ ] Jede Operation verlangt `control` im Ordner der Wirkung; ein Fehler antwortet mit einem geschlossenen Grund, und nichts bleibt halb geschrieben.
  - Prüfung: critical · Test je Art von Aufrufer; Test mit einem Abbruch mitten im Schreiben · manual
- [ ] Ein `minimap-agent` wird von jeder Operation der Gruppe mit einem geschlossenen Grund abgewiesen (106, E120); `external` handelt als Nutzer mit seiner Stufe.
  - Prüfung: critical · Test je Operation mit `minimap-agent` und mit `external` · manual
- [ ] `workContextExchange.write` und `workContextExchange.importApply` führen genau die gesehene Vorschau aus: `expect` ist Pflichtargument, `control` genügt (E120). Weicht der Stand von der Vorschau ab, antworten sie mit einem geschlossenen Grund und schreiben nichts.
  - Prüfung: critical · Test mit veralteter Vorschau · manual
- [ ] `workContextDeletion.remove` löscht endgültig: `scope` bindet an den gesehenen Umfang, sonst antwortet sie mit `stale`, und nichts ist gelöscht. Nach einem Abbruch mitten im Löschen ist der Stand ganz da oder ganz weg.
  - Prüfung: critical · Test mit veraltetem Umfang; Test mit einem Abbruch mitten im Löschen · manual

## Comments
