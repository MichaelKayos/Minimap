# 47: Workflow-Board und Ticket-Details als Komponenten prüfen

**What to build:** Board, Liste, Ticket-Details, Statusmenü, Archiv und Einstellen von Features haben Komponententests mit Fake-API; vom Workflow-Block bleibt der gekürzte Board-Smoke mit den beiden README-Bildern.

**Type:** task

**Blocked by:** 40, 46

**Status:** needs-triage

## Abnahmekriterien

- [ ] `components/workflow/WorkflowBoard.test.ts`: Zähler, Suche, „Nur offene“, Liste und Board, Archiv-Schalter nur mit Archivierten, „Eingestellte zeigen“, Alt+Pfeil verschiebt mit Hinweis „Rückgängig“, Liste ohne Bauen-Spalte in der Auswahl (1015, 1461, 1571).
- [ ] `TicketDetails.test.ts` und `TicketReferences.test.ts`: Spaltenwahl, Fehlerhinweis „Speichern gescheitert“, Referenzen (fehlt, außerhalb), Konflikt „Auf neuem Stand anwenden“, Schließen nur mit Kriterien, „Wieder öffnen“, keine Spaltenwahl bei ungeklärten Tickets (1015, 1571).
- [ ] `TicketStatusMenu.test.ts`: fünf `menuitemradio`, `aria-checked`, die Auswahl ruft `api.workflow.setStatus` (2166).
- [ ] `SunsetFeatureDialog.test.ts`, `EditFeatureDialog.test.ts`: Rückfragen, Esc lässt das Ticket, schreibgeschützte Details (1461).
- [ ] `ConfigSourceLine.test.ts` („Liegt im Repository“, Fehler) (1785).
- [ ] `NewTicketImages.test.ts`, `TicketImageView.test.ts`: Miniaturen, Entfernen, Alt-Texte, Klick öffnet die Vorschau (2120).
- [ ] `menu-template.test.ts` kennt „Gehe zu → Features“ (1571).
- [ ] E2E: 1461, 1571, 1785, 2120, 2166 entfernt; 1015 gekürzt auf Features → Board → Details → Spalte schreibt die Datei → Referenz ziehen, mit `workflow-features.png` und `workflow-ticket.png` (Ticket 56).
- [ ] `npm run check` grün.

## Comments

Aus `../research/tests/e2e-zu-unit-2026-12-08.md`. Das Layout der Liste (keine seitliche Rolle, Aktionszeile einzeilig, 640 px) bleibt im gekürzten 1015. Ticket 14 (Komplexität Workflow-Board) zerlegt dieselben Komponenten; die Tests hier vor oder mit dem Zerlegen schreiben.
