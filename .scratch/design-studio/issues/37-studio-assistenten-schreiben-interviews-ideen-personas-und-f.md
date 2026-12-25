# 37: Studio-Assistenten schreiben: Interviews, Ideen, Personas und Forschungsnotizen

**What to build:** Interviews speichern und führen, Ideen vorschlagen, erzeugen und recherchieren und Personas und Forschungsnotizen schreiben gehen über Fenster, CLI und MCP.

**Type:** task

**Blocked by:** agenten-zugriff/54, workflow-board/68, 34, 35, 36

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 9 · Entscheidungen 76, 116, 123, 127, 97, 107

**Anforderungen:** A2, A4, A6, A11

Einträge (11): `interviews.save`, `interviews.ask`, `ideation.proposals`, `ideation.generate`, `ideation.research`, `ideation.cancel`, `personas.local`, `personas.save`, `researchPool.create`, `researchPool.insight`, `researchPool.link`. Einordnung je Eintrag: [Tabelle](../../architecture/research/einordnung/c-studio.md), Gruppe ST-6. `ideation.start` (E123) und `interviews.cancel` (E127) entfallen und stehen darum nicht in der Liste. `interviews.save` trägt auch Zustand der Oberfläche (`unsent`).

## Abnahmekriterien

- [ ] Jeder Eintrag der Gruppe ist eine Operation des Katalogs mit Wirkung, Stufe und Antwortform aus der Tabelle, oder er fällt auf die dort genannte Operation. Die Route des Fensters ruft denselben Handler durch das Tor; die CLI liefert gegen einen Kern ohne Fenster dasselbe Ergebnis.
  - Prüfung: standard · Test je Operation: ein Handler, Fenster und CLI, gleiche Antwort · manual
- [ ] Vor dem Bau ist je Eintrag am Dienst bestätigt, dass Einordnung und Stufe der Tabelle stimmen. Jede Abweichung steht mit Grund unter `## Comments`, und die Tabelle ist nachgeführt.
  - Prüfung: critical · Kommentar im Ticket; geänderte Zeilen der Tabelle im Diff · manual
- [ ] Jede Operation nimmt die Umgebung vom Aufrufer oder als Argument (agenten-zugriff/54), läuft ohne Fenster und berührt nur Daten dieses Ordners.
  - Prüfung: critical · Test im Zusammenbau ohne Fenster und mit zwei Ordnern · manual
- [ ] Jede Operation verlangt `control` im Ordner der Wirkung; ein Fehler antwortet mit einem geschlossenen Grund, und nichts bleibt halb geschrieben.
  - Prüfung: critical · Test je Art von Aufrufer; Test mit einem Abbruch mitten im Schreiben · manual
- [ ] `interviews.ask`, `ideation.proposals`, `ideation.generate` und `ideation.research` führen aus und erteilen nicht (E123): Sie zeigen keinen Dialog und antworten ohne Erteilung aus 36 mit einem festen Grund.
  - Prüfung: critical · Test je Operation ohne und mit Erteilung; Test: ohne Erteilung startet kein Lauf zum Modell · manual
- [ ] `interviews.cancel` entfällt aus dem Vertrag (E127): Den Abbruch eines Laufs trägt der Harness. `ideation.cancel` gilt je Aufrufer (35).
  - Prüfung: standard · Kein Eintrag `interviews.cancel` im Vertrag; Test mit zwei Aufrufern · manual
- [ ] `personas.local` wird je Aktion eine Operation (E116): Setzen und Löschen des Entwurfs mit `control`; das Lesen baut 32.
  - Prüfung: standard · Test je Aktion · manual

## Comments
