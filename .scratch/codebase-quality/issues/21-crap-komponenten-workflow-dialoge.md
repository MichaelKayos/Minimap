# 21: CRAP: Komponententests für Workflow-Dialoge und Vorlagen

**What to build:** Die 16 Funktionen in den Dialogen des Workflow-Boards (Konfiguration, Vorlagen, neues/bearbeitetes Feature, neues Ticket) mit CRAP ab 30 sind von Tests abgedeckt, sodass fallow sie nicht mehr meldet.

**Type:** task

**Blocked by:** 40

**Status:** ready-for-agent

## Abnahmekriterien

- [ ] `src/renderer/src/components/workflow/ConfigTemplatesTab.vue` `canSave` (Zeile 94; zyklomatisch 6, kognitiv 2, Abdeckung 0 %, CRAP 42): CRAP unter 30, also kein fallow-Befund mehr (braucht mehr als 13 % Abdeckung).
- [ ] `src/renderer/src/components/workflow/ConfigTemplatesTab.vue` `request` (Zeile 138; zyklomatisch 5, kognitiv 4, Abdeckung 0 %, CRAP 30): CRAP unter 30, also kein fallow-Befund mehr (braucht mehr als 0 % Abdeckung).
- [ ] `src/renderer/src/components/workflow/ConfigTemplatesTab.vue` `reasonOf` (Zeile 221; zyklomatisch 5, kognitiv 1, Abdeckung 0 %, CRAP 30): CRAP unter 30, also kein fallow-Befund mehr (braucht mehr als 0 % Abdeckung).
- [ ] `src/renderer/src/components/workflow/ConfigTemplatesTab.vue` `save` (Zeile 236; zyklomatisch 12, kognitiv 12, Abdeckung 0 %, CRAP 156): CRAP unter 30, also kein fallow-Befund mehr (braucht mehr als 50 % Abdeckung).
- [ ] `src/renderer/src/components/workflow/ConfigTemplatesTab.vue` `remove` (Zeile 314; zyklomatisch 7, kognitiv 5, Abdeckung 0 %, CRAP 56): CRAP unter 30, also kein fallow-Befund mehr (braucht mehr als 23 % Abdeckung).
- [ ] `src/renderer/src/components/workflow/EditFeatureDialog.vue` `revive` (Zeile 53; zyklomatisch 5, kognitiv 5, Abdeckung 0 %, CRAP 30): CRAP unter 30, also kein fallow-Befund mehr (braucht mehr als 0 % Abdeckung).
- [ ] `src/renderer/src/components/workflow/EditFeatureDialog.vue` `save` (Zeile 67; zyklomatisch 9, kognitiv 7, Abdeckung 0 %, CRAP 90): CRAP unter 30, also kein fallow-Befund mehr (braucht mehr als 37 % Abdeckung).
- [ ] `src/renderer/src/components/workflow/NewFeatureDialog.vue` `describe` (Zeile 82; zyklomatisch 5, kognitiv 7, Abdeckung 0 %, CRAP 30): CRAP unter 30, also kein fallow-Befund mehr (braucht mehr als 0 % Abdeckung).
- [ ] `src/renderer/src/components/workflow/NewFeatureDialog.vue` `create` (Zeile 96; zyklomatisch 10, kognitiv 7, Abdeckung 0 %, CRAP 110): CRAP unter 30, also kein fallow-Befund mehr (braucht mehr als 42 % Abdeckung).
- [ ] `src/renderer/src/components/workflow/NewTicketDialog.vue` `create` (Zeile 100; zyklomatisch 9, kognitiv 8, Abdeckung 0 %, CRAP 90): CRAP unter 30, also kein fallow-Befund mehr (braucht mehr als 37 % Abdeckung).
- [ ] `src/renderer/src/components/workflow/NewTicketImages.vue` `add` (Zeile 43; zyklomatisch 8, kognitiv 9, Abdeckung 0 %, CRAP 72): CRAP unter 30, also kein fallow-Befund mehr (braucht mehr als 30 % Abdeckung).
- [ ] `src/renderer/src/components/workflow/NewTicketImages.vue` `paste` (Zeile 77; zyklomatisch 5, kognitiv 3, Abdeckung 0 %, CRAP 30): CRAP unter 30, also kein fallow-Befund mehr (braucht mehr als 0 % Abdeckung).
- [ ] `src/renderer/src/components/workflow/NewTicketImages.vue` `drop` (Zeile 101; zyklomatisch 5, kognitiv 3, Abdeckung 0 %, CRAP 30): CRAP unter 30, also kein fallow-Befund mehr (braucht mehr als 0 % Abdeckung).
- [ ] `src/renderer/src/components/workflow/WorkflowConfigDialog.vue` Pfeilfunktion `watch(() => workflow.config, …)` (Zeile 68; zyklomatisch 6, kognitiv 4, Abdeckung 0 %, CRAP 42): CRAP unter 30, also kein fallow-Befund mehr (braucht mehr als 13 % Abdeckung).
- [ ] `src/renderer/src/components/workflow/WorkflowConfigDialog.vue` `tabKey` (Zeile 107; zyklomatisch 9, kognitiv 9, Abdeckung 0 %, CRAP 90): CRAP unter 30, also kein fallow-Befund mehr (braucht mehr als 37 % Abdeckung).
- [ ] `src/renderer/src/components/workflow/WorkflowConfigDialog.vue` `save` (Zeile 207; zyklomatisch 10, kognitiv 8, Abdeckung 0 %, CRAP 110): CRAP unter 30, also kein fallow-Befund mehr (braucht mehr als 42 % Abdeckung).
- [ ] Die Komponententests nutzen Vue Test Utils mit `mountWithApp()` aus Ticket 40; ein SSR-Render über `render.testutil.ts` reicht nicht, weil er Handler und alles nach `onMounted` nicht erreicht.
- [ ] Verhalten unverändert: vorhandene Tests grün. Wo eine Funktion zum Testen zerlegt wird (Logik in eine `.ts`-Datei ziehen), bleibt ihr Verhalten gleich.
- [ ] Keine `fallow-ignore`-Kommentare und keine Ausnahmen in `.fallowrc.jsonc`.
- [ ] `npm run check` grün.

## Comments

Aus der Sichtung in Ticket 17 (`../research/fallow/crap-sichtung-2026-12-08.md`), Stand 1142c4c, Bereich Workflow-Board. Einordnung nach der Regel in 17: keine dieser Funktionen liegt über zyklomatisch 20 oder kognitiv 15, darum „Test ergänzen“.

Messen: `npm test` (schreibt `coverage/coverage-final.json`), dann `npm run quality -- health`. fallow meldet ab CRAP 30,0 (einschließlich); CRAP = CC² · (1 − Abdeckung)³ + CC. Bei 0 % ergibt zyklomatisch 5 genau 30, darum heißt das Ziel „unter 30“ statt „≤ 30“. Zeilen gelten für den Stand oben und können wandern.

Wartet auf Ticket 40 (Vue Test Utils, DOM-Umgebung, Fake-API). Seit Ticket 13 (Nachtrag) misst die Coverage auch `.vue`-Dateien.

Überschneidet sich mit Ticket 48: Tests, die dort entstehen, zählen hier mit, und umgekehrt.
