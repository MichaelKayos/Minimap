# 43: Workflow-Board und Ticket-Details als Komponenten prüfen

**Früher:** `testing/90`, davor `codebase-quality/47`

**What to build:** Board, Liste, Ticket-Details, Statusmenü, Archiv und Einstellen von Features haben Komponententests mit Fake-API; vom Workflow-Block bleibt der gekürzte Board-Smoke mit den beiden README-Bildern.

**Type:** task

**Blocked by:** testing/83, testing/89

**Status:** resolved

## Abnahmekriterien

- [x] `components/workflow/WorkflowBoard.test.ts`: Zähler, Suche, „Nur offene“, Liste und Board, Archiv-Schalter nur mit Archivierten, „Eingestellte zeigen“, Alt+Pfeil verschiebt mit Hinweis „Rückgängig“, Liste ohne Bauen-Spalte in der Auswahl (1015, 1461, 1571).
- [x] `TicketDetails.test.ts` und `TicketReferences.test.ts`: Spaltenwahl, Fehlerhinweis „Speichern gescheitert“, Referenzen (fehlt, außerhalb), Konflikt „Auf neuem Stand anwenden“, Schließen nur mit Kriterien, „Wieder öffnen“, keine Spaltenwahl bei ungeklärten Tickets (1015, 1571).
- [x] `TicketStatusMenu.test.ts`: fünf `menuitemradio`, `aria-checked`, die Auswahl ruft `api.workflow.setStatus` (2166).
- [ ] `SunsetFeatureDialog.test.ts`, `EditFeatureDialog.test.ts`: Rückfragen, Esc lässt das Ticket, schreibgeschützte Details (1461).
- [x] `ConfigSourceLine.test.ts` („Liegt im Repository“, Fehler) (1785).
- [x] `NewTicketImages.test.ts`, `TicketImageView.test.ts`: Miniaturen, Entfernen, Alt-Texte, Klick öffnet die Vorschau (2120).
- [x] `menu-template.test.ts` kennt „Gehe zu → Features“ (1571).
- [x] E2E: 1461, 1571, 1785, 2120, 2166 entfernt; 1015 gekürzt auf Features → Board → Details → Spalte schreibt die Datei → Referenz ziehen, mit `workflow-features.png` und `workflow-ticket.png` (Ticket 50).
- [x] `npm run check` grün.

## Comments

- Koordinator (2026-12-08): `ConfigSourceLine.test.ts` gedeckt durch ConfigSourceLine › „sagt im Repository, wo die Datei liegt …“ („Liegt im Repository: .minimap/workflow.json“), „zeigt eine kaputte Datei rot …“, „zeigt nach dem Speichern das Ergebnis, auch einen Fehler als Warnung“.
- Koordinator (2026-12-08): `NewTicketImages.test.ts`/`TicketImageView.test.ts` gedeckt durch NewTicketImages › „zeigt jedes Bild mit Nummer und Knopf zum Entfernen“ (Miniaturen, Alt-Texte „Bild 1“), „entfernt ein Bild, gibt seine Adresse frei …“; TicketImageView › „lädt das Bild … mit seinem Alt-Text“, „ohne Alt-Text heißt es „Bild 2““, „ein Klick öffnet das Bild in der Vorschau“.
- Koordinator (2026-12-08): `menu-template.test.ts` gedeckt durch › „schickt „Gehe zu“ mit dem Befehl an das Fenster“ (Eintrag „Features“ ruft `go(…, 'features')`) und die Listen der Einträge und der abgeschalteten Einträge.
- Koordinator (2026-12-08): `SunsetFeatureDialog`/`EditFeatureDialog` bleibt offen: Beide Dateien bestehen und laufen (Rückfragen, „Erst speichern oder verwerfen“, Fehler), aber keine prüft Esc (weder dass Esc beim Schreiben wartet noch dass Esc das Ticket lässt); die schreibgeschützten Details stehen nur in `TicketDetails.test.ts`, nicht in den beiden Dialogtests.

Aus `../research/tests/e2e-zu-unit-2026-12-08.md`. Das Layout der Liste (keine seitliche Rolle, Aktionszeile einzeilig, 640 px) bleibt im gekürzten 1015. Ticket quality/20 (Komplexität Workflow-Board) zerlegt dieselben Komponenten; die Tests hier vor oder mit dem Zerlegen schreiben.

### Umsetzung (2026-12-08)

Board, Details, Liste, Statusmenü, Bilder und Feature-Übersicht. Die Dialoge (`SunsetFeatureDialog`, `EditFeatureDialog`, `ConfigSourceLine`, `NewTicketImages`) und `menu-template.test.ts` lagen bei anderen Agenten; ihre Kriterien bleiben hier offen.

**Herausgezogen (reines TypeScript neben den Komponenten, Texte und Store-Abfragen als Parameter):**

- `board-view.ts` aus `WorkflowBoard.vue`: Filter (`filterTickets`, `filtersActive`, `closedHidden`), Spalten mit Archiv-Spalte (`boardColumns`), Liste (`listRows`), Zähler „braucht dich“/„läuft“ (`attentionItems`), Hinweise auf Karte und Zeile (`ticketHints`, `showKind`), erlaubte Spalten (`columnChoices`, auch von `TicketDetails.vue` genutzt), Spaltenerklärung (`columnInfoText`), Ziehen (`dragRefusal`, `canDrop`, `emptyColumnText`), Alt+←/→ (`keyMoveDirection`, `keyMovePlan`, `moveRefusalText`) und die Tasten N und / (`boardShortcut`; die Komponente liefert nur die DOM-Fakten).
- `ticket-view.ts` aus `TicketDetails.vue`, `TicketState.vue`, `TicketNotices.vue`, `TicketReferences.vue`, `TicketLink.vue`: nur lesen und warum (`ticketAccess`), Rückfrage vor dem Archivieren, Statuskommentar, Kriterienfortschritt, Fußhinweis des Hauptknopfs (`footerHint`), Tasten der Details (`detailsKey`), Text einer nicht gespeicherten Änderung (`pendingText`), Wort und Knöpfe der Karte (`cardState`, `nextSession`), Prüfung einer Dateireferenz (`referenceToAdd`), Chip/Fehler/Angebot an der Session (`sessionTicket`).
- `menu-keys.ts` und `popup-menu.ts` (Composable) aus `TicketStatusMenu.vue` und `BoardNewMenu.vue`: Tasten am Knopf und im Menü, Öffnen/Schließen und Klick daneben, vorher doppelt.
- `ticket-brief.ts` aus `TicketBrief.vue` (Bilder aus dem Text, Abschnitte, Schritte), `feature-list.ts` aus `FeatureList.vue` (sichtbare und gefundene Features, Zähler und Balken, Hinweise zum Basisordner, Strg/Cmd+F).
- Verhalten, Texte, Klassen und DOM unverändert: Vor dem Umbau und danach wurde das HTML von Board (10 Zustände), Details (7) und Übersicht (4) in happy-dom verglichen, ohne Unterschied. `stores/workflow.ts` ist unverändert.

**Tests:** Unit `board-view.test.ts` (33), `ticket-view.test.ts` (31), `menu-keys.test.ts` (5), `ticket-brief.test.ts` (6), `feature-list.test.ts` (9); Komponenten `WorkflowBoard.test.ts` (20), `TicketDetails.test.ts` (16), `TicketReferences.test.ts` (10), `TicketStatusMenu.test.ts` (7), `TicketImageView.test.ts` (5), `FeatureList.test.ts` (11), `TicketState.test.ts` (5), `TicketLink.test.ts` (4), `TicketNotices.test.ts` (5), `BoardNewMenu.test.ts` (4), `TicketBrief.test.ts` (3), `WorkflowView.test.ts` (3). Gemeinsame Testdaten in `workflow-fixture.ts` (Board „Alpha“ mit #01–#03 wie in der E2E-Umgebung).

**Abweichungen:** „Eingestellte zeigen“ gehört zur Feature-Übersicht und steht in `FeatureList.test.ts`, nicht in `WorkflowBoard.test.ts`. Die Wahl im Statusmenü ruft `api.workflow.update` mit `{ kind: 'status' }` (über `workflow.setStatus`); ein `api.workflow.setStatus` gibt es im Vertrag nicht.

**E2E-Fälle:**

- 1015: Die Komponenten decken jetzt Zeile der Übersicht, Spalten, Blocker-Text, Suche und Zähler, „Nur offene“ (Aufruf `setPreferences`), Liste mit Auswahl, Spaltenwahl, „Speichern gescheitert“ mit Rückstellung der Auswahl, fehlende und äußere Referenz (Hinweis statt Fehler), Doppelte, Entfernen mit Rückgängig, Konflikt und „Auf neuem Stand anwenden“, kein Kasten bei #03, Schließen nur mit Kriterien und Rückfrage, „Wieder öffnen“ und Referenz öffnet Vorschau. Bleibt E2E (gekürzt, Ticket 50): was in der Datei steht, Wächter, `settings.json`, Layout bei 1200 und 640 px, Fokus nach Enter, echtes Ziehen aus dem Explorer, Dateisuche und die beiden README-Bilder.
- 1461: Board- und Details-Teil abgedeckt (Archivieren mit Rückfrage und Esc, Zähler, „Archiviert · vorher …“, Archiv-Spalte in Board und Liste, Wiederherstellen, Schalter verschwindet ohne Archivierte, eingestelltes Feature ohne Anlegen und nur lesen, Wiederbeleben mit Vorwahl, Übersicht mit „Eingestellte zeigen“). „Neue Session“ im Board ruft `startBoardSession` (Alt+Klick mit Optionen) ist ebenfalls abgedeckt; der Start selbst mit Vertrauensfrage gehört zu den Start-Fällen. Die Dialoge Bearbeiten/Einstellen prüfen `EditFeatureDialog.test.ts` und `SunsetFeatureDialog.test.ts` (anderer Agent, dort abzuhaken), Dateiinhalte `src/main/workflow`. Damit löschbar, wenn die Dialogtests im Review halten.
- 1571: Alt+→ mit Hinweis und Rückgängig, „#03: Erst triagieren“, keine Spaltenwahl in Details und Liste abgedeckt. Offen: „Gehe zu → Features“ in `menu-template.test.ts` (nicht meine Datei, fehlt noch). Danach löschbar.
- 1785: nicht mein Teil (`ConfigSourceLine`).
- 2120: Details-Teil abgedeckt (`TicketImageView`: Laden über die API, Alt-Text, Klick öffnet die Vorschau; `TicketBrief`: Bilder unter „Was passiert“ ohne Markdown-Zeile). Offen: `NewTicketImages.test.ts` (anderer Agent); die Dateien in `assets/` prüfen `src/main/workflow/workflow.test.ts` („Screenshot am Bug“) und `src/main/workflow/images.test.ts`.
- 2166: abgedeckt (fünf `menuitemradio`, `aria-checked`, Wahl schreibt den Status; #05 mit `stage: build` und `needs-info` steht in „Klären“ und folgt dem neuen Status). Dass `stage` beim Schreiben entfällt und der Kommentar hinter dem Status bleibt, prüft `src/main/workflow/workflow.test.ts` (geprüft). Löschbar.

Übrig: `pendingNotice` im Store wiederholt `pendingText` (der Store blieb unberührt); einfache Bedingungen wie `canWork(ticket) && !column.archive` stehen noch im Template. Die Templates von `WorkflowBoard.vue` und `TicketDetails.vue` liegen weiter über den Schwellen von fallow (Ticket quality/20); hier wurde nur Logik herausgezogen, kein Template zerlegt.

- E2E entfernt (Koordinator, 2026-12-08): „archiviert Tickets, stellt das Feature ein und belebt es wieder (workflow-board/15, 16)“; „verschiebt mit „Rückgängig“ und hält ungeklärte Tickets in der Triage (workflow-board/31, 32, 38)“; „nimmt die Konfiguration aus .minimap/workflow.json und legt sie dort an (workflow-board/41)“; „hängt Bilder an einen neuen Bug und zeigt sie in den Details (workflow-board/42)“; „setzt den Status über das Menü und stellt ungeklärte Tickets vor ihre Spalte (workflow-board/43, 44)“. Das Kürzen von 1015 ist Ticket testing/56.

**Koordinator (2026-12-08):** Die Prüfung (Opus-Subagent, 2026-12-08) aller in 68489fe gestrichenen Fälle gegen die Regel aus Ticket 39 fand Lücken hinter gestrichenen Fällen dieses Tickets; sie sind mit Vitest geschlossen statt mit E2E: „Im Repository speichern“ und Vorlagen-Aktualisierung in `src/main/ipc/routes/workflow.test.ts`, der Einstell-Zweig von `setSunset` in `stores/workflow.sunset.test.ts`, „Gehe zu → Features“ in `EnvironmentView.features.test.ts`.

- 2026-12-18, Prüfung gegen ADR 0022 (testarchitektur/74): Alle Kriterien bis auf den Esc-Test der beiden Feature-Dialoge sind erledigt; dieser Rest ist im geteilten Dialog geprüft. Empfehlung: **schließen**, der Nutzer kann den Esc-Test je Dialog trotzdem verlangen.
  - Erledigt: `WorkflowBoard.test.ts`, `TicketDetails.test.ts`, `TicketReferences.test.ts`, `TicketStatusMenu.test.ts`, `ConfigSourceLine.test.ts`, `NewTicketImages.test.ts`, `TicketImageView.test.ts` bestehen unter `tests/unit/renderer/src/components/workflow/`. 1015 lebt als Journeys `tests/e2e/jobs/07-backlog-steuern/backlog-ueberblicken.e2e.mjs` (mit `readmeShot('workflow-features')`), `ticket-weiterschieben.e2e.mjs` (mit `workflow-ticket`) und `datei-an-ticket-haengen.e2e.mjs`; Layout bei 1200 und 640 px: `tests/e2e/eigenschaften/workflow-board-masse.e2e.mjs`.
  - Offene Box „Sunset-/EditFeatureDialog: Esc“: Beide Dialoge sitzen im geteilten `WorkflowDialog`; `WorkflowDialog.test.ts` prüft „schließt mit Esc (cancel, verhindert den Browser) und dem Knopf ×“ und „Esc und × sind gesperrt“ beim Schreiben (gelesen). `SunsetFeatureDialog.test.ts` und `EditFeatureDialog.test.ts` prüfen Esc nicht selbst. Schreibgeschützte Details: `TicketDetails.ssr.test.ts` (`class="read-only"` mit Grund). Das ist Beleg, kein eigener Test je Dialog.
  - Rest: keiner, wenn der geteilte Test genügt; sonst „je ein Esc-Fall in `SunsetFeatureDialog.test.ts` und `EditFeatureDialog.test.ts`“.
- 2026-12-18, Nutzer (über testarchitektur/74): Geschlossen wie empfohlen; der Esc-Test im geteilten `WorkflowDialog.test.ts` genügt.
