# Einordnung des Fenstervertrags: Board und Workflows samt Projektkarte

Stand: `eb2136528` (Worktree `feature-zielarchitektur-umbau-tickets`), 24. Dezember 2026; bis `94bcb55c0` hat sich unter `src/` nichts geändert. Die Einträge sind aus `contract` (`src/shared/contract/index.ts`) in Node geladen und gezählt; die Zahlen stimmen mit der Zeile „Board und Workflows (mit Projektkarte)“ im Plan überein (90 Anfragen, 3 Nachrichten, 7 Ereignisse). Ereignisse stehen nicht in der Tabelle, sondern in der Antwortform des Eintrags, zu dem sie gehören.

## Vertragsdateien, Routen und wer sie registriert

| Bereich im Vertrag | Vertragsdatei | Route | registriert von | Anfragen | Nachrichten | Ereignisse |
| --- | --- | --- | --- | --- | --- | --- |
| `workflowAssistant` | `workflow-assistant.ts` | `routes/workflow-assistant.ts` | Kern | 1 | 0 | 0 |
| `workflow` | `workflow.ts`, `workflow-review.ts`; Schemas in `workflow-values.ts`, `workflow-templates.ts` | `routes/workflow.ts`, `quick-accept.ts`, `review-assets.ts`, `feature-autopilot.ts` | Kern | 49 | 3 | 4 |
| `workflows` | `workflows.ts`; Schemas in `workflow-skills.ts` | `routes/workflows.ts` | Kern | 18 | 0 | 0 |
| `workflowRuns` | `workflow-runs.ts` | `routes/workflow-runs.ts` | Kern | 14 | 0 | 1 |
| `workflowImport` | `workflow-import.ts` | `routes/workflow-import.ts` | Kern | 5 | 0 | 1 |
| `projectMap` | `project-map.ts` | `routes/project-map.ts` | Kern | 3 | 0 | 1 |
| **Summe** | | | | **90** | **3** | **7** |

## Zusammenfassung

### Zahl der Einträge je Einordnung

| Einordnung | Einträge |
| --- | --- |
| lesend | 33 |
| schreibend | 40 |
| nur Mensch | 7 |
| navigate | 1 |
| teilen | 1 |
| fensterprivat | 2 |
| Strom-Ende | 1 |
| offen | 8 |
| **aufrufbar gesamt** | **93** |

Die offenen Zeilen sind entschieden; den Ausgang je Zeile nennt der Nachtrag am Ende.

- **Vergleich mit dem Plan** (84 fachlich, 2 fensterprivat, 7 unklar): Hier werden 83 Einträge eine Operation oder Teil einer (33 lesend, 40 schreibend, 7 nur Mensch, 1 navigate, 1 teilen, 1 Strom-Ende), 2 bleiben fensterprivat, 8 sind offen. Der Plan zählt nur und nennt seine sieben unklaren nicht einzeln (als Beispiel nur `workflowImport.choose`); ein Abgleich je Eintrag ist darum nicht möglich.
- **Kein Eintrag ist tot.** Jede Kennung hat einen Treffer unter `src/renderer` (Textsuche je Kennung; `recheckFiles` und `unlinkFeatureSession` von Hand nachgesehen).
- **Kein Eintrag nimmt die Umgebung als Argument.** Alle 93 lesen sie vom rufenden Fenster (`environmentPathIn(registry)` oder `registry.environmentOf(sender)`); die Spalte „Umgebung“ nennt, wo dazu Zustand je Fenster kommt.
- **Keine Kern-Erweiterung:** Alle sechs Bereiche registriert der Kern (`src/main/ipc/routes/`).
- **Keine Route startet selbst eine Session.** Mittelbar starten welche: Läufe von Workflows über ihre Executoren (`workflowRuns.start`, `repeat`, `catchUp`, `activate`), die Autopilot-Marke (`workflow.setFeatureAutopilot`) und die unabhängige Prüfung (`workflow.setIndependentReview`).
- **Wie gelesen:** Vertrag und Routen-Handler aller 93 Einträge sind gelesen. `workflow-review.ts` hat keine Kommentare; die 23 Einträge der Prüfung sind nach Name, Schema und Handler eingeordnet, die Dienste dahinter (`src/main/workflow/`) nur für `decide`, `createFeature` und die Vorlagen. Für `workflowRuns` sind `monitor/index.ts`, `policy/index.ts` und `triggers/index.ts` in Auszügen gelesen. Die Wirkung der Executoren auf Sessions ist nicht nachverfolgt.

### Offen: Fragen und Empfehlungen

- **O1 · `workflow.openTicketFile`, `workflow.openTicketImage`** (dieselbe Frage in Git und Dateien). Frage: Ist „mit dem Programm des Systems öffnen“ eine Operation? Die Regeln nennen es nicht: kein Dialog, kein Slot, aber eine Wirkung nur auf dem Bildschirm des Menschen. **Empfehlung:** fensterprivat (wird keine Operation). Was ein Aufrufer ohne Fenster davon braucht, ist der Pfad der geltenden Fassung; dafür eine kleine lesende Operation (`workflow.ticketCopy`: Worktree und Pfad der geltenden Datei), die auch `showTicketCopy` nutzt.
- **O2 · `workflowRuns.start`, `workflowRuns.control`.** Frage: Der Start erteilt mit `keys` zugleich die Rechte des Wirkungsplans, und `control` erteilt in einer seiner zwölf Arten (`intercept` mit `authorize`) einem Eingreifer eine Zustimmung. Nach der Regel „erteilt Rechte“ wären beide nur für den Menschen; dann könnte kein Agent und keine CLI einen Workflow starten, pausieren oder stoppen (gegen A4 und A20). **Empfehlung:** teilen. Eine Operation `workflowRuns.grant` (nur Mensch) erteilt die Rechte einer Fassung, auch für aufgerufene Workflows und für einen Eingreifer; `workflowRuns.start` wird schreibend mit `control` und antwortet ohne Freigabe mit `denied`, so wie `repeat` es heute schon hält; `control` wird schreibend und verliert `authorize`. `activate` und `testService` stehen in der Tabelle als nur Mensch; mit `grant` könnten auch sie schreibend werden, das entscheidet dieselbe Frage.
- **O3 · `workflow.pendingLinks`, `rememberLink`, `forgetLink`.** Frage: Sind die vorgemerkten Verknüpfungen Fachliches oder Hilfszustand der Oberfläche? Sie liegen nur im Speicher des Hauptprozesses, gelten je Umgebung für alle Fenster und überstehen keinen Neustart; die Oberfläche merkt sich damit, was sie nach einem gescheiterten Schreiben noch einmal versuchen will. **Empfehlung:** fensterprivat lassen und nicht in den Katalog nehmen. Sobald `sessions.start` im Kern das Verknüpfen selbst wiederholt, entfallen alle drei.
- **O4 · `workflowAssistant.ask`.** Frage: Der Handler fragt vor jedem Lauf in einem nativen Dialog, ob Anweisung und Ordner an den Anbieter gehen dürfen. Bleibt diese Zustimmung je Aufruf beim Menschen, oder wird der Assistent eine Operation für jeden Aufrufer mit `control`? **Empfehlung:** teilen wie bei einem Dialog: Das Fenster fragt selbst vor dem Aufruf (fensterprivat), die Operation ist schreibend mit `control` (ein Lauf zum Modell ohne Composer, A6) und führt für andere Aufrufer keinen Dialog.

### Weitere Punkte für die Tickets (nicht als offen gezählt)

- **Stufe für `navigate`:** A11 nennt für diese Wirkung keine Stufe, und im Katalog trägt sie heute keine Operation (`view.windows`, `view.show` und `view.capture` sind `read`). Vorschlag hier: `control`, weil der Eintrag ändert, was der Mensch in seinem Fenster sieht; die Alternative ist `see`. Eine Entscheidung für alle Bereiche. Betrifft `workflow.showTicketCopy`.
- **Abnahme als Kandidat für A23:** `workflow.decide`, `workflow.quickAccept`, `workflow.adoptReview` entscheiden über ein Ticket. Nach den Regeln sind sie schreibend mit `control`. Ob eine Abnahme dem Menschen vorbehalten bleibt, steht nicht im Plan; es hält den Umzug nicht auf, das Merkmal lässt sich später setzen. Ebenso `workflow.setFeatureAutopilot` (stellt Arbeit auf Autopilot).
- **Schalter als Einstellungen:** `workflow.setReviewHistory`, `workflow.setIndependentReview` und die Konfiguration des Boards sind Kandidaten für die Schicht der Einstellungen (A14); bis dahin eigene Operationen.
- **Tiefe Bindung an ein Fenster**, die vor dem Umzug zu lösen ist: (1) `workflowRuns.*`: Der Monitor je Umgebung entsteht beim ersten Aufruf aus einem Fenster, tickt alle 5 s nur, solange ein Fenster die Umgebung zeigt, und reicht die `WindowConnection` bis in `start`, `control`, `repeat`, `catchUp`, `testService`. (2) `workflowImport.*`: Die gewählte Quelle hängt als Token am Fenster. (3) `quickAccept` und `undoQuick`: Token der Rücknahme je Verbindung. (4) `workflow.ticketImage`: Adresse je Seite. (5) `workflow.show` und `projectMap.show`: Wächter je Fenster.
- **Antwort nur als Ereignis:** `workflow.show` → `snapshot`. Dazu vier Einträge mit Ergebnis und einem Zustandskanal (`config`, `templates`, `pendingLinks`, `projectMap.show`) und die Liste der Läufe, deren Kanal `workflowRuns.changed` nur eine Revision nennt („lies neu“).
- **Gemischte Einträge:** Wo ein Eintrag je nach Eingabe liest oder schreibt, gilt die stärkste Wirkung. Wo eine Art Rechte erteilt und die Regel den ganzen Eintrag dem Menschen vorbehielte, steht er als offen bei O2 (`workflowRuns.start`, `workflowRuns.control`).

### Vorschlag für den Schnitt in Tickets

Zwölf Gruppen, keine über 15 Operationen. B1 bis B8 sind ohne Vorarbeit umziehbar, sobald der Katalog Ströme kennt (B1 braucht sie). B9 und B10 setzen voraus, dass der Monitor der Läufe ohne Fenster lebt; B10 dazu die Antwort zu O2; B11, dass der Import einen Pfad statt eines Tokens nimmt; B12 wartet auf die Antworten zu O1, O3 und O4.
Die Zahlen zählen heutige Einträge; geteilte Einträge (`workflowRuns.start` mit `grant`, `workflowImport.choose`) und die neue Operation aus O1 kommen dazu.

| Gruppe | Operationen | Kennungen |
| --- | --- | --- |
| **B1** Board und Projektkarte lesen | 10 | `workflow.reviewHistory`, `workflow.show`, `workflow.config`, `workflow.checkRoot`, `workflow.ticketImage`, `workflow.templates`, `workflow.planTemplates`, `workflow.existing`, `projectMap.show`, `projectMap.plans` |
| **B2** Prüfung lesen | 10 | `workflow.pointEvidence`, `workflow.pointAsset`, `workflow.extraChoices`, `workflow.returnHistory`, `workflow.recheckFiles`, `workflow.independentReview`, `workflow.runbook`, `workflow.reviewNotes`, `workflow.reviewDesign`, `workflow.assignment` |
| **B3** Tickets und Features schreiben | 10 | `workflow.update`, `workflow.createTicket`, `workflow.createFeature`, `workflow.editFeature`, `workflow.linkFeatureSession`, `workflow.linkEpicSession`, `workflow.unlinkFeatureSession`, `workflow.assignEpic`, `workflow.setFeatureAutopilot`, `workflow.sunsetFeature` |
| **B4** Konfiguration, Vorlagen und Schalter schreiben | 7 | `workflow.setReviewHistory`, `workflow.setIndependentReview`, `workflow.saveConfig`, `workflow.storeConfigInRepo`, `workflow.saveTemplate`, `workflow.deleteTemplate`, `workflow.seedTemplates` |
| **B5** Prüfung und Abnahme schreiben | 10 | `workflow.quickAccept`, `workflow.undoQuick`, `workflow.reportBug`, `workflow.changePointEvidence`, `workflow.chooseExtra`, `workflow.decide`, `workflow.adoptReview`, `workflow.saveRunbook`, `workflow.changeReviewNotes`, `workflow.beginAssignment` |
| **B6** Workflow-Bibliothek lesen | 5 | `workflows.inspect`, `workflows.exportFile`, `workflows.list`, `workflows.open`, `workflows.version` |
| **B7** Workflow-Bibliothek schreiben | 9 | `workflows.importDraft`, `workflows.create`, `workflows.save`, `workflows.copy`, `workflows.rename`, `workflows.archive`, `workflows.remove`, `workflows.publish`, `workflows.restore` |
| **B8** Workflow als Skill | 4 | `workflows.skillState`, `workflows.skillWrite` (nur Mensch), `workflows.skillRename` (nur Mensch), `workflows.skillRemove` (nur Mensch) |
| **B9** Läufe lesen | 5 | `workflowRuns.basis`, `workflowRuns.list`, `workflowRuns.agents`, `workflowRuns.preview`, `workflowRuns.triggers` |
| **B10** Läufe starten und steuern | 9 | `workflowRuns.repeat`, `workflowRuns.testService` (nur Mensch), `workflowRuns.start` (offen), `workflowRuns.control` (offen), `workflowRuns.revoke` (nur Mensch), `workflowRuns.saveSecret` (nur Mensch), `workflowRuns.activate` (nur Mensch), `workflowRuns.deactivate`, `workflowRuns.catchUp` |
| **B11** Import | 4 | `workflowImport.choose` (teilen), `workflowImport.survey`, `workflowImport.preview`, `workflowImport.run` |
| **B12** Einordnung durch den Nutzer und Fensternahes | 7 | `workflowAssistant.ask` (offen), `workflow.openTicketFile` (offen), `workflow.showTicketCopy` (navigate), `workflow.openTicketImage` (offen), `workflow.pendingLinks` (offen), `workflow.rememberLink` (offen), `workflow.forgetLink` (offen) |
| *ohne Ticket für eine Operation* | 3 | `workflow.releaseTicketImage` (fensterprivat), `workflowImport.release` (fensterprivat), `projectMap.hide` (Strom-Ende) |

## Tabelle

Lesart: **Stufe** nach A11 (`see` für Lesen, `control` für Schreiben; „nur `owner`“ ist das Merkmal aus A23). **Antwortform** nennt bei einem Strom das heutige Ereignis. **Umgebung** sagt, woher der Eintrag den Ordner nimmt. **Strom-Ende** heißt: Der Eintrag wird das Abmelden eines Stroms und bekommt keine eigene Operation. In Klammern am Ende der Bemerkung: Art des Eintrags und ob er heute `reads: true` trägt; die Marke ist nicht die Einordnung.

### `workflowAssistant` (Kern)

| Kennung | Zweck | Einordnung | Stufe | Antwortform | Umgebung | Bemerkung | Gruppe |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `workflowAssistant.ask` | Assistent schlägt Änderungen oder Hinweise zum Workflow vor | offen | `control` (Vorschlag) | Ergebnis | vom Fenster, dazu Zustand je Fenster | Frage O4. Öffnet vor jedem Lauf einen nativen Dialog „Erlauben“ und startet dann einen Lauf zum Modell (CLI-Aufruf, keine Session); schreibt nichts. Bricht ab, wenn das Fenster endet. (Anfrage, ohne `reads`) | B12 |

### `workflow` (Kern)

| Kennung | Zweck | Einordnung | Stufe | Antwortform | Umgebung | Bemerkung | Gruppe |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `workflow.quickAccept` | Nimmt ein Ticket nach bestandener Prüfung schnell ab | schreibend | `control` | Ergebnis | vom Fenster, dazu Zustand je Fenster | Hält das Token der Rücknahme je Verbindung (`WeakMap` in `quick-accept.ts`). Abnahme: Kandidat für A23, siehe „Weitere Punkte“. (Anfrage, ohne `reads`) | B5 |
| `workflow.undoQuick` | Nimmt die schnelle Abnahme über ihr Token zurück | schreibend | `control` | Ergebnis | vom Fenster, dazu Zustand je Fenster | Das Token gilt nur in der Verbindung, die abnahm. (Anfrage, ohne `reads`) | B5 |
| `workflow.reportBug` | Legt aus der Prüfung ein Bug-Ticket an | schreibend | `control` | Ergebnis | vom Fenster | Stößt danach das Board neu an. (Anfrage, ohne `reads`) | B5 |
| `workflow.reviewHistory` | Liest den Prüfverlauf der Umgebung und seinen Schalter | lesend | `see` | Ergebnis | vom Fenster |  (Anfrage, mit `reads`) | B1 |
| `workflow.setReviewHistory` | Schaltet das Führen des Prüfverlaufs ein oder aus | schreibend | `control` | Ergebnis | vom Fenster | Schalter je Umgebung; Kandidat für eine Einstellung der Geltung `folder` (A14). (Anfrage, ohne `reads`) | B4 |
| `workflow.pointEvidence` | Liest die Belege zu den Prüfpunkten eines Tickets | lesend | `see` | Ergebnis | vom Fenster |  (Anfrage, mit `reads`) | B2 |
| `workflow.pointAsset` | Liest ein Beleg-Bild eines Prüfpunkts | lesend | `see` | Ergebnis | vom Fenster | Antwort mit Bytes. (Anfrage, mit `reads`) | B2 |
| `workflow.changePointEvidence` | Ändert die Belege eines Prüfpunkts | schreibend | `control` | Ergebnis | vom Fenster |  (Anfrage, ohne `reads`) | B5 |
| `workflow.extraChoices` | Liest Entscheidungen zu Änderungen außerhalb des Auftrags | lesend | `see` | Ergebnis | vom Fenster |  (Anfrage, mit `reads`) | B2 |
| `workflow.chooseExtra` | Speichert die Entscheidung zu einer solchen Änderung | schreibend | `control` | Ergebnis | vom Fenster | Ein Einwand kommt zusätzlich in den Prüfverlauf. (Anfrage, ohne `reads`) | B5 |
| `workflow.returnHistory` | Liest die Rückgaben eines Tickets | lesend | `see` | Ergebnis | vom Fenster |  (Anfrage, mit `reads`) | B2 |
| `workflow.recheckFiles` | Nennt die seit der letzten Rückgabe geänderten Dateien | lesend | `see` | Ergebnis | vom Fenster | Ein Aufrufer in der Oberfläche (`use-recheck.ts`). (Anfrage, mit `reads`) | B2 |
| `workflow.decide` | Nimmt ein Ticket ab oder gibt es zurück | schreibend | `control` | Ergebnis | vom Fenster | Abnahme: Kandidat für A23. Startet keine Session; `handedOff` meldet nur die Übergabe der Notizen. Stößt das Board neu an. (Anfrage, ohne `reads`) | B5 |
| `workflow.adoptReview` | Übernimmt das Prüfergebnis einer nativen Session ins Ticket | schreibend | `control` | Ergebnis | vom Fenster |  (Anfrage, ohne `reads`) | B5 |
| `workflow.independentReview` | Liest Stand und Bericht der unabhängigen Prüfung | lesend | `see` | Ergebnis | vom Fenster |  (Anfrage, mit `reads`) | B2 |
| `workflow.setIndependentReview` | Schaltet die unabhängige Prüfung der Umgebung | schreibend | `control` | Ergebnis | vom Fenster | Eingeschaltet starten Prüfläufe im Hintergrund (Läufe zum Modell, A6); Kandidat für eine Einstellung (A14). (Anfrage, ohne `reads`) | B4 |
| `workflow.runbook` | Liest den Prüfablauf eines Tickets | lesend | `see` | Ergebnis | vom Fenster |  (Anfrage, mit `reads`) | B2 |
| `workflow.saveRunbook` | Speichert den Prüfablauf eines Tickets | schreibend | `control` | Ergebnis | vom Fenster |  (Anfrage, ohne `reads`) | B5 |
| `workflow.reviewNotes` | Liest die Prüfnotizen eines Tickets | lesend | `see` | Ergebnis | vom Fenster |  (Anfrage, mit `reads`) | B2 |
| `workflow.changeReviewNotes` | Legt Prüfnotizen an, ändert oder veröffentlicht sie | schreibend | `control` | Ergebnis | vom Fenster | Die Route schreibt den Autor fest als `human`; im Katalog kommt er vom Aufrufer. (Anfrage, ohne `reads`) | B5 |
| `workflow.reviewDesign` | Nennt den Entwurf, den ein Ticket prüft | lesend | `see` | Ergebnis | vom Fenster |  (Anfrage, mit `reads`) | B2 |
| `workflow.assignment` | Liest ursprünglichen und aktuellen Auftrag eines Tickets | lesend | `see` | Ergebnis | vom Fenster |  (Anfrage, mit `reads`) | B2 |
| `workflow.beginAssignment` | Hält den Auftrag eines Tickets zum Beginn fest | schreibend | `control` | Ergebnis | vom Fenster |  (Anfrage, ohne `reads`) | B5 |
| `workflow.show` | Zeigt das Board der Umgebung und beobachtet es | lesend | `see` | Strom (heute `workflow.snapshot`) | vom Fenster, dazu Zustand je Fenster | Antwortet heute nichts; der Stand kommt nur als Ereignis. Startet den Wächter des Basisordners und das Beobachten der Vorlagen für dieses Fenster. (Anfrage, mit `reads`) | B1 |
| `workflow.config` | Liest die Konfiguration des Boards und ihre Herkunft | lesend | `see` | Strom (heute Ergebnis, Änderungen als `workflow.configChanged`) | vom Fenster |  (Anfrage, mit `reads`) | B1 |
| `workflow.saveConfig` | Speichert die Konfiguration des Boards | schreibend | `control` | Ergebnis | vom Fenster | Schreibt lokal oder `.minimap/workflow.json`, nur über den gelesenen Stand. (Anfrage, ohne `reads`) | B4 |
| `workflow.storeConfigInRepo` | Legt `.minimap/workflow.json` aus der lokalen Konfiguration an | schreibend | `control` | Ergebnis | vom Fenster |  (Anfrage, ohne `reads`) | B4 |
| `workflow.checkRoot` | Prüft einen Basisordner, ohne zu speichern | lesend | `see` | Ergebnis | vom Fenster |  (Anfrage, mit `reads`) | B1 |
| `workflow.update` | Ändert ein Ticket: Spalte, Kriterien, Status, Verknüpfungen | schreibend | `control` | Ergebnis | vom Fenster | Eine Art der Änderung verknüpft eine Session (`linkSession`); gestartet wird keine. Stößt das Board neu an. (Anfrage, ohne `reads`) | B3 |
| `workflow.createTicket` | Legt ein Ticket an, bei Bugs mit Bildern | schreibend | `control` | Ergebnis | vom Fenster | Eingabe mit Bytes (Bilder). (Anfrage, ohne `reads`) | B3 |
| `workflow.ticketImage` | Liefert ein im Ticket verlinktes Bild | lesend | `see` | Ergebnis | vom Fenster, dazu Zustand je Fenster | Antwortet heute mit einer Adresse `minimap-image://`, die nur in dieser Seite gilt; die Operation braucht Bytes. (Anfrage, mit `reads`) | B1 |
| `workflow.releaseTicketImage` | Gibt die Bildadresse des Fensters wieder frei | fensterprivat | – | – | nur Fenster | Entfällt mit Bytes statt Adresse. (Nachricht, mit `reads`) | – |
| `workflow.openTicketFile` | Öffnet die Ticketdatei eines Worktrees im Programm des Systems | offen | offen | Ergebnis | vom Fenster | Frage O1. Den Pfad bestimmt der Hauptprozess. (Anfrage, ohne `reads`) | B12 |
| `workflow.showTicketCopy` | Zeigt die Ticketdatei eines Worktrees in der Vorschau | navigate | `control` (Vorschlag) | Ergebnis | vom Fenster, dazu Zustand je Fenster | Nimmt `slot`; der Inhalt kommt über `preview.update`. Ohne Fenster `no-window`. (Anfrage, mit `reads`) | B12 |
| `workflow.openTicketImage` | Öffnet ein Ticketbild eines Worktrees im Programm des Systems | offen | offen | Ergebnis | vom Fenster | Frage O1. (Anfrage, ohne `reads`) | B12 |
| `workflow.createFeature` | Legt ein Feature mit `spec.md` an | schreibend | `control` | Ergebnis | vom Fenster | Mit `startSession` entsteht nur das Ticket „Erstes Konzept“; die Session startet die Oberfläche danach selbst. Startet den Wächter eines neuen Basisordners. (Anfrage, ohne `reads`) | B3 |
| `workflow.editFeature` | Ändert Name, Beschreibung, Epic, Autopilot-Marke eines Features | schreibend | `control` | Ergebnis | vom Fenster |  (Anfrage, ohne `reads`) | B3 |
| `workflow.linkFeatureSession` | Verknüpft eine Session mit einem Feature | schreibend | `control` | Ergebnis | vom Fenster |  (Anfrage, ohne `reads`) | B3 |
| `workflow.linkEpicSession` | Verknüpft eine Session mit einem Epic | schreibend | `control` | Ergebnis | vom Fenster | Schreibt nur ins Profil (`epic-sessions.json`), nie ins Repository. (Anfrage, ohne `reads`) | B3 |
| `workflow.unlinkFeatureSession` | Löst Sessions von einem Feature | schreibend | `control` | Ergebnis | vom Fenster |  (Anfrage, ohne `reads`) | B3 |
| `workflow.assignEpic` | Setzt oder entfernt das Epic mehrerer Features | schreibend | `control` | Ergebnis | vom Fenster |  (Anfrage, ohne `reads`) | B3 |
| `workflow.setFeatureAutopilot` | Setzt die Autopilot-Marke an Features oder einem Epic | schreibend | `control` | Ergebnis | vom Fenster | Mittelbar: Der Autopilot nimmt die Tickets danach auf und startet dafür Sessions. Kandidat für A23, siehe „Weitere Punkte“. (Anfrage, ohne `reads`) | B3 |
| `workflow.sunsetFeature` | Stellt ein Feature ein oder belebt es wieder | schreibend | `control` | Ergebnis | vom Fenster |  (Anfrage, ohne `reads`) | B3 |
| `workflow.pendingLinks` | Liest gescheiterte Verknüpfungen von Sessions mit Tickets | offen | offen | Strom (heute Ergebnis, Änderungen als `workflow.pendingLinksChanged`) | vom Fenster | Frage O3. Liegt nur im Speicher des Hauptprozesses, je Umgebung. (Anfrage, mit `reads`) | B12 |
| `workflow.rememberLink` | Merkt eine gescheiterte Verknüpfung vor | offen | offen | Ergebnis | vom Fenster | Frage O3. (Nachricht, ohne `reads`) | B12 |
| `workflow.forgetLink` | Verwirft eine vorgemerkte Verknüpfung | offen | offen | Ergebnis | vom Fenster | Frage O3. (Nachricht, ohne `reads`) | B12 |
| `workflow.templates` | Liest die Session-Vorlagen aus Repository und Profil | lesend | `see` | Strom (heute Ergebnis, Änderungen als `workflow.templatesChanged`) | vom Fenster | Beobachtet wird erst ab `workflow.show`. (Anfrage, mit `reads`) | B1 |
| `workflow.saveTemplate` | Schreibt eine Session-Vorlage | schreibend | `control` | Ergebnis | vom Fenster | Nach `.minimap/templates/` oder ins Profil (`origin`). (Anfrage, ohne `reads`) | B4 |
| `workflow.deleteTemplate` | Löscht eine Session-Vorlage | schreibend | `control` | Ergebnis | vom Fenster |  (Anfrage, ohne `reads`) | B4 |
| `workflow.planTemplates` | Sagt, welche eingebauten Vorlagen angelegt würden | lesend | `see` | Ergebnis | vom Fenster |  (Anfrage, mit `reads`) | B1 |
| `workflow.seedTemplates` | Legt die eingebauten Vorlagen als Dateien an | schreibend | `control` | Ergebnis | vom Fenster |  (Anfrage, ohne `reads`) | B4 |
| `workflow.existing` | Prüft, welche referenzierten Dateien es gibt | lesend | `see` | Ergebnis | vom Fenster |  (Anfrage, mit `reads`) | B1 |

### `workflows` (Kern)

| Kennung | Zweck | Einordnung | Stufe | Antwortform | Umgebung | Bemerkung | Gruppe |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `workflows.inspect` | Prüft einen Import-Text und nennt seine Voraussetzungen | lesend | `see` | Ergebnis | vom Fenster |  (Anfrage, mit `reads`) | B6 |
| `workflows.exportFile` | Liefert einen Workflow als XML, Paket oder Markdown | lesend | `see` | Ergebnis | vom Fenster | Liefert Text; den Speicherdialog führt die Oberfläche woanders. (Anfrage, mit `reads`) | B6 |
| `workflows.importDraft` | Legt einen importierten Workflow als Entwurf an | schreibend | `control` | Ergebnis | vom Fenster | Schreiben je Projekt nacheinander (`serially`). (Anfrage, ohne `reads`) | B7 |
| `workflows.list` | Listet die Workflows der Umgebung | lesend | `see` | Ergebnis | vom Fenster |  (Anfrage, mit `reads`) | B6 |
| `workflows.open` | Liest den Entwurf eines Workflows | lesend | `see` | Ergebnis | vom Fenster |  (Anfrage, mit `reads`) | B6 |
| `workflows.version` | Liest eine veröffentlichte Fassung eines Workflows | lesend | `see` | Ergebnis | vom Fenster |  (Anfrage, mit `reads`) | B6 |
| `workflows.create` | Legt einen Workflow an | schreibend | `control` | Ergebnis | vom Fenster |  (Anfrage, ohne `reads`) | B7 |
| `workflows.save` | Speichert den Entwurf eines Workflows | schreibend | `control` | Ergebnis | vom Fenster |  (Anfrage, ohne `reads`) | B7 |
| `workflows.copy` | Kopiert einen Workflow | schreibend | `control` | Ergebnis | vom Fenster |  (Anfrage, ohne `reads`) | B7 |
| `workflows.rename` | Benennt einen Workflow um | schreibend | `control` | Ergebnis | vom Fenster |  (Anfrage, ohne `reads`) | B7 |
| `workflows.archive` | Archiviert einen Workflow oder holt ihn zurück | schreibend | `control` | Ergebnis | vom Fenster |  (Anfrage, ohne `reads`) | B7 |
| `workflows.remove` | Löscht einen Workflow | schreibend | `control` | Ergebnis | vom Fenster |  (Anfrage, ohne `reads`) | B7 |
| `workflows.publish` | Veröffentlicht eine unveränderliche Fassung | schreibend | `control` | Ergebnis | vom Fenster |  (Anfrage, ohne `reads`) | B7 |
| `workflows.restore` | Stellt eine Fassung als Entwurf wieder her | schreibend | `control` | Ergebnis | vom Fenster |  (Anfrage, ohne `reads`) | B7 |
| `workflows.skillState` | Zeigt Zustand und Diff des Workflows als Skill | lesend | `see` | Ergebnis | vom Fenster | Ohne Umgebung `folder-not-open`. (Anfrage, mit `reads`) | B8 |
| `workflows.skillWrite` | Schreibt den Workflow als Skill-Ordner | nur Mensch | `control`, nur `owner` | Ergebnis | vom Fenster | Schreibt `.claude/skills/` und `.agents/skills/`, Projektdateien von Agentenwerkzeugen (ADR 0035, ADR 0028: nur auf Klick, mit Diff). (Anfrage, ohne `reads`) | B8 |
| `workflows.skillRename` | Benennt den Skill-Ordner nach dem Workflow um | nur Mensch | `control`, nur `owner` | Ergebnis | vom Fenster | Wie `skillWrite`. (Anfrage, ohne `reads`) | B8 |
| `workflows.skillRemove` | Entfernt Skill-Ordner mit dem Marker des Workflows | nur Mensch | `control`, nur `owner` | Ergebnis | vom Fenster | Wie `skillWrite`. (Anfrage, ohne `reads`) | B8 |

### `workflowRuns` (Kern)

| Kennung | Zweck | Einordnung | Stufe | Antwortform | Umgebung | Bemerkung | Gruppe |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `workflowRuns.basis` | Liest die Belegbasis eines Laufs gegen einen Commit | lesend | `see` | Ergebnis | vom Fenster, dazu Zustand je Fenster |  (Anfrage, mit `reads`) | B9 |
| `workflowRuns.repeat` | Wiederholt einen Prüflauf für ein Ticket | schreibend | `control` | Ergebnis + Strom (heute `workflowRuns.changed`) | vom Fenster, dazu Zustand je Fenster | Startet einen Lauf; dessen Aufträge laufen über Executoren (Sessions und CLI-Aufrufe, im Einzelnen nicht geprüft). Erteilt nie Freigaben (Kommentar an `repeat`). (Anfrage, ohne `reads`) | B10 |
| `workflowRuns.list` | Listet die Läufe mit Prüfpunkten und Verbrauch | lesend | `see` | Strom (heute Ergebnis, dazu `workflowRuns.changed` Teil `runs`) | vom Fenster, dazu Zustand je Fenster |  (Anfrage, mit `reads`) | B9 |
| `workflowRuns.agents` | Nennt, womit ein Auftrag gerade starten kann | lesend | `see` | Ergebnis | vom Fenster |  (Anfrage, mit `reads`) | B9 |
| `workflowRuns.preview` | Rechnet den Wirkungsplan einer Fassung samt aufgerufener Workflows | lesend | `see` | Ergebnis | vom Fenster, dazu Zustand je Fenster |  (Anfrage, mit `reads`) | B9 |
| `workflowRuns.testService` | Führt einen einzelnen Dienstschritt zur Probe aus | nur Mensch | `control`, nur `owner` | Ergebnis + Strom (`workflowRuns.changed`) | vom Fenster, dazu Zustand je Fenster | Erteilt mit `keys` eine Freigabe für den Probelauf (`policy.approve`) und verlangt `confirmed: true`; wirkt nach außen. (Anfrage, ohne `reads`) | B10 |
| `workflowRuns.start` | Startet einen Lauf eines veröffentlichten Workflows | offen | `control` (nach dem Teilen) | Ergebnis + Strom (`workflowRuns.changed`) | vom Fenster, dazu Zustand je Fenster | Frage O2. Startet den Lauf und erteilt zugleich mit `keys` die Rechte des Wirkungsplans (`consent.approve`, `ledger.grant`). Aufträge des Laufs starten Sessions über Executoren. (Anfrage, ohne `reads`) | B10 |
| `workflowRuns.control` | Steuert einen Lauf: pausieren, stoppen, antworten, wiederholen | offen | `control` (nach dem Teilen) | Ergebnis + Strom (`workflowRuns.changed`) | vom Fenster, dazu Zustand je Fenster | Frage O2. Elf Arten steuern nur (`pause`, `resume`, `stop`, `cancel`, `restart`, `fork`, `compensate`, `answer`, `retry`, `reconcile`, `intercept` mit `skip`); `intercept` mit `authorize` erteilt einem Eingreifer eine Zustimmung. (Anfrage, ohne `reads`) | B10 |
| `workflowRuns.revoke` | Entzieht einem Workflow die erteilten Rechte | nur Mensch | `control`, nur `owner` | Ergebnis | vom Fenster, dazu Zustand je Fenster | `ledger.grant(file, [])`; A23 nennt das Widerrufen von Freigaben. (Anfrage, ohne `reads`) | B10 |
| `workflowRuns.saveSecret` | Speichert ein Geheimnis für Workflows verschlüsselt | nur Mensch | `control`, nur `owner` | Ergebnis | vom Fenster, dazu Zustand je Fenster | Anmeldedaten. (Anfrage, ohne `reads`) | B10 |
| `workflowRuns.triggers` | Liest die Aktivierungen der Auslöser | lesend | `see` | Strom (heute Ergebnis, dazu `workflowRuns.changed` Teil `triggers`) | vom Fenster, dazu Zustand je Fenster | Ohne `reads`, die Route liest aber nur (`triggers.status()`). (Anfrage, ohne `reads`) | B9 |
| `workflowRuns.activate` | Aktiviert den Auslöser eines Workflows | nur Mensch | `control`, nur `owner` | Ergebnis | vom Fenster, dazu Zustand je Fenster | Aktiviert und erteilt dabei mit `keys` die Rechte (`approveActivation`). Danach starten Läufe von selbst. (Anfrage, ohne `reads`) | B10 |
| `workflowRuns.deactivate` | Pausiert die Aktivierung eines Workflows | schreibend | `control` | Ergebnis | vom Fenster, dazu Zustand je Fenster | Mindert nur; kein Entzug der Rechte (das ist `revoke`). (Anfrage, ohne `reads`) | B10 |
| `workflowRuns.catchUp` | Entscheidet über verpasste Auslöser | schreibend | `control` | Ergebnis | vom Fenster, dazu Zustand je Fenster | Kann einen Lauf starten. (Anfrage, ohne `reads`) | B10 |

### `workflowImport` (Kern)

| Kennung | Zweck | Einordnung | Stufe | Antwortform | Umgebung | Bemerkung | Gruppe |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `workflowImport.choose` | Öffnet den Ordnerdialog und liest die gewählte Quelle | teilen | `see` (Operation) | Ergebnis | vom Fenster, dazu Zustand je Fenster | Dialog fensterprivat; dazu eine lesende Operation mit dem Pfad als Argument. Heute Token je Fenster. (Anfrage, mit `reads`) | B11 |
| `workflowImport.survey` | Zählt Typen und Status der Quelle neu | lesend | `see` | Ergebnis | vom Fenster, dazu Zustand je Fenster | Arbeitet auf dem Token des Fensters. (Anfrage, mit `reads`) | B11 |
| `workflowImport.preview` | Rechnet den Importplan, ohne zu schreiben | lesend | `see` | Ergebnis | vom Fenster, dazu Zustand je Fenster | Arbeitet auf dem Token des Fensters. (Anfrage, mit `reads`) | B11 |
| `workflowImport.run` | Schreibt neue Epics, Features und Tickets | schreibend | `control` | Ergebnis + Strom (heute `workflowImport.progress`) | vom Fenster, dazu Zustand je Fenster | Je Umgebung ein Lauf (`busy`). Startet den Wächter eines neuen Basisordners. (Anfrage, ohne `reads`) | B11 |
| `workflowImport.release` | Gibt die gewählte Quelle des Fensters frei | fensterprivat | – | – | nur Fenster | Zustand des Fensters (`WindowPart`). Entfällt, wenn die Operationen den Pfad statt eines Tokens nehmen. (Anfrage, ohne `reads`) | – |

### `projectMap` (Kern)

| Kennung | Zweck | Einordnung | Stufe | Antwortform | Umgebung | Bemerkung | Gruppe |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `projectMap.show` | Zeigt die Projektkarte und beobachtet sie | lesend | `see` | Strom (heute Ergebnis, Änderungen als `projectMap.snapshot`) | vom Fenster, dazu Zustand je Fenster | Eine Ansicht je Fenster; liest neu bei Ereignissen von Sessions, Board, Worktrees. (Anfrage, mit `reads`) | B1 |
| `projectMap.plans` | Liest die Pläne eines Features mit Kennungen | lesend | `see` | Ergebnis | vom Fenster |  (Anfrage, mit `reads`) | B1 |
| `projectMap.hide` | Beendet das Beobachten der Projektkarte | Strom-Ende | – | – | nur Fenster | Wird das Abmelden vom Strom von `projectMap.show`. (Anfrage, mit `reads`) | – |


## Nachtrag: Ausgang der offenen Zeilen

Stand: 24. Dezember 2026. Die Zeilen der Tabelle oben bleiben, wie sie erhoben wurden. Hier steht je offener Zeile, was nach den Entscheidungen des Plans gilt. Die Kennungen sind die des Fenstervertrags; die Operationen bekommen ein Präfix je Bereich (E146).

Lesart: „Ticket“ nennt das Bauticket. Bei „fensterprivat“ steht dort das Ticket, das die Kennung als fensterprivat nennt, sonst „–“. Die geschlossene Liste aller Einträge, die keine Operation sind, baut app-rahmen/132.

| Eintrag | Frage | Ausgang | Entscheidung | Ticket |
| --- | --- | --- | --- | --- |
| `workflowAssistant.ask` | O4 | Operation, schreibend mit `control`. Sie öffnet keinen Dialog; die Zustimmung vor dem Lauf zum Modell fragt die Route des Fensters, bevor sie den Handler ruft. | E123 | workflow-board/83 |
| `workflow.openTicketFile` | O1 | fensterprivat („im System öffnen“). Den Pfad der geltenden Fassung nennt eine lesende Operation ab `see`; der Eintrag bestimmt seinen Pfad über denselben Handler. | E116 | workflow-board/83 |
| `workflow.openTicketImage` | O1 | fensterprivat („im System öffnen“). Den Pfad bestimmt derselbe Handler wie bei `workflow.openTicketFile`. | E116 | workflow-board/83 |
| `workflow.pendingLinks` | O3 | fensterprivat (Vormerkung der Oberfläche) | E122 | workflow-board/83 |
| `workflow.rememberLink` | O3 | fensterprivat (Vormerkung der Oberfläche) | E122 | workflow-board/83 |
| `workflow.forgetLink` | O3 | fensterprivat (Vormerkung der Oberfläche) | E122 | workflow-board/83 |
| `workflowRuns.start` | O2 | Operation, schreibend mit `control`. Sie nimmt kein `keys` mehr und antwortet ohne Erteilung mit `denied`. Das Erteilen wird die neue Operation `workflowRuns.grant`: Operation, nur der Mensch. | E123 | workflow-board/90; das Erteilen workflow-board/89 |
| `workflowRuns.control` | O2 | Operation, schreibend mit `control`, je Art eine: `pause`, `resume`, `stop`, `cancel`, `restart`, `fork`, `compensate`, `answer`, `retry`, `reconcile` und `intercept` mit `skip`. `intercept` mit `authorize` fällt auf `workflowRuns.grant`: Operation, nur der Mensch. | E116, E123 | workflow-board/91; das Erteilen workflow-board/89 |

## Nachtrag: Stand nach #284

Stand: 25. Dezember 2026, gelesen auf `e8add5436`. Pull Request #284 (Releases) ändert keine Zahl dieser Tabelle:

- Der neue Bereich `releases` steht in einer [eigenen Tabelle](c-releases.md).
- `workflow.createTicket` nimmt `feature: null`: Das Ticket kommt ins Feature „Ohne Feature“, das bei Bedarf entsteht. Einordnung und Stufe bleiben. Die Operation dazu ergänzt workflow-board/72.
- `workflow.snapshot` nennt am Feature „Ohne Feature“ die Marke `withoutFeature` (workflow-board/71).
- `workflowImport.run` legt dieses Feature über denselben Weg an (workflow-board/84).
