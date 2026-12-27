---
stage: verify
references:
  - .scratch/app-rahmen/specs/seitenleiste.md
  - .scratch/app-rahmen/prototype/seitenleiste/README.md
---

# 71: Seitenleiste für Inbox und Workflows

**What to build:** Im Bereich Inbox zeigt die Seitenleiste die Einträge, getrennt in „Braucht dich“ und die übrigen; im Bereich Workflows die Workflows mit ihren laufenden Läufen darunter. Ein Klick öffnet den Eintrag im Hauptbereich.

**Type:** task

**Blocked by:** 66

**Status:** ready-for-agent

## Ausgangslage

Plan: [`specs/seitenleiste.md`](../specs/seitenleiste.md), Entscheidung 3; Clickdummy D: `inboxList`, `workflowsList`, `placeListRow` in [`clickdummy.html`](../prototype/seitenleiste/clickdummy.html). Stand nach 65 und 66:

- Inbox und Workflows zeigen seit 65 nur Kopfzeile und eine leere Seitenleiste.
- Inbox: die Zeilen liefert `stores/inbox.ts` (`rows`, `openCount`), was dich braucht `stores/inbox-attention.ts` (`items`, `visit(item)` öffnet die Seite Inbox mit diesem Eintrag). Die Seite liegt unter `components/agent-inbox/`; der Katalog hat „Alles erledigt“ und „n neu“ (`src/shared/i18n/de/inbox.ts`).
- Workflows: laufende Läufe in `stores/workflow-runs.ts` (`active`, je Lauf `definition.name` und Zustand); `SidebarViews.vue` zeigte bis 65 bis zu drei davon und öffnete sie mit `mainView.navigate({ type: 'workflows', run })`. Die Seite ist `components/workflows/WorkflowsView.vue`, die Liste der Workflows `WorkflowLibrary.vue`. Leerer Zustand: „Noch keine Workflows in diesem Projekt.“

## Was gebaut wird

1. **Inbox:** Abschnitt „Braucht dich“ (Überschrift als Statuswort in Amber) mit den Einträgen, die dich brauchen, dann die übrigen; je Zeile Absender und Betreff, rechts die Zeit. Klick oder Enter öffnet die Seite Inbox mit diesem Eintrag; der offene ist markiert. Ohne Einträge „Alles erledigt“.
2. **Workflows:** je Workflow eine Zeile mit Symbol und Name, darunter eingerückt seine laufenden Läufe mit „Läuft“ in Blau. Workflow öffnet die Seite Workflows mit ihm, Lauf öffnet den Lauf; der offene Lauf ist markiert. Ohne Workflows der leere Satz von heute.
3. **Beide:** Liste mit einem Tabstopp, Pfeile, Pos1, Ende, Enter; bündig bei 16 px; eigene Komponenten (etwa `SidebarInboxList.vue`, `SidebarWorkflowList.vue`).

## Abnahmekriterien

- [x] Inbox zeigt „Braucht dich“ zuerst, dann die übrigen; ein Klick öffnet die Seite mit diesem Eintrag; beantwortet rückt der Eintrag aus „Braucht dich“ (Unit-Test)
- [x] Workflows zeigt alle Workflows mit ihren laufenden Läufen; ein Klick öffnet Workflow oder Lauf, der offene Lauf trägt `aria-current` (Unit-Test)
- [x] Tastatur in beiden Listen: ein Tabstopp, Pfeile, Pos1, Ende, Enter; Statuswörter stehen als Wort, nie nur als Farbe (Unit-Test)
- [x] Leere Zustände mit den Sätzen aus dem Katalog; neue Wörter in de und en
- [x] E2E-Fall: Inbox im Ribbon wählen, Eintrag in der Seitenleiste öffnen (`tests/e2e/fake/support/inbox-fixture.mjs`)
- [x] `npm run check` und `npm run quality:change` grün

## Comments
- 2026-12-14: gebaut in Welle 4 auf `feature/app-rahmen-seitenleiste` (c6593e86f, ae4fdcb50, 2389a42d7), Prüfung am Ende. E2E 22e lokal grün; Workflow-Bibliothek lädt beim Sichtbarwerden neu (keine Änderungsereignisse).
- 2026-12-14: Prüfung des Ganzen auf `feature/app-rahmen-seitenleiste` (nach Zusammenführen der Basis `feature/native-agent-sessions`): CI 49323744454/49323750121 grün (Typprüfung, ESLint, Unit-Tests, fallow mit Abdeckung, E2E fake/real/sprache auf Windows und macOS); `npm run quality:change -- --base origin/feature/native-agent-sessions` ohne neuen Fund. Drei Reviews (Spezifikation, Zusammenspiel, Standards), P0/P1 behoben. Von Hand prüfen: Bildschirm gegen Clickdummy Variante D, schmales Fenster, Tastaturwege.
