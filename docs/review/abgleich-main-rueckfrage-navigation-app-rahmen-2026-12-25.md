# Abgleich des App-Rahmens mit `main`: Rückfrage und Navigation

Stand 25.12.2026 · Verlassen, Rückfrage und Navigation · geprüft: Plan auf `58e07e08a`, Code aus dem berechneten Merge mit `main` (`2aa834abd`) · Plan: [app-rahmen-als-huelle.md](../../.scratch/oberflaechen-architektur/specs/app-rahmen-als-huelle.md)

Geschrieben von einem frischen, nur lesenden Subagenten und unverändert übernommen, nur die Überschriften stehen eine Ebene tiefer. Was daraus folgt, steht im Plan (Entscheidungen 125 bis 128) und in den genannten Tickets.

**Gesamturteil:** Stufe 1 darf gebaut werden, aber nicht ganz so, wie sie dasteht. Ticket 21 und 22 können beginnen, Ticket 23 braucht vorher zwei Klärungen (Befunde 1 und 2). Ticket 25 lässt sich ohne eine Entscheidung des Nutzers nicht scharf stellen (Befund 3). Einen P0 habe ich nicht gefunden.

**Stand:** Code aus Tree `3986c7a8c` (`main` = `2aa834abd`), Plan aus HEAD `58e07e08a`. Während der Prüfung rückte `origin/main` auf `b26e44f0d` (#336, Azure DevOps) vor. Das ist nicht mitgeprüft. Ich habe nur gelesen und keinen Test gefahren. Pfade ohne Präfix liegen unter `src/renderer/src/`, „Plan“ ist `specs/app-rahmen-als-huelle.md`.

### Befunde

#### 1 · P1 · Ticket 23 · Beim Fensterschluss gibt es nur einen Empfänger (am Code bestätigt)
- **Heute:** Der Client lässt nur die letzte Anmeldung für `leaveRequested` gelten (`src/shared/contract/leave.ts:13-22`). Angemeldet ist allein `stores/editing.ts:230`. Daran hängen alle `addLeaveCheck` und die offenen Dateien, über das nicht exportierte `confirmWindowLeave` (`:68-72`).
- **Vertrag:** „Der Rahmen hört `app.leaveRequested`, nicht mehr der Store `editing`“ (Plan:389). Zugleich sollen die alten Anmeldungen weiter gefragt werden, und erst nach allen Antworten wirkt eine davon (Ticket 23:42).
- **Folge:** Meldet sich der Rahmen zusätzlich an, fällt eine Seite still aus. Das Fenster schließt dann ohne Frage, und Arbeit geht verloren. Außerdem kennt ein alter `LeaveCheck` kein „erst antworten, dann wirken“ und keine `drafts`.
- **Vorschlag:** Im Ticket festlegen, dass es immer genau einen Empfänger gibt, der alte Wächter, neue `leave` und Dateien in dieser Folge fragt. Neue Entscheidungen wirken erst danach. `work-context-drafts.node.test.ts:168-170` nutzt ebenfalls `editing.follow()` und fehlt in der Ausnahmenliste (Ticket 23:34).

#### 2 · P1 · Ticket 23 · Abschalten einer Erweiterung ist kein gewöhnliches Schließen (am Code bestätigt)
- **Heute:** Beim Abschalten läuft `finishPanes` (`plugins/leaving.ts:44`) über `prepare` (`stores/leave-guards.ts:95-96`). Eine Canvas im Feld fragt dort „Speichern, Verwerfen, Abbrechen“ (`composables/use-canvas-leave.ts:60-73`). Beim normalen Schließen sichert sie still (`:54-58`).
- **Vertrag:** Das Abschalten zählt zu `close` (Plan:317). Als einzigen Anlass, bei dem die Canvas fragt, nennt er `workspace` (Plan:318).
- **Folge:** Beim Abschalten würde still gespeichert, und der Nutzer könnte nicht mehr verwerfen. Das widerspricht A6 und Entscheidung 16. Dieselbe Lücke haben Zurück und Vor zu einem Workspace-Eintrag (`frame/view-transitions.ts:45,135`): Sie fragen heute wie ein Workspace-Wechsel, der Vertrag nennt sie nicht.
- **Vorschlag:** Eigener Grund `extension-off`. `workspace` gilt ausdrücklich auch für Zurück und Vor zu einem Workspace-Eintrag.

#### 3 · P1 · Ticket 25 · Die Sperre lässt sich nicht scharf stellen (Listen und Importe gelesen)
- **Heute:** 34 Importe stehen auf keiner Liste (Ticket 18:63). #284 bringt drei weitere in `stores/view`: `WorkflowView.vue`, `BacklogViewSwitch.vue`, `ReleasesView.vue`. Ohne die vier Dienste sind es nach meiner Zählung 23.
- **Plan:** Sie sind vorher „zu lösen“ (Ticket 25:34). Neue Zeilen sind verboten (Ticket 25:23, Entscheidung 80). Gebaut werden aber nur die Mitglieder für die Stufen 1 und 3 und Ticket 83 (Ticket 25:21).
- **Widerspruch:** Vier der Importe gehen in `plugin-slots`, deren Ersatz erst in Stufe 6 entsteht (Entscheidung 118). `use-whiteboard-sync` braucht `leave-guards`, bis sein Bereich umzieht (Entscheidung 121). Für `use-steered-views` fehlt eine Form (Befund 4).
- **Folge:** Der Bauende müsste allein entscheiden, ob Zeilen dazukommen oder Bereiche vorzeitig umziehen.
- **Vorschlag:** Der Nutzer erlaubt einmalig, die aus `main` gekommenen Importe beim Scharfstellen als Ausgangswert aufzunehmen. Danach schrumpft die Liste nur noch.

#### 4 · P1 · Form in Ticket 25, gebraucht in 49 und 55 · Zwei Formen fehlen in `FrameApi` (am Code bestätigt)
- **Leises „Zurück“:** Ein Agent geht heute mit `history.back(how)` und `quiet` zurück (`composables/use-steered-views.ts:175`) und erfährt, ob es gelang. Der Vertrag bietet nur `previous()` zum Lesen (Plan:358), die Wegetabelle nur den Befehl „Zurück“ (`research/wege-rahmen-stores.md:49`). Ein Befehl trägt weder `quiet` noch eine Antwort. Ein `navigate` zum vorigen Ziel wäre ein neuer Eintrag im Verlauf.
- **`onCommit`:** Neu aus `main` (`frame/view-transitions.ts:39`), genutzt in `stores/workflow-navigation.ts:97`. Das offene Ticket wird noch im selben Aufruf gesetzt. `workflow-navigation.node.test.ts:193-200` prüft das synchron. Mit einem bloßen `Promise` würde der Test rot, und A21 verbietet, ihn zu ändern.
- **`mayShow`:** Es bekommt heute die ganze geplante Ansicht mit allen Feldern (`view-transitions.ts:106`). Das muss so bleiben. Sonst hängt ein leiser Wechsel ein Terminal an oder schickt eine wartende Nachricht ab (`use-steered-views.ts:184-194`).
- **Vorschlag:** `back({ quiet })` mit Antwort und `onCommit` in die Form aufnehmen. `mayShow` bekommt die Liste aller Inhalte.

#### 5 · P1 · Merge von `main`, vor jedem Ticket · Neuer Import des Rahmens in einen Bereich
`composables/use-page-exists.ts` ist Rahmen (`classes.json:35`) und importiert seit #284 `stores/releases`. Unter `imports/` steht dafür keine Zeile. Der Import ist bestätigt. Dass `rahmen-liste.test.ts` nach dem Merge rot wird, vermute ich. Entweder wird der Import gelöst, oder der Nutzer entscheidet wie bei Entscheidung 80.

#### 6 · P2 · Beim Bau mitnehmen
- **Ticket 23, Seiten:** Der Plan sammelt Abgänge mit `leavingPlan` (Plan:388). Das liefert nur Felder, nie Seiten (`view-transitions.ts:61`, `main-view.ts:145`). Seiten im Tab, auch dahinter und unter einem Overlay, müssen dazukommen. Bestätigt.
- **Ticket 23, Wortlaut:** „Aus dem Register fragt nie“ und „noch nicht umgezogen fragt wie heute“ (Zeile 21) treffen ab Ticket 27 auf dieselbe Seite zu. Maßgeblich sollte sein, ob die Ansicht `leave` hat. Fiele die Frage bei Workflows zu früh weg, verwirft das Laden eines anderen Workflows den Entwurf (`use-workflow-library.ts:90-91`).
- **Ticket 23, `busy`:** Workflows hält einen Wechsel auch auf, solange gespeichert wird (`use-workflow-library.ts:19-21`). `unsaved` muss das einschließen, sonst wird `leave` nicht gerufen.
- **Ticket 23, `asking`:** Das Whiteboard meldet sich schon vor langem stillem Sichern (`whiteboard-saves.ts:143`), sonst fragt nach 10 Sekunden das System (`src/main/page/window-question.ts:12`). Der Kommentar „eine Rückfrage steht“ (Plan:327) ist zu eng.
- **Ticket 25, `quiet`:** Plan:393 nennt nur `unsaved`. Bis zum Umzug muss auch `pageGuarded` gelten (`view-transitions.ts:106`). `agent-steering.test.ts:192` prüft das schon.
- **Ticket 21, `files`:** Plan:391 sagt „alle brauchen `takes`, die erste gilt“, Ticket 21:44 „die mit `files` gilt, egal in welcher Folge“. Ein Manifest kann `takes` nicht liefern (Ticket 35:25). Klarstellen: `files` wird zuerst geprüft und braucht kein `takes`.
- **Ticket 84:** Whiteboard-Bibliothek und Design-Studio verlieren ihre Frage erst mit dem Umzug (Entscheidung 121). Ein Kriterium dazu hat nur Ticket 50.
- **ADR 0060:** Die Liste der Entscheidungen endet bei 120 (Zeile 3).

### Sind die Tickets baubar?
- **21:** ja, mit der Klarstellung zu `files`.
- **22:** ja. Liegt der heutige Wert über 100 ms, entscheidet laut Ticket der Nutzer.
- **23:** ja, nach Befund 1 und 2.
- **25:** API und Umstieg ja, das Scharfstellen erst nach Befund 3.

### Geprüft und in Ordnung
- Der Wechsel des Tabs und Entscheidung 121 passen zu den drei heutigen Seitenwächtern (Workflows, Whiteboard, Studio). Weitere gibt es in diesem Tree nicht.
- `replace` mit Ziel trägt die Ausnahmen „derselbe Workflow“ und „bleibt im Studio“.
- Die Wege mit `ask: false` für neue Session-ID, Leseansicht und beendete Inhalte deckt `resolve`.
- Widerruf nach neuer Eingabe und Verwerfen erst mit dem Fensterende sind im Vertrag.
- Das Whiteboard ohne Umgebung hat über `windowParts` ein eigenes `leave`.
- Releases melden keinen Wächter an. Ihre Eingaben liegen in Stores und überstehen den Wechsel der Ansicht. Beim Schließen des Fensters fragt heute niemand nach ihnen; das ändert der Vertrag nicht.
- Autopiloten bringen keinen neuen Wächter.
- Unter `src/main/windows/` kam seit der letzten Prüfung nur das Steuern durch Agenten dazu. Das Schließen ist unverändert.
- Entscheidung 122 steht richtig in Ticket 62.

### Nicht geprüft
- #336. Im Diff sah ich keinen neuen Wächter und keinen neuen `navigate`-Aufruf, aber einen neuen Import `AzureBacklog.vue` → `view-tabs` (zählt zu Befund 3) und Änderungen an `frame/ribbon-order.ts`.
- Laufzeitverhalten, Tests, die 100 ms und das Budget.
- Terminal-Umzug, linke Leiste und `resolve` je Art im Einzelnen.
