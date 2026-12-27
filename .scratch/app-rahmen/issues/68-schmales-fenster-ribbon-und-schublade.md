---
stage: verify
references:
  - .scratch/app-rahmen/specs/seitenleiste.md
  - .scratch/app-rahmen/prototype/seitenleiste/README.md
---

# 68: Schmales Fenster: Ribbon bleibt, Seitenleiste als Schublade

**What to build:** Unter 760 px bleibt das Ribbon eingeklappt stehen, und die Seitenleiste wird zur Schublade über dem Hauptbereich: Ein Bereich öffnet sie, der gewählte schließt sie, Escape schließt sie und gibt den Fokus an das Ribbon zurück.

**Type:** task

**Blocked by:** 65

**Status:** ready-for-agent

## Ausgangslage

Plan: [`specs/seitenleiste.md`](../specs/seitenleiste.md), Entscheidungen 1 und 4; README des Clickdummys, „Zum Durchklicken“ 7. Stand nach 65:

- Die Schublade regeln `stores/drawer.ts` (`narrow`, `open`, `visible`, `focusToggle`, `close({ focusWorkspace })`) und `composables/use-sidebar-drawer.ts` (`matchMedia('(max-width: 760px)')`, `toggleSidebar`, Escape über `useWindowKey` im Erfassen, Fokus beim Schließen an den Knopf der Titelzeile über `drawer.focusToggle()`).
- Den Knopf trägt die Titelzeile (`TitleBar.vue`, `sidebar-toggle`, `aria-expanded`); bei offener Schublade ist der Hauptbereich `inert` (`EnvironmentView.vue`, `drawerBlocksWorkspace`), ein Klick auf den Hintergrund (`sidebar-scrim`) schließt.
- Im schmalen Fenster ist `EnvironmentView.vue` einspaltig (`grid-template-areas: 'workspace' 'status'`), die Seitenleiste liegt als Schublade darüber (`--drawer-width`).
- Bisher geht der Fokus beim Öffnen in den Baum des offenen Reiters (`focusCurrent`) und beim Schließen mit Escape an den Knopf der Titelzeile.

## Was gebaut wird

- Unter 760 px steht das Ribbon immer eingeklappt (44 px) links neben dem Hauptbereich; der Knopf zum Ausklappen fehlt dort, die gemerkte Einstellung bleibt unberührt.
- Ein Klick auf einen anderen Bereich öffnet die Schublade mit seinem Inhalt (und seine Seite darunter), ein Klick auf den gewählten schließt sie oder öffnet sie wieder.
- Escape und ein Klick auf den Hintergrund schließen die Schublade; der Fokus geht auf den gewählten Bereich im Ribbon, wenn sie über das Ribbon geöffnet wurde, sonst wie heute an den Knopf der Titelzeile.
- Der Knopf der Seitenleiste in der Titelzeile bleibt und öffnet die Schublade mit dem gewählten Bereich.
- Die Schublade liegt rechts vom Ribbon, das Ribbon bleibt bedienbar und nicht `inert`.
- Wird das Fenster breit, schließt die Schublade wie heute, und die Seitenleiste steht wieder als Spalte.

## Abnahmekriterien

- [x] Unter 760 px steht das Ribbon eingeklappt, auch wenn es breit ausgeklappt gemerkt ist; der Knopf zum Ausklappen fehlt (Unit-Test)
- [x] Bereich klicken öffnet die Schublade mit dem Inhalt dieses Bereichs; den gewählten Bereich klicken schließt sie (Unit-Test in `EnvironmentView.drawer.test.ts` oder neuem Test)
- [x] Escape schließt die Schublade, der Fokus steht danach auf dem gewählten Bereich im Ribbon; über den Knopf der Titelzeile geöffnet geht er wie heute an den Knopf (Unit-Test)
- [x] Bei offener Schublade ist der Hauptbereich `inert`, das Ribbon nicht (Unit-Test)
- [x] E2E-Fall im schmalen Fenster: Bereich öffnen, Eintrag öffnen, Escape, Fokus am Ribbon
- [x] `npm run check` und `npm run quality:change` grün

## Comments
- 2026-12-14: gebaut in Welle 3 auf `feature/app-rahmen-seitenleiste` (e39d04460, 2bb8eaebb, 9f2a6b46b), Prüfung am Ende. Fokus bleibt beim Öffnen am Ribbon-Knopf (Ticket und Clickdummy D).
- 2026-12-14: Prüfung des Ganzen auf `feature/app-rahmen-seitenleiste` (nach Zusammenführen der Basis `feature/native-agent-sessions`): CI 49323744454/49323750121 grün (Typprüfung, ESLint, Unit-Tests, fallow mit Abdeckung, E2E fake/real/sprache auf Windows und macOS); `npm run quality:change -- --base origin/feature/native-agent-sessions` ohne neuen Fund. Drei Reviews (Spezifikation, Zusammenspiel, Standards), P0/P1 behoben. Von Hand prüfen: Bildschirm gegen Clickdummy Variante D, schmales Fenster, Tastaturwege.
