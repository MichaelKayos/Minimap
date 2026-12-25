# Nachprüfung des Plans „App-Rahmen als reine Hülle“ (G3 und G5)

Stand 25.12.2026 · `review-plan`, Modus `anforderungen` (G3), und `review-quality-attributes`, Modus `plan` (G5) · geprüft auf `2de02e42a` · Plan: [app-rahmen-als-huelle.md](../../.scratch/oberflaechen-architektur/specs/app-rahmen-als-huelle.md) · davor: [G2 und G3](plan-app-rahmen-als-huelle-2026-12-25.md), [G5](qualitaet-app-rahmen-als-huelle-2026-12-25.md)

Geschrieben von zwei frischen, nur lesenden Subagenten und unverändert übernommen, nur die Überschriften stehen eine Ebene tiefer. Was daraus folgt, steht im Plan unter „Gates“ und in Ticket oberflaechen-architektur/15.

## Prüfung G3: „App-Rahmen als reine Hülle“, nach der Überarbeitung

**Empfehlung: erfüllt — G3 hat keinen P0 mehr. Von den vier P1 gehören Nr. 1 bis 3 vor den Bau der Tickets 23, 34 und 36 (alle vor Ticket 39), Nr. 4 spätestens vor Stufe 5.**

**Auflage zu G2: erfüllt.** Alle fünf P1 sind im Plan beantwortet; offen ist nur eine veraltete Zahl im ADR (Nr. 5).

Warum trotz Nr. 2 und 3 „erfüllt“: Der alte P0 war ein Widerspruch ohne erlaubten Ausweg. Jetzt gibt es Ausnahmen je Zeile. Jeder P1 löst sich mit einer Ticketzeile oder einem klärenden Satz, keine Muss-Anforderung muss fallen. Wer Widersprüche zwischen Muss-Anforderungen strenger stuft, klärt Nr. 2 und 3 vor dem Eintrag des Gates.

**Grundlage**
- Commit `2de02e42a`, Diff `7761c3e55..2de02e42a`. Nichts geändert.
- Keine Tests, kein Build, keine App. Dass eine Testzeile rot würde, ist aus dem Wortlaut geschlossen.
- Pfade gelten ab `C:\Projects\Minimap\.claude\worktrees\pr-357-versuch-terminal\`.
- „Plan“ = `.scratch\oberflaechen-architektur\specs\app-rahmen-als-huelle.md`, Tickets unter `.scratch\oberflaechen-architektur\issues\`.

### Neue oder verbliebene Befunde

| # | Stufe | Stelle | Befund | Folge | Klärt sich durch |
|---|---|---|---|---|---|
| 1 | P1 (Rest des P0) | Plan:118 (A21): „Weitere Ausnahmen nennt das Ticket zeilengenau, mit Datei, Zeile und Grund“ und „Entfällt der Gegenstand eines Tests planmäßig, nennt das Ticket die Testdatei“ | Nur die Tickets 27, 29 und 48 haben eine Ausnahmeliste. Belege unter der Tabelle. | Die Tickets lassen sich nach eigenem Wortlaut nicht abnehmen, oder wer baut, ändert Tests ohne Freigabe. | Ausnahmen in 29, 34 und 36 nachtragen, 28 klären; in 79 und 80 Testdateien und Ersatzfall nennen. A21 um geänderte Eingaben ergänzen. |
| 2 | P1 | Plan:107 (A10): „ein Feld mit unbekannter Art oder ungültigen Angaben … nie gelöscht“ gegen „Kaputte Werte (keine gültige Form, zu lang) fallen weiter weg“; Ticket 34, Kriterium 3 | Für ungültige Angaben einer **bekannten** Art gibt es zwei Lesarten. Beispiel: Feld `file` mit Pfad `/etc/passwd` oder `docs/../../geheim`. Bestehende Tests verlangen, dass die ganze Anordnung wegfällt: `tests/unit/shared/contract/stored-tabs.test.ts:105-107`, `tests/unit/main/windows/layout-store.test.ts:152-157`. | Ticket 34 verletzt A10 oder A21. Bei der offenen Lesart nimmt der Hauptprozess Pfade an, die er heute abweist. | Ein Satz in A10, etwa: Heutige Arten prüft der Hauptprozess weiter streng; offen sind unbekannte Arten; „ungültige Angaben“ meint angemeldete Arten von Erweiterungen. |
| 3 | P1 (neu durch Entscheidung 107) | Plan:112 (A15): „Öffnen führt zum bestehenden Platz; melden sich mehrere Plätze zugleich, gilt rechte Leiste vor Feld vor Kachel“; Ticket 23, Kriterium 2; gegen Plan:103 (A6): „Kein sichtbarer Unterschied in allen Stufen“ | Heute holt Öffnen im Arbeitsbereich den Inhalt **aus** der rechten Leiste: `src/renderer/src/stores/right-sidebar.ts:205-209` („Wer den Inhalt im Arbeitsbereich öffnet …, holt ihn aus der Seitenleiste“). `terminals.ts:199-226` sucht nur in Feldern und legt sonst ein neues an. `tests/unit/renderer/src/frame/sidebar-follow.node.test.ts:21-28` hält das Lösen fest. Umgekehrt zieht „in die Leiste“ aus dem Feld (`right-sidebar.ts:115`, `:134`). | Nach A15 bliebe die Session rechts stehen. Das wäre sichtbar anders und bräuchte eine Testausnahme. Ticket 23 legt die Regel fest, 36 und 48 bauen darauf. | Festlegen, ob „Öffnen“ das Ziel im Arbeitsbereich einschließt: Verschieben wie heute, oder gewollte Änderung mit Ausnahme in A6. Nicht verfolgt: der ganze Weg vom Klick auf eine Kachel und mögliche Abfragen in `showBeside`. |
| 4 | P1 (Rest von G3-2) | Plan:114 (A17): „499 Importe, ohne die vier Dienste 282; am Ende von Stufe 7 leer“; Plan:59 sagt nur „nur weniger“ | **Kein Ersatz genannt:** Unter den 282 sind `plugin-slots` 32, `startup` 22, `drag` 11, `overlays` 11 und `document-focus` 5. `FrameApi` (Plan:329-334) hat nur `navigate`, `showRight`, `shown`, `announce`. **Reihenfolge:** Tickets 45 bis 60 verlangen schon in Stufe 5, alle Importeure außer denen der vier Dienste zu streichen. Den Ersatz für `plugin-slots` bringen 62 und 79 bis 82 in Stufe 6; 62 wartet auf 45 bis 61. **Kein Ticket für den Rest:** Das Kriterium steht nur in 45 bis 60. Keines nennt `interactions`, `agent-inbox`, `system-monitor` oder `pull-requests`; `studio` kommt nur in 62, 66 und 79 bis 82 vor. Ticket 63 prüft die Erlaubnisliste aus 17, nicht die Liste aus 18. | Stufe 5 ist für Bereiche mit `plugin-slots` nicht abnehmbar, und niemand schuldet den Endwert „leer“. Stufe 1 (Ticket 25) ist baubar; es trifft erst nach „weiter“. | Je übrigem Store den Weg nennen (Dienst, API, Fähigkeit). Stufe-5-Kriterium auf „außer `plugin-slots`“ begrenzen. Ein Ticket für die übrigen Bereiche. Endwert in A17 und Plan:59 angleichen. |
| 5 | P2 | `docs\adr\0060-app-rahmen-als-reine-huelle.md:5`: „neun Dateien des Rahmens und zwei der Host-API“ | Plan:51 und Plan:80 sagen 9 und **1**. Entscheidung 110 wollte solche Sätze berichtigen. | ADR und Messung widersprechen sich. | Zahl im ADR anpassen. |
| 6 | P2 | Plan:363 („Gleich geladen“) | Die Regel nennt alles, was `SidePanel.vue` statisch importiert. In der Aufzählung fehlen `SidebarFeatureList`, `SidebarWorkflowList` und `SidebarWorkspaceList` (`SidePanel.vue:38-42`). Die ersten beiden ziehen mit Ticket 28 um. | Wer nach der Aufzählung baut, lädt zwei Listen nach. | Aufzählung ergänzen oder als Beispiele kennzeichnen. |
| 7 | P2 | Plan:80: „stehen ab Stufe 2 in der Gruppe ‚Immer an‘“; Ticket 26 | Ticket 26 legt sie in Stufe 1 an, also vor „weiter oder parken“. Beim Parken ginge die sichtbare Gruppe mit nach `main`. | Falsche Erwartung bei der Entscheidung in Ticket 39. | „Ab Stufe 1“ schreiben. |
| 8 | P2 | Stufentabelle Plan:552-567 | Stufe 1 nennt noch „`MainPages.vue` liest nur noch das Register“, Ticket 27 wartet aber auf 39 (Plan:552 erklärt es). A15 steht bei Stufe 2 statt 3. | Nur Lesbarkeit. | Tabelle nachziehen. |
| 9 | P2 | Ticket 36, „Blocked by: 26, 34“ | Ticket 23 (Identität und Rang der Plätze) fehlt, bei 35 steht es. Offen ist auch der Übergang für `pageAside`: Ziel ist „die Seite nennt sie in `aside`“ (Plan:233), Seiten werden aber erst mit Ticket 27 zu Ansichten. | 36 könnte vor der Platzregel gebaut werden. | Blocker 23 ergänzen, Übergang für `pageAside` in 36 nennen. |
| 10 | P2 | Tickets 27, 28, 35, 36 | Wie `pages`, `sidebarLists` und `paneKinds` von **Nutzer-Erweiterungen** ins Register kommen, steht in keinem Ticket. Suche nach „Nutzer-Erweiterung“, „user-extension“ und „paneKinds“ über alle Tickets: Treffer nur zu anderen Themen. | A6 und Tests wie `user-pane-kinds.node.test.ts` sichern das Ergebnis, der Weg bleibt offen. | Ein Satz in 27, 28 und 35. |
| 11 | P2 | Ticket 48: „Ihre Zeilen trägt dieses Ticket hier ein, bevor es sie ändert“ | Offen ist, wer selbst eingetragene Ausnahmen bestätigt. | Die Regel ließe sich beim Bauen selbst lockern. | Bestätigende Person nennen. |

**Belege zu Nr. 1** (Beispiele, keine vollständige Liste)

*Aus dem Wortlaut sicher:*
- **Ticket 29** nennt nur `tests/unit/shared/settings.test.ts` 246, 278 und 288–292. Es fehlen:
  - derselbe Test, `:261-266`: Der Wert `"/projekte/fremd": "board"` aus der Fixture muss dort wegfallen.
  - `tests/unit/main/settings/settings.test.ts:149`: `'/b': 'unbekannt'` muss dort wegfallen.
  - Beides widerspricht Kriterium 1, das unbekannte Bereiche mit gültiger Form annimmt.
- **Ticket 34:** siehe Nr. 2, solange Kriterium 3 wörtlich gilt.
- **Tickets 79 und 80** verlangen „`git grep` nach den alten Namen ohne Treffer“, nennen aber keine Testdatei. Bestehende `expect(`-Zeilen lesen genau diese Namen, unter `tests/unit/renderer/src/`:
  - `plugins/inbox.node.test.ts:19-20`
  - `plugins/interactions.node.test.ts:25,31-32`
  - `plugins/slots.node.test.ts:44,52`
  - `components/interactions/TerminalDecisionEntry.test.ts:116,118`

*Hängt von der Bauweise ab:*
- **Ticket 28** will `tests/unit/shared/plugins/ribbon-areas.test.ts` „an die neue Quelle angepasst“ und zugleich keine `expect(`-Zeile geändert. Betroffen wären `:36-41` (genau vier Bereiche) und `:157` (`workspace` läuft ohne laufende Erweiterung).
- **Ticket 36:** `rightBars` und `pageAside` in `plugins/git.node.test.ts:26,48`, `plugins/slots.node.test.ts:105,108` und `plugins/design-studio.node.test.ts:27`.

*Lücke im Prüfweg:* `git diff` auf `expect(` übersieht geänderte **Eingaben**.
- In `tests/unit/main/windows/right-sidebar-store.test.ts` steht das `expect(` in `:61`. Je nach Umfang der Öffnung müssten für Ticket 36, Kriterium 4 die Eingaben `:56-58` weichen, am ehesten `kind: 'file'`.
- In `settings.test.ts` (Hauptprozess) bliebe `:149` grün, wenn jemand die Eingabe `:143` umschreibt.

### Frühere Befunde

| Früher | Stand | Beleg |
|---|---|---|
| G2-1 (P1) | geklärt | Plan:20, :39, :52, :429 |
| G2-2 (P1) | geklärt | Entscheidung 96; Plan:84, :435; Tickets 27 bis 30 warten auf 39 |
| G2-3 (P1) | geklärt | Entscheidungen 99 und 100; Ticket 39 mit fünf festen Schwellen; Ticket 83 für die fremde Probe |
| G2-4 (P1) | geklärt | A14 mit einer Pfadliste, Ausgangswert 10 (Plan:51, :80); Rest im ADR (Nr. 5) |
| G2-5 (P1) | geklärt | Plan:45, Satz im ADR berichtigt |
| G3-1 (**P0**) | teilweise, blockiert nicht mehr | A21 und Entscheidung 95 erlauben Ausnahmen je Zeile; Rest Nr. 1 und 2 |
| G3-2 (P1) | teilweise | Vier Dienste frei (Entscheidung 97, Ticket 25); Rest Nr. 4 |
| G3-3 (P1) | geklärt | `stored-tabs.ts` und `ribbonHidden` in A10; `stored` je Ansicht (Plan:353); die sechs nie gemerkten Arten decken sich mit `storable` in `src/renderer/src/frame/layout-memory.ts`; Tickets 27, 29, 34 |
| G3-4 (P1) | Identität und Rang geklärt, neue Folgefrage | A15 und Ticket 23 wortgleich; der Rang entspricht `EnvironmentTerminals.vue`; „Öffnen“ siehe Nr. 3 |
| G3-5 (P1) | geklärt | A18 mit sechs Gründen, `ViewFailure`, Ticket 24. Hinweis P2: Ein Lader, der nie antwortet, bleibt ungeregelt |
| G3-6 (P1) | geklärt | Entscheidungen 101 und 109, A9, Ticket 22; der heutige Wert ist noch nicht gemessen, steht aber als Kriterium vor dem Umbau |
| G3-7 bis 12 (P2) | geklärt | 8: A3 und `takes`; 9: A20; 10: A7; 11: A6 und A21 „in allen Stufen“; 12: A2 |
| G3-13 (P2) | teilweise | Die Einteilung nennt weiter „37 Ordner“; Ticket 78 bleibt `needs-triage` ohne Stufe |
| G3-14 (P2) | überwiegend geklärt | A16, A18, A22; der Endwert von A17 ist neu widersprüchlich (Nr. 4) |

### Geprüft ohne Befund

- **Spur:** `npm run wertstrom:spur` meldet 21 von 21 geltenden Anforderungen mit Ticket. Als Lücken nennt es nur die Gates G2 (mit Auflage), G3 und G5. Jede Anforderung hat Rang und Quelle.
- **Reihenfolge:** Die Blocker sind ohne Zyklus. Alle Tickets der Stufen 2 und 4 bis 7 sowie 27, 64 bis 66 und 72 hängen direkt oder mittelbar an 39. Ticket 39 wartet auf 25, 37, 38 und 83.
- **Zahlen zu A17:** 499 Importe, davon 217 der vier Dienste, bleiben 282; in den Listen nachgezählt.
- **Ausnahmezeilen:** Die in Ticket 27 (`tab-memory.node.test.ts` 225–230 und 274) und die in 29 genannten treffen den Code. `src` und `tests` sind seit `9778abb16` unverändert.
- **Entscheidungen 95 bis 110:** ADR 0060, Glossar und Zielarchitektur folgen ihnen, außer Nr. 5.
- **Entscheidung 98** (ältere App) deckt sich mit den heutigen Schemata in `stored-layout.ts` und `stored-tabs.ts`.
- **Entscheidung 102** (Terminal im Übergang) deckt sich mit dem Code: Heute baut nur `EnvironmentTerminals.vue` Terminals auf.
- **„Gleich geladen“:** Außer den drei Listen aus Nr. 6 stimmt die Aufzählung mit den statischen Importen überein.

## Prüfung für G5: „App-Rahmen als reine Hülle“ (`review-quality-attributes`, Modus `plan`)

Geprüfter Commit: `2de02e42a72abcf4e4d00c3cf59d2369f0f5b79f`, Arbeitsbaum sauber. Ich habe nur gelesen und gesucht: keine Tests, kein Build, keine App, nichts geändert.

Pfade gelten ab `C:\Projects\Minimap\.claude\worktrees\pr-357-versuch-terminal\`. „Plan“ ist `.scratch\oberflaechen-architektur\specs\app-rahmen-als-huelle.md`, „T-nn“ das Ticket unter `.scratch\oberflaechen-architektur\issues\`.

**Empfehlung: nicht erfüllt.** Kein P0, die Richtung trägt, und neun der 13 früheren Befunde sind ganz geklärt; vier P1 lassen aber noch Vertragsfragen offen (Rückfrage, Auflösen gemerkter Inhalte, schmale API) oder widersprechen gesperrten Tests.

Nach `review-plan` blockiert nur ein P0 das Gate. `review-quality-attributes` schickt bei P0 oder P1 zurück, darum „nicht erfüllt“. Alle vier P1 brauchen Text im Plan oder in Tickets, keinen neuen Entwurf.

### Merkmale

| Merkmal | Urteil | Beleg |
| --- | --- | --- |
| Security | erfüllt | Der Hauptprozess ändert sich nur bei offenen Schemata und speichert weiter nur (Plan:91, A10). `views` und `replaces` in echten Manifesten werden vor dem Schema abgelehnt (Plan:388); das Muster `REMOVED_FIELDS` gibt es in `src\shared\extension-api\manifest.ts`. Der Pfadschutz gemerkter Dateien bleibt über gesperrte Tests erhalten (`tests\unit\main\windows\layout-store.test.ts:152–157`, `tests\unit\shared\contract\stored-tabs.test.ts:103–108`); der Text ist dazu unscharf (Nr. 4). |
| Reliability | nicht erfüllt | Ausfallgründe, laufende Prozesse und Übergang des Terminals sind geregelt (A18, Entscheidungen 106 und 107, Plan:362). Für das Beenden fehlen Widerruf und Wirkung erst am Ende (Nr. 1). |
| Data safety | nicht erfüllt | Grenze beim Zurückgehen und offene Schemata stehen (A10, Entscheidungen 98 und 104). Offen sind Verwerfen vor der letzten Antwort (Nr. 1), das Auflösen gemerkter Inhalte (Nr. 2) und „ungültig“ gegen „kaputt“ (Nr. 4). |
| Performance | erfüllt | Der Entwurf hat Grenzen: Budget des Einstiegs (A9), 100 ms mit Messweise (Entscheidungen 89 und 109), Liste „gleich geladen“ (Plan:363; Rest Nr. 8). Die Werte selbst: nicht geprüft. |
| Interaction capability | erfüllt | Fokus, Esc, Ansage und Statuswort stehen im Vertrag (Plan:337–340, A8, Entscheidung 65), Ladeanzeige und Fokus in T-22. Rest Nr. 7. |
| Compatibility and flexibility | erfüllt | Kein Eingriff in fremde Konfiguration, Prozesse oder Anbieter. Chat, Terminal und Leseansicht bleiben Sache der Bereiche (Plan:353). |
| Maintainability | nicht erfüllt | Grenze, Listen und Testregel sind stark. Die Sperre erzwingt aber einen Umstieg, für den die API kein Ziel nennt (Nr. 3), und zwei Tickets widersprechen gesperrten Tests (Nr. 4). |

### Neue und verbliebene Befunde

| # | Stufe | Stelle | Befund | Folge | Klärt sich durch |
| --- | --- | --- | --- | --- | --- |
| 1 | P1 | Plan:309, 312–314, 352, 399–412; T-23 (Kriterien und Kommentar Zeile 33). Code: `src\renderer\src\frame\view-transitions.ts:51–64`, `src\renderer\src\explorer\edit-guard.ts:1–5`, `src\renderer\src\composables\use-canvas-leave.ts:52–76`, `src\renderer\src\stores\editing.ts:58–73, 231–242`, `src\shared\contract\app.ts:252–260` | **Die neue Form `leave → 'leave' \| 'stay'` verliert drei Dinge, die es heute gibt.** (a) Die zweite Phase: `finishPanes` sammelt beim Wechsel des Workspace und beim Abschalten einer Erweiterung alle Antworten und führt sie erst dann aus. T-23 sagt, `LeaveDecision` „zieht in den Vertrag“; dort steht er nicht. (b) Beim Fensterschluss: Widerruf bei neuer Eingabe (`revoke`), „Rückfrage steht“ (`checkingLeave`) und verworfene Entwürfe an den Hauptprozess (`drafts`). (c) Inhalte ohne offenen Tab: Der Rahmen fragt nur, was „ein Plan verlässt“. Entwürfe der Arbeitsstände und des verborgenen Studios melden sich heute über `addLeaveCheck` (`stores\work-context-drafts.ts:273`, `use-studio-draft.ts:92`). Dazu kann der Renderer `window` und `quit` nicht unterscheiden: `leaveRequested` trägt nur eine Zahl. | Szenario (a): Workspace-Wechsel mit geänderter Canvas und geänderter Datei. „Verwerfen“ bei der Canvas wirkt sofort, bei der Datei folgt „Abbrechen“. Alles bleibt stehen, die Canvas-Änderung ist weg. Szenario (b): Zustimmung, dann weitergeschrieben, während ein anderes Fenster noch fragt; ohne Widerruf geht das Neue verloren. Der heutige Weg kann nicht einfach bleiben: `editing` zählt zum Bereich Vorschau (T-16:42), und keine Kern-Erweiterung importiert eine andere (`docs\architecture.md:107`). (a) dürfte `tests\unit\renderer\src\composables\use-canvas-sync.node.test.ts` abfangen, das ist nicht ausgeführt. Die Form erfindet sonst, wer T-23 baut, und T-51 sowie die Bereiche mit Entwürfen hängen daran. | `leave` gibt `LeaveDecision[] \| 'stay'` zurück, der Rahmen führt am Ende aus. Ein Satz, wie Widerruf, `checkingLeave` und `drafts` durch den Vertrag laufen. Beim Fensterschluss fragt der Rahmen auch Bereiche ohne offenen Inhalt. `window` und `quit` zusammenlegen oder die Quelle nennen. |
| 2 | P1 | Plan:303–311, 353, A10; `src\renderer\src\frame\layout-memory.ts:175–194`, `src\renderer\src\frame\sidebar-memory.ts`, `sidebar-follow.ts`, `src\renderer\src\composables\use-workspace-restore.ts` | **Der Vertrag sagt nicht, wer gemerkte Inhalte auflöst.** Heute kennt der Rahmen die Regeln: neue Session-ID, archivierte Session fällt weg, Shell bleibt nur, solange das Fenster sie hat, fehlende Datei, Warten auf die Session-Liste. Diese Importe müssen weg (`scripts\quality\app-frame\imports\sessions.txt`, `terminal.txt`). `kept`, `describe` und `takes` decken das nicht; in Plan, Tickets und Research habe ich keinen Weg gefunden. `resolveWith` behandelt außerdem jede merkbare Art außer Datei und Shell als Session. | Szenario: Nach dem Öffnen nennt `layouts.json` eine archivierte Session. Heute rücken die Nachbarn nach, im neuen Rahmen gibt es dafür keine Frage. Die Tests sperren das heutige Verhalten (`tests\unit\renderer\src\frame\layout-memory.node.test.ts:105, 138, 149`). Zugleich verlangt A10 „nie gelöscht“ für Unbekanntes. Ein Feld neuer Art liefe heute in die Suche nach einer Session und fiele weg. | Eine Frage im `ViewPart`, etwa `resolve?(params) → params \| 'gone' \| 'pending'`, und ein Satz zur Abgrenzung: Die Ansicht sagt „weg“, dann fällt das Feld; niemand meldet die Art an, dann bleibt es. In T-34 aufnehmen. |
| 3 | P1 | Plan:329–334, 354, A17 (Plan:114), T-25 Kriterien 1 und 2 | **`FrameApi` deckt die übrigen 282 Importe nicht, und keine Liste sagt, wohin sie gehen.** Die vier Dienste sind geklärt (Entscheidung 97). Ohne Gegenstück bleiben unter anderem: daneben oder in ein bestimmtes Feld öffnen, Feld schließen, `onNavigated`, `overlays.covered`, `startup.sessionBlock`, `sidebar.setArea` und das Ziehen. Dateien je Store nach T-18: `view-panes` 21, `startup` 22, `view-open` 18, `drag` 12, `overlays` 11, `sidebar` 9. `research\zuordnung-stores-composables.md` ordnet sie nur der Klasse „Rahmen“ zu. | Szenario: Nach Stufe 1 ist die Sperre scharf. Eine neue Bereichsdatei muss wissen, ob ein Dialog über ihr liegt oder ob Sessions starten dürfen, und hat keinen erlaubten Weg. Die Umzüge der Stufe 5 brauchen dasselbe, und jeder erweitert die API für sich. | Tabelle „Store und Mitglied → API, Dienst, Befehl oder zieht zum Bereich“, vor T-25. |
| 4 | P1 | T-29 (Ausnahmen Zeile 32), T-34 (keine Ausnahmen), A10 gegen A21 | **Die Ausnahmen von der Testregel sind unvollständig.** T-29 fehlen zwei Stellen, an denen ein unbekannter Bereich wegfallen muss: `tests\unit\main\settings\settings.test.ts:149` (`'/b': 'unbekannt'`) und `tests\unit\shared\settings.test.ts:261–266` (Fixture `"/projekte/fremd": "board"`). In T-34 bleibt laut Kriterium 3 ein Feld mit „ungültigen Angaben“ erhalten. A10 lässt „kaputte Werte“ weiter wegfallen, ohne die Grenze zu ziehen. Gesperrte Tests verlangen das Wegfallen bekannter Arten mit ungültigen Angaben: `layout-store.test.ts:152–157`, `stored-tabs.test.ts:103–108`, `tests\unit\main\windows\right-sidebar-store.test.ts:50–63`. | T-29 lässt sich nicht bauen, ohne A10 oder A21 zu verletzen; eine Ausnahme darf nach Entscheidung 95 nur das Ticket nennen. In T-34 könnte jemand den Schutz gegen absolute Pfade und `..` mit öffnen, um Kriterium 3 zu erfüllen. | Zwei Zeilen in T-29. In A10 und T-34 ein Satz, etwa: Die drei heutigen Arten behalten ihr strenges Schema, offen ist nur eine unbekannte Art; „Angaben ungültig“ meldet das Schema der Ansicht beim Zeigen. |
| 5 | P2 | Plan:353 („Leseansicht bei `reading`, sonst Chat oder Terminal“); `src\renderer\src\stores\terminals.ts:31–38, 225`, `src\renderer\src\components\frame\LayoutPane.vue:58, 165` | Die Regel ist falsch herum: Jede native Session trägt heute `reading: true` und zeigt trotzdem ihren Chat. Entstanden durch die Überarbeitung. | Wörtlich gebaut zeigt ein nativer Chat die Leseansicht, die sein Protokoll nicht laden kann. Für die rechte Leiste fängt es `RightSidebarContent.test.ts:37`; für `LayoutPane.vue` habe ich keine eigene Testdatei gefunden. | Satz umdrehen: Chat bei nativer Session, dann Leseansicht bei `reading`, sonst Terminal. |
| 6 | P2 | Plan:354, 361; `.fallowrc.jsonc:417–419`, `eslint.config.js:205–216` | `frame\frame-api.ts` soll Stores und reinen Modulen dienen. Ein reines Modul unter `frame\` darf aber keinen Store importieren. | Wer T-25 baut, stößt an die Schichtregel. | Benennen, wer die Umsetzung einhängt, etwa der Store `view` beim Anlegen. |
| 7 | P2 | Plan:355; `src\renderer\src\components\frame\SidePanel.vue:133–134` | `reveal` wird der Erweiterung `explorer` zugeordnet, ruft aber den Session-Baum. | Der Befehl landet im falschen Bereich. | Der Erweiterung `sessions` zuordnen. |
| 8 | P2 | Plan:363, Entscheidung 101; `SidePanel.vue` | In der Liste „gleich geladen“ fehlen mindestens `SidebarFeatureList.vue` und `SidebarWorkflowList.vue`, die `SidePanel.vue` statisch importiert. | Diese Listen erscheinen beim ersten Mal erst nach dem Laden, entgegen der Regel im selben Satz. | Liste ergänzen. |
| 9 | P2 | Plan:285, 353, A21 | Bei `stored: false` ist offen, unter welchem Namen der Inhalt in der laufenden Anordnung steht (heute `gitDiff`, `workflowRun` und andere). `ViewSpec` hat dafür kein Feld. | Bestehende Tests prüfen diese Namen und sind gesperrt. | Ein Satz: Der heutige Name bleibt in der Anordnung, nur gemerkt wird er nicht. |
| 10 | P2 | Plan:310, 362; `src\renderer\src\components\frame\EnvironmentView.vue:67, 177–202` | Wie der Platzhalter seinen Platz (`stage`) durch `ViewHost` an `EnvironmentTerminals.vue` meldet, steht nirgends: Der Vertrag kennt dafür weder Ereignis noch `expose`. Auch die Angaben für `head` fehlen (Rest von früher Nr. 10). | T-35 und T-36 legen es selbst fest. | Je ein Satz im Vertrag oder im Ticket. |
| 11 | P2 | `docs\adr\0060-app-rahmen-als-reine-huelle.md:5, 16`; Plan:51, 561 | Das ADR nennt „neun Dateien des Rahmens und zwei der Host-API“, der Plan 9 und 1 (Entscheidung 110). Das ADR nennt nur `stored-layout` als offen, der Plan auch `stored-tabs.ts` und `settings.ts`. Die Stufentabelle führt `MainPages.vue` noch in Stufe 1, T-27 liegt hinter T-39. | Ein Leser des ADR kennt Umfang und Ausgangswert falsch. | Drei Textstellen angleichen. |
| 12 | P2 | Plan:399; `src\main\page\connection-scope.ts:52`, `src\main\windows\windows.ts:34` | `WindowPart` heißt im Hauptprozess schon eine Klasse, `WindowParts` ein Interface; die ESLint-Regel zum Modulzustand sucht nach dem Namen `WindowPart` (`eslint.config.js:265`). | Zwei Bedeutungen für einen Namen. | Anderer Name im Renderer. |

### Frühere Befunde

| # | Thema | Stand | Beleg |
| --- | --- | --- | --- |
| 1 | Schmale API | teilweise | Vier gemeinsame Dienste (Entscheidung 97, A17), Weg ohne Props (Plan:354). Der Rest der Importe ist offen: neu Nr. 3, Einhängen Nr. 6. |
| 2 | Rückfrage | teilweise | `unsaved` und `leave` stehen im Renderer-Teil, eine Frage je Ansicht, Seitenwechsel kennt das Ziel (Plan:308–314, 352). Offen: neu Nr. 1. |
| 3 | Gemerkte Tabs | geklärt | `stored-tabs.ts` und `tab-memory.ts` stehen im Umfang (Plan:91, A10, Entscheidung 104) und in T-27 und T-34, jeweils mit Test. Die Ausnahmen in T-27 stimmen; die Stelle prüft zugleich fehlende Dateien und Sessions, das muss bleiben. |
| 4 | Zurückgehen und Speicherform | teilweise | Die Grenze steht in ADR und A10 (Entscheidung 98). `stored`, `takes` und `identity` sind geregelt, die sechs nie gemerkten Arten stimmen mit `storable` überein. Offen: Auflösen (Nr. 2), falsche Regel für native Sessions (Nr. 5). |
| 5 | Übergang des Terminals | geklärt | Besitzer bis T-48 ist der heutige Weg (Entscheidung 102, Plan:362), Kriterium in T-35, T-44 blockiert T-48. P2-Rest: Nr. 10. |
| 6 | Gleich geladen | geklärt | Entscheidung 101 und Plan:363 nennen alle neun damals fehlenden Ansichten. P2-Rest: Nr. 8. |
| 7 | Manifeste | geklärt | Ablehnung vor dem Schema, Ergebnis `invalid-manifest`, Grund in der Liste (Entscheidung 108, Plan:388). Mit dem heutigen Code baubar. |
| 8 | Ausfallgründe und Prozesse | geklärt | Sechs Gründe (Plan:342–349), „endet dadurch kein Prozess“ (A18, Entscheidung 106), Test in T-24. |
| 9 | Kriterium zu `rightContent` | geklärt | T-36 prüft jetzt die gespeicherte Form der rechten Leiste. |
| 10 | Funktionen der Listen, Studio, `head` | teilweise | Plan:355 ordnet alle zu, `reveal` aber falsch (Nr. 7). Die Angaben für `head` fehlen (Nr. 10). Nur noch P2. |
| 11 | Lader der Überlagerung scheitert | geklärt | Hinweis mit Grund (Plan:405). |
| 12 | 365 gegen 356 | geklärt | Plan, ADR und Zielarchitektur nennen 356. |
| 13 | Drei Textstellen | geklärt | Acht Regionen im Schichtenbild (Plan:165), `FilePreview` nicht mehr beim Explorer (Plan:200–222), Beiträge der Nutzer berichtigt (Plan:274). |

Zusammen: neun geklärt, vier teilweise, keiner ganz offen.

### Sagen die Dokumente dasselbe?

Ja in der Sache: Plan, ADR 0060, Zielarchitektur (`docs\architecture.md:112–140`) und Glossar („Ansicht“, „Region“, „Kern-Erweiterung“) nennen dieselben acht Regionen, dieselbe Typ-ID und dieselben Ausnahmen nur für den Kern. Bei den vier Diensten stimmen Plan und Zielarchitektur überein. Abweichungen stehen in Nr. 11.

### Geprüft ohne Befund

- **Einmaliger Inhalt:** `identity` über Typen hinweg und „rechte Leiste vor Feld vor Kachel“ entsprechen `targetOf` in `EnvironmentTerminals.vue`.
- **Seitenwechsel mit Ziel:** `LeaveReason.replace.next` reicht für den heutigen Fall in `use-workflow-library.ts:23–29`.
- **Ort der Typen:** Ein reines Modul mit `object` für Komponenten verträgt sich mit der ESLint-Regel.
- **Reihenfolge:** Stufen 0, 1 und 3 vor „weiter oder parken“; T-27 und T-29 hängen hinter T-39.
- **Weitere Tests zum Merken:** `stored-layout.test.ts`, `workspace-library.test.ts`, `ribbon-areas.test.ts` und `ribbon-probe.test.ts` sperren nach Durchsicht nichts, was A10 verlangt.

### Nicht geprüft

- Live-Verhalten, die 100 ms, das Budget des Einstiegs, macOS und Linux.
- Ob die genannten Tests die Szenarien in Nr. 1 und 5 wirklich fangen; ich habe sie nur gelesen.
- Ob der Dateizugriff im Hauptprozess Pfade unabhängig vom Schema der Anordnung prüft (zu Nr. 4).
- Die Beispiele fehlender Mitglieder in Nr. 3 stammen aus einer groben eigenen Zählung per Suchmuster; die Zahlen je Store stehen in T-18.
- Nicht jedes Ticket ganz gelesen. „Kein Weg gefunden“ (Nr. 2) beruht auf Suche nach den Funktions- und Dateinamen, nicht auf vollständiger Lektüre.
