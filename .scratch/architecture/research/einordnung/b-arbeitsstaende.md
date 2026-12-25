# Einordnung des Fenstervertrags: Arbeitsstände

Stand: Worktree `feature-zielarchitektur-umbau-tickets`, Commit `eb2136528`. Plan: A2, A4, A11, A23; im Abschnitt „Aufrufermodell“ steht, dass die Operationen des MCP-Servers `work-contexts` im Server `minimap` aufgehen (ADR `0047`).

**Welche Verträge:** `workContexts` und die sieben Nebenverträge `workContextSources`, `workContextDerivations`, `workContextContinuations`, `workContextEvents`, `workContextMcp`, `workContextExchange`, `workContextDeletion`. Die Zahlen stimmen mit dem Plan überein (71 Anfragen, keine Nachricht, 14 Ereignisse).

**Wie gelesen:** Jeder Vertragseintrag mit seinem Kommentar. Von den Routen sind `work-context-sources.ts`, `-mcp.ts`, `-derivations.ts`, `-continuations.ts`, `-exchange.ts`, `-deletion.ts` und `-events.ts` ganz gelesen, `work-contexts.ts` in der Liste der Handler und bei `grant`, `attachSession`, `detachSession`. Jede Route reicht an den Dienst `src/main/work-contexts/` durch; den Dienst habe ich nicht gelesen. **Die Einordnung folgt also Name, Kommentar und Route, nicht dem Dienst.** Anders als der Plan (71 fachlich, 0 unklar) kommen hier 11 Einträge nur für den Menschen und 5 offene heraus.

## Zahlen

71 aufrufbare Einträge (71 Anfragen, 0 Nachrichten); dazu 14 Ereignisse, die hier nur als Antwortform vorkommen. Die Zahlen sind aus den Tabellenzeilen gerechnet; ein Skript hat die Kennungen und die Art gegen die Vertragsdateien geprüft.

| Einordnung | Einträge |
| --- | --- |
| `lesend` | 27 |
| `schreibend` | 28 |
| `nur Mensch` | 11 |
| `offen` | 5 |
| **Summe** | **71** |

Je Vertragsdatei:

- `workContexts` (`src/shared/contract/work-contexts.ts`): 39 Einträge (15 lesend, 15 schreibend, 5 nur Mensch, 4 offen)
- `workContextSources` (`src/shared/contract/work-context-sources.ts`): 7 Einträge (2 lesend, 2 schreibend, 3 nur Mensch)
- `workContextDerivations` (`src/shared/contract/work-context-derivations.ts`): 5 Einträge (1 lesend, 3 schreibend, 1 offen)
- `workContextContinuations` (`src/shared/contract/work-context-continuations.ts`): 4 Einträge (2 lesend, 2 schreibend)
- `workContextEvents` (`src/shared/contract/work-context-events.ts`): 4 Einträge (1 lesend, 3 schreibend)
- `workContextMcp` (`src/shared/contract/work-context-mcp.ts`): 5 Einträge (2 lesend, 3 nur Mensch)
- `workContextExchange` (`src/shared/contract/work-context-exchange.ts`): 4 Einträge (2 lesend, 2 schreibend)
- `workContextDeletion` (`src/shared/contract/work-context-deletion.ts`): 3 Einträge (2 lesend, 1 schreibend)

## Offene Einträge und Fragen

Einordnung `offen` (5 Einträge):

- **W2 · `workContextDerivations.release`:** Der Eintrag gibt genau den gesehenen Text einer Ableitung frei. Ist das eine Erteilung? **Empfehlung:** nur Mensch. Der Text kann aus privaten Abschnitten stammen, und die Freigabe ist die Prüfung durch den Nutzer.
- **W3 · `workContexts.acceptSuggestion`, `rejectSuggestion`, `reopenSuggestion`:** Darf ein Aufrufer, der nicht der Mensch ist, über Vorschläge der Agenten entscheiden? **Empfehlung:** wie E99 bei Freigaben: nie `minimap-agent`. Bis der Nutzer `external` mit `control` zulässt, alle drei mit dem Merkmal nur Mensch.
- **W4 · `workContexts.relink`:** Der Eintrag bindet den Ordner an ein bekanntes oder neues Projekt. Zählt das als Erteilen? **Empfehlung:** nur Mensch. Die Bindung entscheidet, welchen Bestand an Ständen und Freigaben der Ordner sieht.

Fragen zu Einträgen, deren Einordnung steht:

- **W1 · „Ein Fenster handelt als Nutzer“:** Jede Route dieses Bereichs antwortet mit der Sicht und den Rechten des Nutzers, auch für private Abschnitte. Agenten haben heute einen eigenen Weg mit sechs Werkzeugen (`list`, `read`, `load`, `history`, `suggest`, `progress` in `src/main/work-contexts/agent-tools.ts`); dort bestimmt die Bindung der Session, wer der Agent ist und was er sieht. Mit wessen Rechten antwortet eine Operation einem `minimap-agent`? **Empfehlung:** nie als Nutzer. Entweder prüft jede Operation dieses Bereichs für `minimap-agent` Abschnittsrechte und Freigaben mit der Identität aus der Bindung, oder sie weist ihn ab und er behält seine sechs Werkzeuge als Operationen. `external` (die CLI des Besitzers) handelt als Nutzer mit der Stufe seines Tokens. Die Frage betrifft alle 27 lesenden und 28 schreibenden Einträge; ohne Antwort wäre das Rechtemodell der Arbeitsstände über den Katalog umgangen.
- **W2 (weiter) · `workContextExchange.write`, `importApply`, `workContextDeletion.remove`:** Sie führen genau das Gesehene aus (`expect`, `scope`). Genügt `control`? **Empfehlung:** ja; die Bindung an das Gesehene bleibt Pflichtargument. `remove` löscht endgültig und sollte im Katalog als zerstörend markiert sein.

## Hinweise

- **H1 · Entwürfe:** `workContexts.drafts`, `saveDraft` und `discardDraft` sind nach der Regel lesend und schreibend. Sie sind die ungesendete Arbeit des Menschen im Editor; dieselbe Überlegung wie bei `native.saveDraft` (`b-sessions.md`, H1).
- **H2 · Eigener MCP-Zugang:** `workContextMcp.*` verwaltet einen eigenen Zugang mit Token in einer Datei je Session. Gehen die Werkzeuge im Server `minimap` auf und trägt jede Session das Token `MINIMAP_AGENT_TOKEN`, entfallen diese fünf Einträge voraussichtlich. Das entscheidet das Ticket zum einen MCP-Server, nicht dieses.
- **H3 · Nur für den Menschen (11 Einträge):** `workContexts.setSectionRight`, `grant`, `revoke`, `attachSession`, `detachSession`; `workContextSources.unlink`, `revoke`, `prepare`; `workContextMcp.activate`, `revoke`, `grant`. Widerrufen steht hier neben Erteilen, wie in A23 bei Tokens und Einrichtungsfreigaben. `attachSession` und `detachSession` sind nach der Route eingeordnet: Sie meldet danach geänderte Rechte.
- **H4 · `workContexts.archive` liest:** Der Name täuscht; archiviert wird mit `setState`.
- **H5 · Änderungssignale statt Strom:** Die 14 Ereignisse nennen nur Kennung und Zeit („lies neu“). Als Operation genügt je Eintrag das Ergebnis; das Beobachten läuft über den Ereigniskatalog.

## Vorschlag für den Schnitt in Tickets

Je Gruppe höchstens 15 Einträge. `WL` sind lesende, `WS` schreibende Gruppen. Vor allen Gruppen steht die Antwort auf W1.

- **WL1 · Stände lesen** (Vertrag `workContexts`), 15 Einträge: `workContexts.list`, `workContexts.read`, `workContexts.revision`, `workContexts.history`, `workContexts.drafts`, `workContexts.access`, `workContexts.structure`, `workContexts.archive`, `workContexts.links`, `workContexts.relinkChoices`, `workContexts.milestones`, `workContexts.compare`, `workContexts.assignments`, `workContexts.sessions`, `workContexts.contributions`
- **WL2 · Quellen, Ableitungen, Fortsetzung, Fakten, MCP, Austausch, Löschumfang lesen** (die sieben Nebenverträge), 12 Einträge: `workContextSources.list`, `workContextSources.preview`, `workContextDerivations.list`, `workContextContinuations.material`, `workContextContinuations.list`, `workContextEvents.facts`, `workContextMcp.bindings`, `workContextMcp.available`, `workContextExchange.preview`, `workContextExchange.importPreview`, `workContextDeletion.scope`, `workContextDeletion.store`
- **WS1 · Inhalt, Fassungen und Zustand schreiben**, 7 Einträge: `workContexts.create`, `workContexts.update`, `workContexts.saveDraft`, `workContexts.discardDraft`, `workContexts.setState`, `workContexts.mark`, `workContexts.restore`
- **WS2 · Struktur, Verknüpfungen und Zuordnungen schreiben**, 8 Einträge: `workContexts.setSection`, `workContexts.moveSection`, `workContexts.addSection`, `workContexts.link`, `workContexts.unlink`, `workContexts.confirmLink`, `workContexts.assign`, `workContexts.unassign`
- **WS3 · Quellen, Ableitungen, Fortsetzung und Fakten schreiben**, 10 Einträge: `workContextSources.link`, `workContextSources.choose`, `workContextDerivations.overview`, `workContextDerivations.redact`, `workContextDerivations.discard`, `workContextContinuations.bind`, `workContextContinuations.drop`, `workContextEvents.refresh`, `workContextEvents.settleHeld`, `workContextEvents.answerClosing`
- **WS4 · Austausch und Löschen** (schreibt in die Arbeitskopie oder löscht endgültig), 3 Einträge: `workContextExchange.write`, `workContextExchange.importApply`, `workContextDeletion.remove`

Nicht in einer Gruppe: die 11 Einträge nur für den Menschen und die 5 offenen. Für sie reicht ein Ticket „Einordnung bestätigen und Merkmal setzen“, zusammen mit W1.

## Tabelle

Abkürzungen in der Tabelle:

- **Art:** A = Anfrage, N = Nachricht.
- **U:F:** Der Eintrag nimmt die Umgebung vom rufenden Fenster (`registry.environmentOf`). Als Operation braucht er sie als Argument oder aus der Bindung des Aufrufers. **U:–:** Er braucht keine Umgebung.
- **G:** ob die Antwort Geheimnisse tragen kann. `nein`; `Inhalt` (Text aus Transkript, Diff, Stand oder Ausgabe, der Eingefügtes enthalten kann, aber keine Schlüssel von Minimap); sonst ausgeschrieben.
- **Stufe `owner`:** nur das Fenster (A23). **`–`:** keine Operation.
- **Einordnung `teilen`:** Der Eintrag bündelt Teile verschiedener Einordnung; die Teile stehen in der Bemerkung.
- **Antwortform „Ergebnis (danach `…`)“:** Die Antwort kommt als Ergebnis; das genannte Ereignis ist nur das Signal an Beobachter, neu zu lesen. **„Strom (Ende von `…`)“:** Der Eintrag bestellt einen Strom ab.
- **Ticket:** die Gruppe aus dem Abschnitt „Vorschlag für den Schnitt in Tickets“.

### `workContexts` (39)

| Kennung | Art | Zweck | Einordnung | Stufe | Antwortform | Bemerkung | Ticket |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `workContexts.list` | A | Arbeitsstände des Projekts auflisten | `lesend` | see | Ergebnis | U:F · G:nein | WL1 |
| `workContexts.create` | A | Legt einen Stand mit erster Revision an | `schreibend` | control | Ergebnis | U:F · G:Inhalt · Dieselbe Vorgangs-ID legt nur einmal an. | WS1 |
| `workContexts.read` | A | Bestätigter Inhalt eines Stands mit offenen Konflikten | `lesend` | see | Ergebnis | U:F · G:Inhalt · Das Fenster liest als Nutzer, auch private Abschnitte (Frage W1). | WL1 |
| `workContexts.revision` | A | Eine bestimmte Revision eines Stands | `lesend` | see | Ergebnis | U:F · G:Inhalt · Frage W1. | WL1 |
| `workContexts.history` | A | Verlauf der Revisionen eines Stands | `lesend` | see | Ergebnis | U:F · G:Inhalt · Frage W1. | WL1 |
| `workContexts.update` | A | Ändert einen Stand gegen die gelesene Revision | `schreibend` | control | Ergebnis (danach `work-contexts.changed`) | U:F · G:Inhalt · Widersprüche bleiben als Konflikt; `draftId` räumt den Entwurf mit ab. | WS1 |
| `workContexts.drafts` | A | Entwürfe zu einem Stand | `lesend` | see | Ergebnis | U:F · G:Inhalt · Hinweis H1. | WL1 |
| `workContexts.saveDraft` | A | Speichert einen Entwurf zu einem Stand | `schreibend` | control | Ergebnis | U:F · G:Inhalt · Hinweis H1. | WS1 |
| `workContexts.discardDraft` | A | Verwirft einen Entwurf | `schreibend` | control | Ergebnis | U:F · G:nein · Hinweis H1. | WS1 |
| `workContexts.access` | A | Abschnittsrechte und Freigaben eines Stands | `lesend` | see | Ergebnis | U:F · G:nein (Namen von Sessions, Agenten und Konten) · Auch widerrufene Freigaben. Frage W1. | WL1 |
| `workContexts.setSectionRight` | A | Setzt die Rechte eines Abschnitts | `nur Mensch` | owner | Ergebnis (danach `work-contexts.access-changed`) | U:F · G:nein · Erteilt oder entzieht Rechte. | – |
| `workContexts.grant` | A | Gibt einen Stand einer Session frei | `nur Mensch` | owner | Ergebnis (danach `work-contexts.access-changed`) | U:F · G:nein · Session, Instanz, Agent und Konto bestimmt der Hauptprozess aus der Bindung; ohne Nachweis `unclear-identity`. | – |
| `workContexts.revoke` | A | Widerruft eine Freigabe endgültig | `nur Mensch` | owner | Ergebnis (danach `work-contexts.access-changed`) | U:F · G:nein · Widerrufen steht in A23 neben Erteilen. | – |
| `workContexts.structure` | A | Abschnitte eines Stands mit Name, Sichtbarkeit, Grundkontext | `lesend` | see | Ergebnis | U:F · G:nein | WL1 |
| `workContexts.setSection` | A | Abschnitt umbenennen, aus- und einblenden, Grundkontext setzen | `schreibend` | control | Ergebnis (danach `work-contexts.structure-changed`) | U:F · G:nein · Inhalt, Art und Rechte bleiben. | WS2 |
| `workContexts.moveSection` | A | Verschiebt einen Abschnitt | `schreibend` | control | Ergebnis (danach `work-contexts.structure-changed`) | U:F · G:nein | WS2 |
| `workContexts.addSection` | A | Legt einen eigenen Abschnitt an | `schreibend` | control | Ergebnis (danach `work-contexts.structure-changed`) | U:F · G:nein · Beginnt privat und ohne Automatik. | WS2 |
| `workContexts.archive` | A | Archivierte Stände des Projekts auflisten | `lesend` | see | Ergebnis | U:F · G:nein · Trotz des Namens ein lesender Eintrag; archiviert wird mit `setState`. | WL1 |
| `workContexts.setState` | A | Pausieren, Fortsetzen, Abschließen, Archivieren, Wiederherstellen | `schreibend` | control | Ergebnis (danach `work-contexts.lifecycle-changed`) | U:F · G:nein | WS1 |
| `workContexts.links` | A | Verknüpfungen eines Stands mit ihrem Zustand | `lesend` | see | Ergebnis | U:F · G:nein · Zustand in der Arbeitskopie des rufenden Fensters. | WL1 |
| `workContexts.link` | A | Verknüpft einen Stand mit einem Artefakt des Projekts | `schreibend` | control | Ergebnis (danach `work-contexts.lifecycle-changed`) | U:F · G:nein | WS2 |
| `workContexts.unlink` | A | Löst eine Verknüpfung | `schreibend` | control | Ergebnis (danach `work-contexts.lifecycle-changed`) | U:F · G:nein | WS2 |
| `workContexts.confirmLink` | A | Übernimmt die heutige Fassung einer geänderten Datei | `schreibend` | control | Ergebnis (danach `work-contexts.lifecycle-changed`) | U:F · G:nein | WS2 |
| `workContexts.relinkChoices` | A | Projekte zur Wahl bei unklar zugeordnetem Ordner | `lesend` | see | Ergebnis | U:F · G:nein (Namen anderer Projekte des Profils) | WL1 |
| `workContexts.relink` | A | Bindet den Ordner an ein bekanntes oder neues Projekt | `offen` | (Empfehlung: owner) | Ergebnis (danach `work-contexts.relinked`) | U:F · G:nein · Frage W4. | – |
| `workContexts.milestones` | A | Meilensteine eines Stands | `lesend` | see | Ergebnis | U:F · G:nein | WL1 |
| `workContexts.mark` | A | Benennt eine Revision als Meilenstein | `schreibend` | control | Ergebnis (danach `work-contexts.milestones-changed`) | U:F · G:nein | WS1 |
| `workContexts.compare` | A | Vergleicht zwei Fassungen samt Urheber und Zeitpunkt | `lesend` | see | Ergebnis | U:F · G:Inhalt · Nach den heutigen Rechten gefiltert. Frage W1. | WL1 |
| `workContexts.restore` | A | Bringt Einträge auf eine frühere Fassung zurück | `schreibend` | control | Ergebnis (danach `work-contexts.changed`) | U:F · G:Inhalt · Als neue Revision; seither Geändertes wird zum Konflikt. | WS1 |
| `workContexts.assignments` | A | Zuordnungen von Ständen und Arbeitskopien | `lesend` | see | Ergebnis | U:F · G:nein | WL1 |
| `workContexts.assign` | A | Ordnet einen Stand einer Arbeitskopie zu | `schreibend` | control | Ergebnis (danach `work-contexts.assignments-changed`) | U:F · G:nein | WS2 |
| `workContexts.unassign` | A | Löst die Zuordnung zu einer Arbeitskopie | `schreibend` | control | Ergebnis (danach `work-contexts.assignments-changed`) | U:F · G:nein | WS2 |
| `workContexts.sessions` | A | Sessions und Stände mit Rolle, Anhang, Verwendungen | `lesend` | see | Ergebnis | U:F · G:nein | WL1 |
| `workContexts.attachSession` | A | Macht den Stand zum Schreibziel einer nativen Session | `nur Mensch` | owner | Ergebnis (danach `work-contexts.sessions-changed`, `work-contexts.access-changed`) | U:F · G:nein · Gibt der Session das Schreiben in den Stand; die Route meldet danach geänderte Rechte (`released`, `src/main/ipc/routes/work-contexts.ts`). | – |
| `workContexts.detachSession` | A | Entfernt Anhang und Schreibziel einer Session | `nur Mensch` | owner | Ergebnis (danach `work-contexts.sessions-changed`, `work-contexts.access-changed`) | U:F · G:nein · Entzieht, was `attachSession` gab. | – |
| `workContexts.contributions` | A | Offene Vorschläge der Agenten und Herkunft der Fassungen | `lesend` | see | Ergebnis | U:F · G:Inhalt · Laut Kommentar nur für den Nutzer. Frage W1. | WL1 |
| `workContexts.acceptSuggestion` | A | Nimmt den Vorschlag eines Agenten an | `offen` | (Empfehlung: owner) | Ergebnis (danach `work-contexts.changed`, `work-contexts.suggestions-changed`) | U:F · G:Inhalt · Frage W3. | – |
| `workContexts.rejectSuggestion` | A | Lehnt den Vorschlag eines Agenten ab | `offen` | (Empfehlung: owner) | Ergebnis (danach `work-contexts.suggestions-changed`) | U:F · G:nein · Frage W3. | – |
| `workContexts.reopenSuggestion` | A | Nimmt eine Ablehnung zurück | `offen` | (Empfehlung: owner) | Ergebnis (danach `work-contexts.suggestions-changed`) | U:F · G:nein · Frage W3. | – |

### `workContextSources` (7)

| Kennung | Art | Zweck | Einordnung | Stufe | Antwortform | Bemerkung | Ticket |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `workContextSources.list` | A | Quellen, Verwendungen und wählbare Stände einer Session | `lesend` | see | Ergebnis | U:F · G:nein · Stände aller Projekte zur Wahl. Frage W1. | WL2 |
| `workContextSources.preview` | A | Heute lesbare Abschnitte einer Quelle | `lesend` | see | Ergebnis | U:F · G:Inhalt · Frage W1. | WL2 |
| `workContextSources.link` | A | Verknüpft einen Stand als Quelle einer Session | `schreibend` | control | Ergebnis (danach `work-context-sources.changed`) | U:F · G:nein · Übermittelt nichts und gibt nichts frei. | WS3 |
| `workContextSources.choose` | A | Wählt, ob die Quelle dynamisch oder fest gilt | `schreibend` | control | Ergebnis (danach `work-context-sources.changed`) | U:F · G:nein | WS3 |
| `workContextSources.unlink` | A | Entfernt die Quelle und widerruft ihre Freigabe | `nur Mensch` | owner | Ergebnis (danach `work-context-sources.changed`, `work-contexts.access-changed`) | U:F · G:nein · Widerruft eine Freigabe. | – |
| `workContextSources.revoke` | A | Widerruft die Freigabe einer Quelle | `nur Mensch` | owner | Ergebnis (danach `work-context-sources.changed`, `work-contexts.access-changed`) | U:F · G:nein | – |
| `workContextSources.prepare` | A | Bestätigt die Auswahl und gibt die Quelle frei | `nur Mensch` | owner | Ergebnis (danach `work-context-sources.changed`, `work-contexts.access-changed`) | U:F · G:nein · Erteilt der Session die Quelle. | – |

### `workContextDerivations` (5)

| Kennung | Art | Zweck | Einordnung | Stufe | Antwortform | Bemerkung | Ticket |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `workContextDerivations.list` | A | Ableitungen eines Stands mit Zustand | `lesend` | see | Ergebnis | U:F · G:Inhalt · Frage W1. | WL2 |
| `workContextDerivations.overview` | A | Erstellt lokal einen Überblick als Ableitung | `schreibend` | control | Ergebnis | U:F · G:Inhalt · Ohne Anbieter, kein Modellauf. | WS3 |
| `workContextDerivations.redact` | A | Redigiert den Text einer Ableitung | `schreibend` | control | Ergebnis | U:F · G:Inhalt | WS3 |
| `workContextDerivations.release` | A | Gibt genau den gesehenen Text einer Ableitung frei | `offen` | (Empfehlung: owner) | Ergebnis | U:F · G:Inhalt · Gebunden an die Prüfsumme des Gesehenen. Frage W2. | – |
| `workContextDerivations.discard` | A | Verwirft eine Ableitung | `schreibend` | control | Ergebnis | U:F · G:nein | WS3 |

### `workContextContinuations` (4)

| Kennung | Art | Zweck | Einordnung | Stufe | Antwortform | Bemerkung | Ticket |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `workContextContinuations.material` | A | Grundkontext eines Stands als Text | `lesend` | see | Ergebnis | U:F · G:Inhalt · Frage W1. | WL2 |
| `workContextContinuations.list` | A | Bindungen des Projekts mit Text und Zustand | `lesend` | see | Ergebnis | U:F · G:Inhalt · Frage W1. | WL2 |
| `workContextContinuations.bind` | A | Bindet bestätigten Text an einen neuen Chat | `schreibend` | control | Ergebnis (danach `work-context-continuations.changed`) | U:F · G:Inhalt · Sendet nichts; erst der nächste Auftrag des neuen Chats nimmt die Übergabe mit. Den Text liefert der Aufrufer. | WS3 |
| `workContextContinuations.drop` | A | Entfernt eine unverwendete Bindung | `schreibend` | control | Ergebnis (danach `work-context-continuations.changed`) | U:F · G:nein | WS3 |

### `workContextEvents` (4)

| Kennung | Art | Zweck | Einordnung | Stufe | Antwortform | Bemerkung | Ticket |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `workContextEvents.facts` | A | Erfasste Fakten eines Stands und Antworten auf Abschlussvorschläge | `lesend` | see | Ergebnis | U:F · G:Inhalt | WL2 |
| `workContextEvents.refresh` | A | Prüft den Stand jetzt wie die Automatik | `schreibend` | control | Ergebnis (danach `work-context-events.changed`) | U:F · G:nein · Ohne Modellaufruf; fügt Fakten hinzu. | WS3 |
| `workContextEvents.settleHeld` | A | Setzt fort und übernimmt oder verwirft das Vorgemerkte | `schreibend` | control | Ergebnis (danach `work-contexts.lifecycle-changed`) | U:F · G:nein | WS3 |
| `workContextEvents.answerClosing` | A | Antwortet auf einen Abschlussvorschlag | `schreibend` | control | Ergebnis (danach `work-contexts.lifecycle-changed`) | U:F · G:nein · Nur `complete` ändert den Zustand. | WS3 |

### `workContextMcp` (5)

| Kennung | Art | Zweck | Einordnung | Stufe | Antwortform | Bemerkung | Ticket |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `workContextMcp.bindings` | A | MCP-Bindungen des Ordners mit Zustand | `lesend` | see | Ergebnis | U:F · G:mittelbar: `config` ist der Pfad der Datei für `--mcp-config`, in der das Token steht · Empfehlung: `config` für andere Aufrufer weglassen. | WL2 |
| `workContextMcp.available` | A | Ob dieser Build einen MCP-Prozess starten kann | `lesend` | see | Ergebnis | U:– · G:nein | WL2 |
| `workContextMcp.activate` | A | Aktiviert den MCP-Zugang einer Terminal-Session neu | `nur Mensch` | owner | Ergebnis (danach `work-context-mcp.changed`) | U:F · G:mittelbar (Pfad der Token-Datei in der Antwort); schreibt ein neues Token in die Datei der Session · Aktivieren. | – |
| `workContextMcp.revoke` | A | Widerruft eine Bindung samt ihren Freigaben | `nur Mensch` | owner | Ergebnis (danach `work-context-mcp.changed`) | U:F · G:mittelbar (Pfad) | – |
| `workContextMcp.grant` | A | Sessionfreigabe am Stand für eine verbundene Bindung | `nur Mensch` | owner | Ergebnis (danach `work-contexts.access-changed`) | U:F · G:nein | – |

### `workContextExchange` (4)

| Kennung | Art | Zweck | Einordnung | Stufe | Antwortform | Bemerkung | Ticket |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `workContextExchange.preview` | A | Vorschau der Austauschfassung gegenüber der Datei | `lesend` | see | Ergebnis | U:F · G:Inhalt | WL2 |
| `workContextExchange.write` | A | Schreibt genau die bestätigte Vorschau in die Datei | `schreibend` | control | Ergebnis | U:F · G:Inhalt · Schreibt in die Arbeitskopie; `expect` bindet an die Vorschau. Frage W2. | WS4 |
| `workContextExchange.importPreview` | A | Vergleicht Basis, lokale Fassung und Datei | `lesend` | see | Ergebnis | U:F · G:Inhalt | WL2 |
| `workContextExchange.importApply` | A | Übernimmt die bestätigte Vorschau in den lokalen Stand | `schreibend` | control | Ergebnis (danach `work-contexts.changed`) | U:F · G:Inhalt · Kanal `work-context-exchange.import`; `expect` bindet an die Vorschau. Frage W2. | WS4 |

### `workContextDeletion` (3)

| Kennung | Art | Zweck | Einordnung | Stufe | Antwortform | Bemerkung | Ticket |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `workContextDeletion.scope` | A | Was die Löschung eines Stands entfernen würde | `lesend` | see | Ergebnis | U:F · G:nein | WL2 |
| `workContextDeletion.remove` | A | Löscht einen Stand endgültig | `schreibend` | control | Ergebnis (danach `work-context-deletion.deleted`) | U:F · G:nein · Nicht umkehrbar; `scope` bindet an den gesehenen Umfang, sonst `stale`. Frage W2. | WS4 |
| `workContextDeletion.store` | A | Platzbedarf des Bestands und erneut Gelöschtes | `lesend` | see | Ergebnis | U:F · G:nein | WL2 |
