# 84: Board: Anforderungen importieren

**What to build:** Ein Aufrufer öffnet eine Quelle für den Import von Anforderungen nach ihrem Pfad, rechnet Übersicht und Importplan und schreibt mit `control` Epics, Features und Tickets, ohne Fenster.

**Type:** task

**Blocked by:** agenten-zugriff/54, agenten-zugriff/38, 83, 76

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 4 · Entscheidungen 76, 116, 138, 146, 107

**Anforderungen:** A2, A4, A11

Einträge (4): `workflowImport.choose`, `workflowImport.survey`, `workflowImport.preview`, `workflowImport.run`. Einordnung je Eintrag: [Tabelle](../../architecture/research/einordnung/a-board-workflows.md), Gruppe B11. Präfix der Operationen: `board.*` (E146). Fensterprivat und in keiner Gruppe: `workflowImport.release`.

## Abnahmekriterien

- [ ] Jeder Eintrag der Gruppe ist eine Operation des Katalogs mit Wirkung, Stufe und Antwortform aus der Tabelle, oder er fällt auf die dort genannte Operation. Die Route des Fensters ruft denselben Handler durch das Tor; die CLI liefert gegen einen Kern ohne Fenster dasselbe Ergebnis.
  - Prüfung: standard · Test je Operation: ein Handler, Fenster und CLI, gleiche Antwort · manual
- [ ] Vor dem Bau ist je Eintrag am Dienst bestätigt, dass Einordnung und Stufe der Tabelle stimmen. Jede Abweichung steht mit Grund unter `## Comments`, und die Tabelle ist nachgeführt.
  - Prüfung: critical · Kommentar im Ticket; geänderte Zeilen der Tabelle im Diff · manual
- [ ] Jede Operation nimmt die Umgebung vom Aufrufer oder als Argument (agenten-zugriff/54), läuft ohne Fenster und berührt nur Daten dieses Ordners.
  - Prüfung: critical · Test im Zusammenbau ohne Fenster und mit zwei Ordnern · manual
- [ ] Lesende Operationen verlangen die Stufe der Tabelle, schreibende `control` im Ordner der Wirkung; ein Fehler antwortet mit einem geschlossenen Grund, und nichts bleibt halb geschrieben.
  - Prüfung: critical · Test je Art von Aufrufer und Stufe; Test mit einem Abbruch mitten im Schreiben · manual
- [ ] Was heute nur als Ereignis antwortet, antwortet als Ergebnis oder als Strom mit Momentaufnahme; ein Paar aus Beobachten und Abbestellen wird ein Strom.
  - Prüfung: standard · Test je betroffener Operation · manual
- [ ] `workflowImport.choose` wird geteilt: Der Ordnerdialog bleibt beim Fenster, eine lesende Operation öffnet die Quelle nach ihrem Pfad (76). `survey`, `preview` und `run` nehmen den Pfad statt eines Tokens; `workflowImport.release` bleibt beim Fenster.
  - Prüfung: standard · Test: gleiche Übersicht und gleicher Plan über Fenster und CLI · manual
- [ ] Einen Pfad außerhalb der Umgebung und ihrer Worktrees nimmt die Operation nur von `owner` an (die Antwort seines Dialogs, wie E138 für `files`); jeder andere Aufrufer bekommt einen geschlossenen Grund.
  - Prüfung: critical · Test je Art von Aufrufer mit einem Pfad außerhalb · manual
- [ ] `workflowImport.run` antwortet als Strom mit dem Fortschritt (heute `workflowImport.progress`) und endet mit dem Ergebnis. Je Umgebung läuft ein Import; ein zweiter bekommt `busy`.
  - Prüfung: critical · Test: Fortschritt im Strom, zweiter Start `busy`, Abbruch mitten im Lauf · manual

## Comments

- 2026-12-25 (Einordnung von #284): Kein neues Kriterium. `run` legt „Ohne Feature“ jetzt über `ensureWithoutFeature` an, denselben Weg wie ein Ticket ohne Feature; dass beide zugleich nur einen Ordner ergeben, prüft 72. Name und Text kommen in der Sprache der App, die der Handler ohne Fenster selbst kennen muss.
