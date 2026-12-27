---
stage: verify
references:
  - .scratch/app-rahmen/specs/einstellungen-neu.md
  - .scratch/app-rahmen/prototype/einstellungen-neu/README.md
---

# 90: Einstellungen: Workflow-Editor auf der Seite

**What to build:** Gruppe Workflow mit „Board“ (Pfad im Ordner, Spalten, Status-Zuordnung, Session-Start, Worktrees) und „Vorlagen“ (Liste und Entwurf, in der Breite des alten Dialogs). Sofort gespeichert: Board nach der Frist und beim Verlassen, der Pfad beim Verlassen seines Feldes oder mit Enter; eine geänderte Vorlage aus einer Datei schreibt in ihre Datei, eine eingebaute wird zur eigenen Datei (bei der ersten mit der bestehenden Frage nach den übrigen Vorgaben). Der Dialog „Workflow konfigurieren“ entfällt, seine Einstiege führen zum Abschnitt.

**Type:** task

**Blocked by:** 84, 89

**Status:** ready-for-agent

## Ausgangslage

Plan: Entscheidungen 4, 8, 11. Entwürfe: `AbschnittWorkflow.vue`, `AbschnittVorlagen.vue` (betten die Teile des Dialogs ein: `ConfigColumnList`, `ConfigMappingSection`, `ConfigSessionSection`, `ConfigWorktreeSection`, `ConfigTemplatesTab`; Zustand über `use-config-draft.ts`, `use-template-drafts.ts`). Erklärende Tooltips und Hinweissätze der Teile entfallen.

**Gemeinsame Dateien gehören 84:** Register, Filterindex, gemeinsames CSS und Katalog der Seite nur ergänzen, nicht umbauen; die eigene Abschnittskomponente als neue Datei, in der Zuordnung nur die eigene Zeile tauschen. Baut auf 89 auf. Löscht `SettingsFolder.vue`, `composables/use-settings-links.ts` und `WorkflowConfigDialog.vue` samt Weg über `workflowDialogs` `config`.

## Abnahmekriterien

- [x] Workflow › Board bearbeitet Pfad, Spalten, Zuordnung, Session-Start und Worktrees; eine gültige Änderung schreibt nach der Frist und beim Verlassen; der Pfad schreibt nicht bei Tipp-Pausen (Unit-Tests)
- [x] Ein Konflikt mit einer außen geänderten Konfiguration zeigt die bestehende Wahl (neu laden oder behalten) auf der Seite (Unit-Test)
- [x] Workflow › Vorlagen: eine geänderte Vorlage aus einer Datei schreibt nach der Frist; eine eingebaute wird zur eigenen Datei, bei der ersten mit der bestehenden Frage (Unit-Test)
- [x] Der Dialog „Workflow konfigurieren“ ist entfernt; „Workflow konfigurieren“ im Feature Backlog und im Befehlsregister öffnet Workflow › Board (Unit-Test, bestehende E2E angepasst)
- [x] Keine erklärenden Tooltips oder Sätze; „Ordner gefunden“ nicht unter 12 px
- [x] Texte aus dem Katalog de und en
- [x] `npm run check:fast`, betroffene E2E und `npm run quality:change` grün; CI grün

## Comments

- 2026-12-19: Gebaut in Welle 2, Prüfung am Ende. Commits bd61b1696, f21231bf0, 93c20108a, daf38d1cf, 2e9f7fd12, 3d9f43077, 60a03f2a7, 6d428442a (Merge b9cee0c85). Abweichungen: Einen Befehl „Workflow konfigurieren“ im Register gibt es nicht, nur der Knopf im Feature Backlog führt zur Seite. Verlassen bei offener Frage nach den Vorgaben antwortet „Ja, mit anlegen“ (zur Bestätigung beim Produktverantwortlichen). Plugin-Slot `folderSettings` bleibt ohne Anzeige.
- 2026-12-19: Entscheidung des Produktverantwortlichen (Plan, Entscheidung 18): Verlassen bei offener Frage nach den Vorgaben speichert nur diese Vorlage („Nein“), nicht mehr „Ja, mit anlegen“. Nach „Abbrechen“ speichert das Verlassen nichts und legt keine Vorgaben an. Umgesetzt im Review-Fix (`use-template-autosave.ts`).

- 2026-12-19: CI grün auf 368087cbf (PR #121, alle Jobs). Review (Spec, Integration, Standards) ohne P0; P1 und P2 behoben. Offen von Hand: nichts außer Sichtprüfung der Seite.
