# 26: Speicherfehler und Eingabehinweise sehen gleich aus

**Früher:** `ai-workflow/26`

**What to build:** In den Ticket-Details haben ein gescheitertes Speichern und ein harmloser Eingabehinweis wie „nicht in diesem Ordner“ dieselbe Amber-Farbe, weil beide nur `error: true` kennen.

**Type:** bug

**Status:** resolved

## Was passiert

In den Ticket-Details haben ein gescheitertes Speichern und ein harmloser Eingabehinweis wie „nicht in diesem Ordner“ dieselbe Amber-Farbe, weil beide nur `error: true` kennen.

## Was passieren sollte

Ein echter Fehler (Speichern gescheitert, Konflikt mit Änderung von außen, gescheiterte Verknüpfung) ist auf einen Blick von einem Hinweis zur Eingabe (Pfad außerhalb, nicht unterstützt) zu unterscheiden, etwa Rot gegen Amber. Dafür braucht der Hinweis im Store eine Stufe statt nur `error`.

## Schritte zum Nachstellen

1. Im Ticket als Dateireferenz `../draussen.md` hinzufügen: Hinweis „nicht in diesem Ordner“ in Amber.
2. Die Ticket-Datei schreibgeschützt machen und die Spalte wechseln: „Speichern gescheitert“ erscheint in derselben Farbe.

## Abnahmekriterien

- [x] Ein Test stellt den Fehler nach und läuft nach der Behebung durch.
- [x] Mit den Schritten zum Nachstellen tritt der Fehler nicht mehr auf.

## Comments

- Gefunden beim Redesign der Ticket-Details (Commit `6e170d2`). `notify(text, true)` in `stores/workflow.ts` und `TicketDetails.vue` setzt für beide Fälle dasselbe Flag; `.ticket-notice.error` färbt amber.
- Behoben: `WorkflowNotice` hat `hint` (Store: `notifyHint`, Ablehnungen `refused` gelten als Hinweis), `noticeTone` in `src/renderer/src/workflow-notices.ts` unterscheidet Erfolg, Hinweis und Fehler; Test in `workflow-notices.test.ts`. Die Details zeigen Hinweise neutral (`role="status"`), echte Fehler rot (`role="alert"`); Bernstein gibt es dort nicht mehr. Schritte im Fenster noch nicht nachgestellt.
- Behoben in der UI/UX-Runde vom 7. Dezember 2026; der E2E-Fall `Workflow-Board (workflow-board/09)` stellt die Schritte nach und läuft durch. Geprüft unter Linux (7. Dezember 2026): Typecheck, Lint, Unit-Tests, E2E `Workflow-Board (workflow-board/09)` in der Stufe `fake` und Screenshots aller Zustände vor und nach der Überarbeitung. Nicht unter macOS und Windows geprüft.
