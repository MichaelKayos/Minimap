# 37: Lesbare Knoten bei Einpassung und Schrittliste

**What to build:** Ein Workflow ist bei eingepasster Ansicht lesbar: jeder Knoten zeigt Typmarke, einen zweizeiligen Namen und eine dritte Zeile mit Rolle · Skill oder dem Kopf des Befehls; Bedingungen an Kanten stehen immer da. Neben der Arbeitsfläche gibt es eine Schrittliste als zweite Ansicht derselben Definition, für schmale Fenster und Screenreader.

**Type:** task

**Status:** needs-triage

Plan: [Review Projekt-Skills](../prototype/workflows/review-projekt-skills.md#editor-bedarf) · E1 · Befunde F1, F12, F14, F21 · Einstieg `src/renderer/src/components/workflows/WorkflowShape.vue`, `WorkflowSequence.vue`, `WorkflowCanvas.vue`

## Abnahmekriterien

- [ ] Bei Einpassung zeigt jeder Knoten Typmarke und Namen; ein Name bricht auf zwei Zeilen um, bevor er gekürzt wird; nie steht ein Name ohne Typ.
  - Prüfung: standard · Komponententest mit Knoten langer Namen bei Zoom 0,5 und 1 · manual
- [ ] Agent- und Promptknoten zeigen Rolle · Skill, Serviceknoten den Kopf des Befehls, Aufrufknoten das Ziel (sobald 38 da ist), sonst nichts.
  - Prüfung: standard · Komponententest je Knotenart · manual
- [ ] Bedingungen an Kanten sind bei jeder Zoomstufe ab Einpassung sichtbar und nie kleiner als 12 px.
  - Prüfung: standard · Komponententest der Kante bei Zoom 0,5 · manual
- [ ] Die Einpassung rechnet ohne die Breite des Inspektors, wenn der Workflow sonst unter 0,6 fiele; unter 900 px ist der Inspektor beim Öffnen zu.
  - Prüfung: review · `npm run live` bei 1280, 1030 und 700 px mit einem Workflow aus 12 Knoten · manual
- [ ] Eine Schrittliste zeigt die Schritte in Flussreihenfolge mit Typ, Name, Rolle oder Befehl und den ausgehenden Wegen samt Bedingung; Auswahl in der Liste wählt den Knoten auf der Fläche und umgekehrt.
  - Prüfung: standard · Komponententest mit Verzweigung und Schleife · manual

## Comments

20.12.2026 · Aus dem Review der Projekt-Skills im Workflow-Clickdummy (Editor-Bedarf E1). Offen vor dem Bau: Ob die Schrittliste die Grundansicht unter einer Breite wird oder nur umschaltbar ist (Review, Frage 1). Prüftiefen sind Vorschläge.
