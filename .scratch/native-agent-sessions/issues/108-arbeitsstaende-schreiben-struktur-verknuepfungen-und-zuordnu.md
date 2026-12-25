# 108: Arbeitsstände schreiben: Struktur, Verknüpfungen und Zuordnungen

**What to build:** Ein Aufrufer mit `control` ordnet die Abschnitte eines Stands, verknüpft ihn mit Artefakten des Projekts und ordnet ihn einer Arbeitskopie zu.

**Type:** task

**Blocked by:** agenten-zugriff/54, workflow-board/68, 105

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 9 · Entscheidungen 76, 120, 146, 97, 107

**Anforderungen:** A2, A4, A11

Einträge (8): `workContexts.setSection`, `workContexts.moveSection`, `workContexts.addSection`, `workContexts.link`, `workContexts.unlink`, `workContexts.confirmLink`, `workContexts.assign`, `workContexts.unassign`. Einordnung je Eintrag: [Tabelle](../../architecture/research/einordnung/b-arbeitsstaende.md), Gruppe WS2. Die Erhebung ordnet die Einträge nach Name, Kommentar und Route ein, nicht nach dem Dienst `src/main/work-contexts/`; das Kriterium „am Dienst bestätigt“ trägt hier die ganze Einordnung.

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
- [ ] `workContexts.setSection` ändert Name, Sichtbarkeit und Grundkontext, nie Inhalt, Art oder Rechte eines Abschnitts; `workContexts.addSection` legt einen Abschnitt privat und ohne Automatik an. Rechte setzt nur 111.
  - Prüfung: critical · Test: Rechte vor und nach jeder Operation gleich · manual
- [ ] Verknüpfen, Lösen, Übernehmen und Zuordnen nehmen die Arbeitskopie als Argument, nicht aus einem Fenster.
  - Prüfung: standard · Test ohne Fenster mit zwei Arbeitskopien · manual

## Comments
