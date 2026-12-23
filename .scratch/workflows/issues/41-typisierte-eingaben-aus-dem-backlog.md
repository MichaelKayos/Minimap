# 41: Typisierte Eingaben aus dem Backlog

**What to build:** Ein Workflow erklärt seine Eingaben (Ticket, Feature, Bereich, Branch, Text); der Editor schlägt sie aus allen Platzhaltern `{{…}}` vor. Der Start bietet für Ticket, Feature und Bereich eine Auswahl über `.scratch/` und verweigert ungebundene Platzhalter; der Lauftitel trägt die Eingabe.

**Type:** task

**Status:** needs-triage

Plan: [Review Projekt-Skills](../prototype/workflows/review-projekt-skills.md#editor-bedarf) · E5 · Befunde F4 · Einstieg `src/shared/workflows/bindings.ts`, `monitor/RunStartDialog.vue`, Lesen des Backlogs über den bestehenden Workflow-Board-Vertrag

## Abnahmekriterien

- [ ] Der Editor listet jeden Platzhalter ohne erklärte Eingabe als Befund mit „Als Eingabe anlegen“.
  - Prüfung: standard · Unit-Test der Ableitung, Komponententest · manual
- [ ] Eingaben haben einen Typ aus einer geschlossenen Menge; Ticket, Feature und Bereich werden im Start aus den Ordnern unter `.scratch/` gewählt.
  - Prüfung: standard · Komponententest mit Beispiel-Backlog · manual
- [ ] Der Start ist gesperrt, solange eine Pflichteingabe fehlt, und nennt sie.
  - Prüfung: standard · Komponententest · manual
- [ ] Der Lauf heißt „<Workflow> · <Eingabe>“ (etwa „Ticket umsetzen · workflows/31“) in Monitor, Verlauf und Seitenleiste.
  - Prüfung: standard · Komponententest · manual

## Comments

20.12.2026 · Aus dem Review der Projekt-Skills im Workflow-Clickdummy (Editor-Bedarf E5). Offen vor dem Bau: Ob Mehrfachauswahl (Liste von Tickets) hier oder mit 39 kommt. Prüftiefen sind Vorschläge.
