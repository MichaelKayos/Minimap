# Einordnung des Fenstervertrags: Inbox

Stand: `eb2136528` (Worktree `feature-zielarchitektur-umbau-tickets`), 24. Dezember 2026; bis `94bcb55c0` hat sich unter `src/` nichts geändert. Die Einträge sind aus `contract` (`src/shared/contract/index.ts`) in Node geladen und gezählt; die Zahlen stimmen mit der Zeile „Inbox“ im Plan überein (42 Anfragen, keine Nachricht, 5 Ereignisse). Ereignisse stehen nicht in der Tabelle, sondern in der Antwortform des Eintrags, zu dem sie gehören.

## Vertragsdateien, Routen und wer sie registriert

| Bereich im Vertrag | Vertragsdatei | Route | registriert von | Anfragen | Nachrichten | Ereignisse |
| --- | --- | --- | --- | --- | --- | --- |
| `inbox` | `inbox.ts` | `routes/inbox.ts`, `inbox-review.ts`, `inbox-view.ts` | Kern-Erweiterung `inbox` | 33 | 0 | 5 |
| `inboxAccess` | `inbox-access.ts` | `routes/inbox-access.ts` | Kern-Erweiterung `inbox` | 4 | 0 | 0 |
| `inboxArtifacts` | `inbox-artifacts.ts` | `routes/inbox-artifacts.ts` | Kern-Erweiterung `inbox` | 2 | 0 | 0 |
| `inboxExchange` | `inbox-exchange.ts` | `routes/inbox-exchange.ts` | Kern-Erweiterung `inbox` | 1 | 0 | 0 |
| `inboxJobs` | `inbox-jobs.ts` | `routes/inbox-jobs.ts` | Kern-Erweiterung `inbox` | 2 | 0 | 0 |
| **Summe** | | | | **42** | **0** | **5** |

## Zusammenfassung

### Zahl der Einträge je Einordnung

| Einordnung | Einträge |
| --- | --- |
| lesend | 15 |
| schreibend | 19 |
| nur Mensch | 2 |
| offen | 6 |
| **aufrufbar gesamt** | **42** |

Die offenen Zeilen sind entschieden; den Ausgang je Zeile nennt der Nachtrag am Ende.

- **Vergleich mit dem Plan** (38 fachlich, 0 fensterprivat, 4 unklar): Hier werden 36 Einträge eine Operation (15 lesend, 19 schreibend, 2 nur Mensch), 6 sind offen. Der Plan zählt nur und nennt seine Einträge nicht einzeln; ein Abgleich je Eintrag ist darum nicht möglich.
- **Kein Eintrag ist tot.** Jede Kennung hat einen Treffer unter `src/renderer` oder `src/shared/plugins` (Textsuche je Kennung; ein Treffer ist kein Beweis für einen Aufruf, aber kein Eintrag blieb ohne).
- **Kein Eintrag nimmt die Umgebung als Argument.** Alle 42 lesen sie vom rufenden Fenster und leiten daraus den Stamm der Inbox ab (`coordinator.resolve`); weder Stamm noch Absender kommen aus der Anfrage. Mehrere Einträge melden das Fenster nebenbei für Änderungen an: `list`, `deliveries`, `deferrals`, `questionFailures`, über `followDelivery` auch `transcript` und die vier Einträge der Zustellung, dazu `answerQuestion`.
- **Alle fünf Bereiche registriert die Kern-Erweiterung `inbox`** (`src/shared/plugins/inbox/contract.ts`); die Handler liegen unter `src/main/ipc/routes/`.
- **Sessions:** Keine Route startet eine im Handler. Die Zustellung führt Agenten-Turns aus, nach einer neuen Nachricht von selbst oder über `inbox.controlDelivery`; das sind Läufe zum Modell mit eigener Session (A6). Wie die Zustellung startet, ist nicht nachverfolgt.
- **Wie gelesen:** Der Vertrag der Inbox hat fast keine Kommentare. Die Routen-Handler aller 42 Einträge sind gelesen, die Schemas der Eingaben für die gemischten Einträge, dazu `diagnosis.ts` und Auszüge aus `exchange.ts`, `role-authority.ts`, `background.ts`, `project-setup.ts` und `inbox-ignore.ts`. Bei acht Einträgen reicht der Handler nur an einen Dienst durch, der nicht gelesen ist; sie sind nach Name und Schema eingeordnet: `changeChat`, `archiveInactive`, `defer`, `pauseThread`, `manageChain`, `configureDelivery`, `inboxJobs.change`, `inboxArtifacts.copy`.

### Offen: Fragen und Empfehlungen

- **O1 · `inbox.chatDraft`, `inbox.saveChatDraft`, `inbox.viewMemory`, `inbox.updateView`** (dieselbe Frage bei den Markdown-Entwürfen der Vorschau). Frage: Sind Entwürfe und das Ansichtsgedächtnis Daten oder Zustand der Oberfläche? Beides liegt im Profil und übersteht einen Neustart; die Liste in A2 ist abschließend und nennt es nicht. **Empfehlung:** Entwürfe werden keine Operation (A2 um „Entwürfe und Ansichtsgedächtnis der Oberfläche“ ergänzen). `updateView` teilen: Lesestand, Anheftung, Labels, gespeicherte Ansichten, Archivfrist und Hinweise (`read`, `pin`, `labels`, `saved`, `archiveDays`, `notices`) gelten für alle Fenster und werden Operationen (lesend und schreibend); `preferences` (Breiten, Dichte, Reihenfolge) und `position` (Scrollstand) bleiben fensterprivat.
- **O2 · `inboxExchange.run`.** Frage: Ein Eintrag trägt fünf Wirkungen. Welche davon bleibt beim Menschen? **Empfehlung:** teilen in fünf Operationen. `templates` lesend. Export eines Chats (`markdown`, `folder`) und `import` schreibend mit `control`. `share` schreibt eine Agentenvorlage ins Profil und wirkt damit auf alle Ordner: nach A11 nur `owner`. `activate` legt aus einer Vorlage ein Agentenprofil an, mit `activation: manual` und `read-only`; das ist ein Schreiben wie `inbox.saveProfile`, also schreibend. Das Token der Vorschau bleibt als Argument.
- **O3 · `inbox.background`.** Frage: Der Schalter bestimmt, ob die App die Inbox dieses Ordners ohne Fenster weiter zustellt, und hängt am Symbol im Statusbereich. Operation oder Einstellung? **Empfehlung:** eine Einstellung der Geltung `folder` (A14), gelesen und geschrieben über `settings.*`; der Eintrag entfällt dann. Ob die Einstellung „Rechte trägt“ (Arbeit ohne Fenster), entscheidet der Nutzer mit; mit `minimap serve` verliert das Symbol seine Rolle als Voraussetzung.

### Weitere Punkte für die Tickets (nicht als offen gezählt)

- **Nur Mensch:** `inboxAccess.decide` (vertraut, erteilt und entzieht Zugriffe von Agenten) und `inbox.reviewRoles` mit `decision` (gibt die Rolle eines Agenten frei). Beide fallen unter A23 „Agenten aktivieren“. Wie sich Zugriff und Rolle der Inbox zur Aktivierung eines Agenten im Profil verhalten (E102), sagt der Plan nicht; das Ticket für I4 muss es klären.
- **`inbox.answerQuestion` und E99:** Der Plan lässt Freigaben einer Session nie von einem `minimap-agent` beantworten. Rückfragen der Inbox können auch Freigaben sein (`approval` in `questions.ts`). Vorschlag: dieselbe Grenze wie für `sessions.answer` (Besitzer, Gerät mit Schalter, `external` mit `control`; nie `minimap-agent`). Nach den Regeln ist der Eintrag schreibend; die Grenze ist ein Zusatz am Eintrag.
- **Der Absender steht heute fest.** Jede schreibende Route schreibt als der Mensch dieses Fensters. Im Katalog kommt der Absender vom Aufrufer (A19 lässt Agenten an die Inbox schreiben); Agenten schreiben heute über den MCP-Server der Inbox (`/mcp/inbox`), nicht über diese Einträge. Die Tickets für I2 müssen sagen, wie ein Aufrufer auf eine Adresse der Inbox abgebildet wird und wie sich die Operationen zu den Werkzeugen dieses Servers verhalten.
- **Gemischte Einträge** sind nach ihrer stärksten Wirkung eingeordnet und sollten beim Umzug in Vorschau (`see`) und Ausführen (`control`) geteilt werden: `inbox.diagnose`, `inbox.migrate`, `inboxAccess.setup`, `inbox.reviewRoles`.
- **Kandidaten für die Schicht der Einstellungen (A14):** `inbox.configureDelivery`, `inbox.background`, die Hinweise in `inbox.updateView` (`notices`).
- **Ströme:** `inbox.list` → `changed`, `inbox.deliveries` → `deliveriesChanged`, `inbox.deferrals` → `deferralsChanged`, `inbox.questionFailures` → `questionFailuresChanged`. Jeder antwortet heute schon mit der Momentaufnahme; es fehlt nur die Form als Strom.
- **Bindung an ein Fenster:** nur die Anmeldungen der vier Ströme (`WindowPart` je Fenster) und die Prüfung „Fenster zeigt noch denselben Ordner“ (`live`) nach jedem Warten. Tiefer geht keine.

### Vorschlag für den Schnitt in Tickets

Vier Gruppen, keine über 15 Operationen. I1 braucht für vier Einträge Ströme im Katalog, der Rest ist ohne Vorarbeit umziehbar. I2 braucht die Abbildung des Aufrufers auf einen Absender. I3 enthält die Einträge, die beim Umzug in Vorschau und Ausführen zu teilen sind. I4 wartet auf die Antworten zu O1 bis O3.
Die Zahlen zählen heutige Einträge; mit den empfohlenen Teilungen (`inboxExchange.run` in fünf, `updateView`, die vier gemischten Einträge) wachsen I3 und I4 auf je etwa zwölf Operationen.

| Gruppe | Operationen | Kennungen |
| --- | --- | --- |
| **I1** Inbox lesen | 15 | `inbox.reviewThread`, `inbox.reviewThreads`, `inbox.deferrals`, `inbox.questionFailures`, `inbox.search`, `inbox.openProfile`, `inbox.previewProfile`, `inbox.list`, `inbox.deliveries`, `inbox.transcript`, `inbox.ignoreOffered`, `inboxAccess.configuration`, `inboxAccess.list`, `inboxArtifacts.preview`, `inboxJobs.list` |
| **I2** Chats, Fragen und Aufträge schreiben | 11 | `inbox.askReview`, `inbox.discardReview`, `inbox.defer`, `inbox.createChat`, `inbox.sendMessage`, `inbox.archiveInactive`, `inbox.changeChat`, `inbox.ignoreChats`, `inbox.answerQuestion`, `inboxArtifacts.copy`, `inboxJobs.change` |
| **I3** Zustellung, Profile und Betrieb | 8 | `inbox.diagnose`, `inbox.migrate`, `inbox.saveProfile`, `inbox.controlDelivery`, `inbox.configureDelivery`, `inbox.manageChain`, `inbox.pauseThread`, `inboxAccess.setup` |
| **I4** Nur Mensch und Einordnung durch den Nutzer | 8 | `inbox.reviewRoles` (nur Mensch), `inbox.background` (offen), `inbox.viewMemory` (offen), `inbox.updateView` (offen), `inbox.chatDraft` (offen), `inbox.saveChatDraft` (offen), `inboxAccess.decide` (nur Mensch), `inboxExchange.run` (offen) |
| *ohne Ticket für eine Operation* | 0 | – |

## Tabelle

Lesart: **Stufe** nach A11 (`see` für Lesen, `control` für Schreiben; „nur `owner`“ ist das Merkmal aus A23). **Antwortform** nennt bei einem Strom das heutige Ereignis. **Umgebung** sagt, woher der Eintrag den Ordner nimmt. In Klammern am Ende der Bemerkung: Art des Eintrags und ob er heute `reads: true` trägt; die Marke ist nicht die Einordnung.

### `inbox` (Kern-Erweiterung `inbox`)

| Kennung | Zweck | Einordnung | Stufe | Antwortform | Umgebung | Bemerkung | Gruppe |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `inbox.askReview` | Stellt eine Prüffrage zu einem Ticket als Chat | schreibend | `control` | Ergebnis | vom Fenster | Sendet als der Mensch eine Nachricht (`post`). Die Zustellung kann danach einen Agenten-Turn ausführen (Lauf zum Modell mit eigener Session, A6). (Anfrage, ohne `reads`) | I2 |
| `inbox.discardReview` | Verwirft eine offene Prüffrage zu einem Ticket | schreibend | `control` | Ergebnis | vom Fenster |  (Anfrage, ohne `reads`) | I2 |
| `inbox.reviewThread` | Liest das Prüfgespräch zu einem Ticket | lesend | `see` | Ergebnis | vom Fenster |  (Anfrage, mit `reads`) | I1 |
| `inbox.reviewThreads` | Listet die Prüfgespräche der Umgebung | lesend | `see` | Ergebnis | vom Fenster |  (Anfrage, mit `reads`) | I1 |
| `inbox.deferrals` | Liest die Wiedervorlagen | lesend | `see` | Strom (heute Ergebnis, Änderungen als `inbox.deferralsChanged`) | vom Fenster, dazu Zustand je Fenster | Der Aufruf meldet das Fenster zugleich für die Änderungen an. (Anfrage, mit `reads`) | I1 |
| `inbox.questionFailures` | Liest Rückfragen des Autopiloten, deren Antwort nicht hinausging | lesend | `see` | Strom (heute Ergebnis, Änderungen als `inbox.questionFailuresChanged`) | vom Fenster, dazu Zustand je Fenster | Der Aufruf meldet das Fenster zugleich für die Änderungen an. (Anfrage, mit `reads`) | I1 |
| `inbox.defer` | Legt eine Nachricht auf Wiedervorlage oder hebt sie auf | schreibend | `control` | Ergebnis | vom Fenster |  (Anfrage, ohne `reads`) | I2 |
| `inbox.reviewRoles` | Zeigt geänderte Agentenrollen und gibt eine frei | nur Mensch | `control`, nur `owner` | Ergebnis | vom Fenster | Gemischt: Ohne `decision` liest der Aufruf nur die Unterschiede; mit `decision` gibt er die geänderte Rolle eines Agenten frei (`saveRole`: „Eine Änderung im Repository darf die freigegebene Rolle nicht selbst ersetzen“). Teilen empfohlen: Lesen `see`, Freigeben nur Mensch. (Anfrage, ohne `reads`) | I4 |
| `inbox.background` | Liest oder schaltet die Inbox im Hintergrund | offen | offen | Ergebnis | vom Fenster | Frage O3. Braucht das Symbol im Statusbereich des Systems; ohne `enabled` nur der Stand. (Anfrage, ohne `reads`) | I4 |
| `inbox.diagnose` | Prüft die Inbox, baut den Index neu, gleicht ab | schreibend | `control` | Ergebnis | vom Fenster | Gemischt nach Aktion: `check` und `export` liefern nur die Zusammenfassung aus Zahlen (`recover` in `diagnosis.ts` tut für beide nichts), `rebuild` baut den Suchindex neu, `reconcile` setzt den Abgleichpunkt. Teilen empfohlen: Lesen `see`, Rest `control`. (Anfrage, ohne `reads`) | I3 |
| `inbox.search` | Durchsucht Chats und Zustellungen | lesend | `see` | Ergebnis | vom Fenster | Liest für `is:`-Filter das Ansichtsgedächtnis mit. (Anfrage, mit `reads`) | I1 |
| `inbox.viewMemory` | Liest Lesestand, Anheftungen, Labels und Vorlieben der Ansicht | offen | offen | Ergebnis | vom Fenster | Frage O1. Aus dem Profil, je Inbox-Stamm. (Anfrage, mit `reads`) | I4 |
| `inbox.updateView` | Ändert Lesestand, Anheftungen, Labels oder Vorlieben der Ansicht | offen | offen | Ergebnis; andere Fenster desselben Stamms bekommen `inbox.viewChanged` | vom Fenster | Frage O1. Acht Arten in `kind`; sechs gelten für alle Fenster, `preferences` und `position` nur für die Ansicht. (Anfrage, ohne `reads`) | I4 |
| `inbox.migrate` | Zeigt und führt die Migration der Inbox-Daten aus | schreibend | `control` | Ergebnis | vom Fenster | Gemischt nach `action`: `preview` liest, `confirm` und `abort` schreiben (mit Token der Vorschau). Teilen empfohlen. (Anfrage, ohne `reads`) | I3 |
| `inbox.openProfile` | Liest ein Agentenprofil | lesend | `see` | Ergebnis | vom Fenster | Aus `.minimap/agents/`. (Anfrage, mit `reads`) | I1 |
| `inbox.previewProfile` | Zeigt, was das Speichern eines Agentenprofils ändert | lesend | `see` | Ergebnis | vom Fenster |  (Anfrage, mit `reads`) | I1 |
| `inbox.saveProfile` | Speichert ein Agentenprofil | schreibend | `control` | Ergebnis | vom Fenster | Das Profil trägt Wünsche (`capabilityProfile`, `allowedTargets`, `activation`); wirksam wird eine geänderte Rolle erst nach `inbox.reviewRoles`. Darum schreibend, nicht nur Mensch. (Anfrage, ohne `reads`) | I3 |
| `inbox.list` | Liest alle Chats der Inbox | lesend | `see` | Strom (heute Ergebnis, Änderungen als `inbox.changed`) | vom Fenster, dazu Zustand je Fenster | Der Aufruf meldet das Fenster für `inbox.changed` und `inbox.deliveriesChanged` an. (Anfrage, mit `reads`) | I1 |
| `inbox.deliveries` | Liest die Zustellungen und ihre Einstellungen | lesend | `see` | Strom (heute Ergebnis, Änderungen als `inbox.deliveriesChanged`) | vom Fenster, dazu Zustand je Fenster | Der Aufruf meldet das Fenster zugleich für die Änderungen an. (Anfrage, mit `reads`) | I1 |
| `inbox.transcript` | Liest den Verlauf der Session einer Zustellung | lesend | `see` | Ergebnis | vom Fenster | Nur für Sessions, die der Zustellung gehören. (Anfrage, mit `reads`) | I1 |
| `inbox.controlDelivery` | Startet, wiederholt, stoppt oder verwirft eine Zustellung | schreibend | `control` | Ergebnis + Strom (`inbox.deliveriesChanged`) | vom Fenster | `run` und `retry` führen einen Agenten-Turn aus (Lauf zum Modell mit eigener Session, A6); `stop` und `cancel` beenden ihn. (Anfrage, ohne `reads`) | I3 |
| `inbox.configureDelivery` | Setzt Grenzen und Pause der Zustellung | schreibend | `control` | Ergebnis | vom Fenster | Zahlen je Stunde, je Agent, Ketten, Dauer; Kandidat für eine Einstellung der Geltung `folder` (A14). (Anfrage, ohne `reads`) | I3 |
| `inbox.manageChain` | Pausiert, verlängert, beendet Ketten; pausiert Agenten; Notstopp | schreibend | `control` | Ergebnis | vom Fenster |  (Anfrage, ohne `reads`) | I3 |
| `inbox.pauseThread` | Pausiert die Zustellung in einem Chat | schreibend | `control` | Ergebnis | vom Fenster |  (Anfrage, ohne `reads`) | I3 |
| `inbox.createChat` | Legt einen Chat mit erster Nachricht an | schreibend | `control` | Ergebnis | vom Fenster | Schreibt als der Mensch; den Absender bestimmt der Hauptprozess. Die Zustellung kann danach einen Agenten-Turn ausführen (Lauf zum Modell mit eigener Session, A6). (Anfrage, ohne `reads`) | I2 |
| `inbox.sendMessage` | Sendet eine Nachricht in einen Chat | schreibend | `control` | Ergebnis | vom Fenster | Schreibt als der Mensch; den Absender bestimmt der Hauptprozess. Die Zustellung kann danach einen Agenten-Turn ausführen (Lauf zum Modell mit eigener Session, A6). (Anfrage, ohne `reads`) | I2 |
| `inbox.archiveInactive` | Archiviert inaktive Chats | schreibend | `control` | Ergebnis | vom Fenster | Antwortet mit der Zahl. (Anfrage, ohne `reads`) | I2 |
| `inbox.changeChat` | Benennt einen Chat um, archiviert, öffnet, löscht ihn | schreibend | `control` | Ergebnis | vom Fenster | Der Dienst dahinter ist nicht gelesen. (Anfrage, ohne `reads`) | I2 |
| `inbox.ignoreOffered` | Sagt, ob der Eintrag in `.gitignore` noch fehlt | lesend | `see` | Ergebnis | vom Fenster |  (Anfrage, mit `reads`) | I1 |
| `inbox.ignoreChats` | Trägt `/.minimap/chats/` in `.gitignore` ein | schreibend | `control` | Ergebnis | vom Fenster |  (Anfrage, ohne `reads`) | I2 |
| `inbox.chatDraft` | Liest den Entwurf einer Nachricht | offen | offen | Ergebnis | vom Fenster | Frage O1. Aus dem Profil. (Anfrage, mit `reads`) | I4 |
| `inbox.answerQuestion` | Beantwortet eine Rückfrage, leitet sie weiter oder verwirft sie | schreibend | `control` | Ergebnis | vom Fenster, dazu Zustand je Fenster | Auch Rückfragen des Autopiloten. Kandidat für die Grenze aus E99, siehe „Weitere Punkte“. Die Zustellung kann danach einen Agenten-Turn ausführen (Lauf zum Modell mit eigener Session, A6). (Anfrage, ohne `reads`) | I2 |
| `inbox.saveChatDraft` | Speichert oder verwirft den Entwurf einer Nachricht | offen | offen | Ergebnis | vom Fenster | Frage O1. (Anfrage, ohne `reads`) | I4 |

### `inboxAccess` (Kern-Erweiterung `inbox`)

| Kennung | Zweck | Einordnung | Stufe | Antwortform | Umgebung | Bemerkung | Gruppe |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `inboxAccess.setup` | Schreibt oder entfernt die Projektdateien der Inbox | schreibend | `control` | Ergebnis | vom Fenster | Gemischt nach `action`: `preview` liest und gibt ein Token, `install` und `revoke` schreiben. Schreibt nur eigene Dateien unter `.minimap/inbox/` und `.minimap/agents/` und eine Zeile in `.gitignore`, keine Projektdatei eines Agentenwerkzeugs; darum nicht nur Mensch. Teilen empfohlen. (Anfrage, ohne `reads`) | I3 |
| `inboxAccess.configuration` | Liefert die MCP-Konfiguration für Clients der Inbox | lesend | `see` | Ergebnis | vom Fenster | Ohne `reads`, die Route liest aber nur; mit `verify` öffnet sie eine Probeverbindung. Schreibt nichts in Projektdateien, der Nutzer kopiert den Text. (Anfrage, ohne `reads`) | I1 |
| `inboxAccess.list` | Listet Zugriffe und offene Anfragen von Agenten | lesend | `see` | Ergebnis | vom Fenster |  (Anfrage, mit `reads`) | I1 |
| `inboxAccess.decide` | Vertraut, erteilt, lehnt ab oder entzieht einen Zugriff | nur Mensch | `control`, nur `owner` | Ergebnis | vom Fenster | Arten `trust`, `once`, `always` (mit Rechten), `reject`, `revoke`. (Anfrage, ohne `reads`) | I4 |

### `inboxArtifacts` (Kern-Erweiterung `inbox`)

| Kennung | Zweck | Einordnung | Stufe | Antwortform | Umgebung | Bemerkung | Gruppe |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `inboxArtifacts.copy` | Kopiert eine Datei als Artefakt in einen Chat | schreibend | `control` | Ergebnis | vom Fenster |  (Anfrage, ohne `reads`) | I2 |
| `inboxArtifacts.preview` | Liest Größe und Textanfang eines Artefakts | lesend | `see` | Ergebnis | vom Fenster |  (Anfrage, mit `reads`) | I1 |

### `inboxExchange` (Kern-Erweiterung `inbox`)

| Kennung | Zweck | Einordnung | Stufe | Antwortform | Umgebung | Bemerkung | Gruppe |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `inboxExchange.run` | Exportiert und importiert Chats, teilt und übernimmt Agentenvorlagen | offen | offen | Ergebnis | vom Fenster | Frage O2. Fünf Arten in `kind`; jede schreibende zeigt erst eine Vorschau und schreibt nur mit deren Token. `share` schreibt ins Profil (für alle Ordner). (Anfrage, ohne `reads`) | I4 |

### `inboxJobs` (Kern-Erweiterung `inbox`)

| Kennung | Zweck | Einordnung | Stufe | Antwortform | Umgebung | Bemerkung | Gruppe |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `inboxJobs.list` | Listet die Aufträge der Inbox | lesend | `see` | Ergebnis | vom Fenster |  (Anfrage, mit `reads`) | I1 |
| `inboxJobs.change` | Erledigt, löst oder lehnt einen Auftrag ab | schreibend | `control` | Ergebnis | vom Fenster | `resolve` verlangt `confirmed: true`. Der Dienst dahinter ist nicht gelesen. (Anfrage, ohne `reads`) | I2 |


## Nachtrag: Ausgang der offenen Zeilen

Stand: 24. Dezember 2026. Die Zeilen der Tabelle oben bleiben, wie sie erhoben wurden. Hier steht je offener Zeile, was nach den Entscheidungen des Plans gilt.

Lesart: „Ticket“ nennt das Bauticket. Bei „fensterprivat“ steht dort das Ticket, das die Kennung als fensterprivat nennt, sonst „–“. Die geschlossene Liste aller Einträge, die keine Operation sind, baut app-rahmen/132.

| Eintrag | Frage | Ausgang | Entscheidung | Ticket |
| --- | --- | --- | --- | --- |
| `inbox.background` | O3 | entfällt. Der Schalter wird eine Einstellung je Ordner, die Rechte trägt und im Profil bleibt. | E125, E132 | app-rahmen/139 |
| `inbox.viewMemory` | O1 | fensterprivat (Ansichtsgedächtnis). Lesestand, Anheftung, Labels und gespeicherte Ansichten liest eine eigene Operation, lesend ab `see`. | E122 | agent-inbox/62; die lesende Operation agent-inbox/63 |
| `inbox.updateView` | O1 | geteilt nach Art. `read`, `pin`, `labels` und `saved`: Operation, schreibend mit `control`, wirksam für alle Fenster und Aufrufer. `preferences` und `position`: fensterprivat. `archiveDays` und `notices`: Einstellungen, die für die App gelten; bis dahin bleiben sie beim Eintrag des Fensters. | E122, E180 | agent-inbox/63; die beiden Einstellungen app-rahmen/141 |
| `inbox.chatDraft` | O1 | fensterprivat (Entwurf) | E122 | agent-inbox/62 |
| `inbox.saveChatDraft` | O1 | fensterprivat (Entwurf) | E122 | agent-inbox/62 |
| `inboxExchange.run` | O2 | geteilt in fünf Operationen. `templates`: Operation, lesend ab `see`. Export (`markdown`, `folder`), `import` und `activate`: Operation, schreibend mit `control`. `share`: Operation, nur der Mensch, weil es ins Profil schreibt. | E125 | agent-inbox/64 |
