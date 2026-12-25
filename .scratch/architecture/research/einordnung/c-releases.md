# Einordnung des Fenstervertrags: Releases

Stand: 25.12.2026, gelesen auf `e8add5436` (Umbau mit `main` bis `2aa834abd`, Pull Request #284). Grundlage: Plan `.scratch/architecture/specs/zielarchitektur.md` (A2, A4, A5, A11, A23, E76, E116, E121, E126, E146, E278, E281, E282) und die Spec [Releases](../../../releases/spec.md) (D1 bis D32). Keine andere Tabelle unter `einordnung/` führt diesen Bereich.

## Vertragsdateien

`src/shared/contract/releases.ts` (4 Anfragen, 2 Nachrichten, 1 Ereignis); Route `src/main/ipc/routes/releases.ts`; Dienst `src/main/releases/` (`releases.ts`, `watch.ts`, `folder.ts`); reine Regeln `src/shared/releases/`. Der Kern registriert die Route (`routeReleases` in `src/main/ipc/routes/all.ts`). Aufrufer in der Oberfläche ist nur der Store `src/renderer/src/stores/releases.ts`.

**Wie gelesen:** Vertrag, Route, Dienst, Store und aus `src/shared/releases/` `change.ts`, `write.ts`, `publish.ts` und `scope.ts` sind gelesen, der Rest in Auszügen. Der ganze Vertrag hat auf diesem Stand 740 aufrufbare Einträge (663 Anfragen, 77 Nachrichten) und 130 Ereignisse, in Node geladen und nach `kind` gezählt.

## Zusammenfassung

Aufrufbare Einträge: **6**; dazu 1 Ereignis. Fensterprivat ist keiner, zum Protokoll des Erweiterungs-Hosts gehört keiner.

| Einordnung | Einträge |
| --- | --- |
| lesend | 3 |
| schreibend | 2 |
| Strom-Ende | 1 |
| **Summe** | **6** |

Daraus werden acht Operationen: fünf lesende, davon eine ein Strom, und drei schreibende.

## Offene Einträge mit Frage und Empfehlung

Keiner der Einträge ist offen. Wer ein Release veröffentlicht (R1, E281) und wer es absagt oder ein veröffentlichtes ändert (R7, E282), hat der Nutzer entschieden.

- **R1 Wer ein Release veröffentlicht.** E124 behält dem Menschen Abnahme und Merge vor; E159 lässt das Schließen eines Tickets bei `control`. Ein Release nennen beide nicht, und auch sonst sagte es der Plan bis E281 nicht. Für den Menschen spricht: „Ein veröffentlichtes Release öffnet die Oberfläche nicht wieder; das geht nur von Hand in der Datei“ (D9). Dagegen: „Veröffentlichen …“ schreibt nur Markdown und startet nichts (D25). **Entschieden (E281, Nutzer, 25.12.):** nur der Mensch im Fenster; ein Agent bereitet vor und liest die Vorschau. Die Operation trägt das Merkmal. Das Merkmal schließt den Weg über die Operation, nicht die Datei (Anmerkung „Andere Wege zur Datei“).
- **R7 Absagen und ein veröffentlichtes Release ändern:** E281 erlaubt einem Agenten anlegen, ändern, umplanen und Kriterien abhaken; das Absagen, das Wiedereinplanen eines abgesagten und die Release Notes und Meldungen an einem veröffentlichten nennt es nicht. Die Einordnung empfahl zuerst `control`, weil alles davon in der App rückgängig zu machen ist; gefragt wurde der Nutzer mit der Empfehlung „nur der Mensch“, weil Absagen und nachträgliches Ändern nach außen wirken wie das Veröffentlichen. **Entschieden (E282, Nutzer, 25.12.):** Absagen und Änderungen an einem veröffentlichten nur der Mensch im Fenster (releases/15). Das Wiedereinplanen eines abgesagten nannte die Frage nicht; es bleibt beim Menschen, weil es seine Absage aufhöbe (Auslegung). Das gilt dem Schreiben; `releases.preview` zeigt den Diff weiter jedem mit Stufe.

## Eingeordnet, mit Begründung

- **R2 Anlegen, umplanen und Kriterien abhaken mit `control`** (für das Absagen gilt E282)**:** folgt aus A11 (jede Operation mit Wirkung `write` verlangt `control` im Ordner der Wirkung); ein Merkmal nach A23 nennt der Plan dafür nicht. Das „von Hand“ in D23 steht im Gegensatz zu dem Stand, der von einem Ticket kommt, nicht zu einem Agenten; bei Ticketkriterien genügt `control` ebenso (`workflow.update`, Art `criterion`). Alles davon lässt sich in der App zurücknehmen.
- **R3 Veröffentlichen als eigene Operation:** Der Eintrag `releases.save` schreibt heute alles: Felder, Umfang, Kriterien, Release Notes, Meldungen und auch das Veröffentlichen (`publishChanges` in `src/shared/releases/publish.ts`, gerufen in `PublishReleaseDialog.vue`). Veröffentlichen ist eine eigene Handlung mit eigenen Regeln (D5, D9) und wird darum nach E116 (2) eine eigene Operation, dazu ihre Vorschau. Die Vorschau gibt einen Stand zurück, den `releases.publish` verlangt; so erkennt der Kern, dass sich seitdem etwas geändert hat.
- **R4 Regeln, die nur die Oberfläche hält:** Vier Regeln prüft der Hauptprozess heute nicht. (a) `shipped` rechnet der Dialog aus dem Board des Fensters; der Dienst schreibt jede Liste. (b) Veröffentlichen lässt sich nur ein offenes Release (`plannable` in `publishChanges`). (c) An einem abgesagten ändert die Seite nur den Status, und nur zurück auf „geplant“; Name, Zieldatum, Umfang und Kriterien sind gesperrt (`statusChoices` und `settledEdit` in `details.ts`, `plannable` in `planning.ts`; D13, D15). (d) Meldungen nimmt nur ein veröffentlichtes (`followUpChange` in `follow-ups.ts`, D27). `changedRelease` weist nur Änderungen an einem veröffentlichten ab. Für einen Aufrufer ohne Fenster gälten sie sonst nicht. (c) und (d) gehören an eine Stelle, in `changedRelease`: Vorschau, Speichern und Veröffentlichen gehen alle hindurch.
- **R5 Lesen als Ergebnis und als Strom:** `watch` antwortet heute nur über das Ereignis `state`. MCP bietet einen Strom nicht als Werkzeug an (agenten-zugriff/38); damit ein Agent Releases lesen kann (A5), gibt es das Lesen auch als Ergebnis, wie `board.show` neben dem Strom des Boards (workflow-board/67, 71).
- **R6 Präfix `releases.`:** Der Bereich hat einen eigenen Dienst und eine eigene Datei im Vertrag; E146 verlangt ein Präfix je Bereich. Eine Kern-Erweiterung `releases` gibt es nicht, die Operationen liegen im Katalog des Kerns.

## Anmerkungen

- **Bindung ans Fenster:** Die Umgebung kommt aus `registry.environmentOf(sender)`; ohne sie antworten die vier Anfragen `folder-not-open`, `watch` tut nichts. Der Wächter hängt je Verbindung an einem `WindowPart` (`ReleasesOfWindow`). Den Basisordner liest der Dienst bei jedem Lesen aus der Konfiguration des Boards; dass er wechselt, erfährt er aus `board.watch.onSnapshot`, also nur, solange ein Fenster das Board zeigt. Das löst workflow-board/71 für das Board; der Dienst der Releases zieht danach um.
- **Pfade:** Ein Aufrufer nennt nur `fileName`. `childEntry` weist Trenner und `..` ab, und der Ordner ist immer `<Basisordner>/releases/plan/`. Ein Verweis nach außen antwortet `refused`. Liegt der Ordner in Minimaps Datenordner, gilt E278 (agenten-zugriff/65).
- **Gleichzeitige Schreiber:** Der Dienst schreibt je Umgebung nacheinander (`createSerially`) und nur gegen den gelesenen Stand (`hash`). Mehrere Dateien schreibt er ganz oder gar nicht; was sich nach einem Abbruch nicht zurücknehmen ließ, nennt `written`.
- **Andere Wege zur Datei:** Ein Release ist eine gewöhnliche Markdown-Datei. Wer mit `control` Dateien speichert oder löscht (dateien/94), ein Schreibwerkzeug von Minimap oder ein eigenes Terminal hat, erreicht sie auch ohne `releases.*`, samt Status „veröffentlicht“. Das gilt ebenso für Tickets und Marken und ist die Grenze des Merkmals im Plan („Aufrufermodell je Gesicht“, E84), kein Kriterium der Releases.
- **Felder, die Text oder `null` nehmen:** `name` und `plannedReleaseDate` in `releases.create`, `feature` beim Anlegen eines Tickets. Das JSON-Schema wird dafür `anyOf`, und die CLI liest so ein Flag als JSON-Text (`flagOf` in `src/shared/agent-api/cli-face.ts`): `--name Sommer` wäre `invalid-input`. Der Fenstervertrag hat viele solche Felder; die Regel dafür steht darum einmal in agenten-zugriff/54.
- **Größe:** Ein Stand trägt bis zu 500 Dateien von je höchstens 1 MB samt Text; eine Antwort an CLI oder MCP kann das nicht immer fassen.
- **Worktrees:** Ohne Fenster kennt das Board nur den Hauptordner (Grenze aus workflow-board/67). Was als erledigt zählt, kann darum ohne Fenster weniger sein als mit. Ruft das Fenster, muss die Rechnung im Kern dieselben Tickets zählen wie heute der Dialog.
- **Host-Dienste und `core`:** nichts Neues. `src/main/releases/` gehört dem Kern; `tests/lint/core-glieder-erlaubt.ts` hat weiter 133 Einträge (E137, E138 und E165 greifen nicht).
- **Einstellungen und Profil:** keine neue Einstellung und kein neues Dokument. Die gemerkten Tabs des Fensters tragen zwei Felder mehr (`releases` und `release` in `src/shared/contract/stored-tabs.ts`); das ist Layout und bleibt fensterprivat (A2). Ungespeicherte Züge und Eingaben (`release-planning.ts`, `release-edits.ts`) leben nur im Fenster.
- **Ereigniskatalog:** nichts Neues; „Release veröffentlicht“ meldet niemand.
- **Blick auf das Fenster:** `view.show` nennt für Ansicht und Seite eines Releases nur `features` (`placeSubject` in `page-context.ts`), und `open.view` öffnet sie nicht. Das ist eine Lücke der Ansicht, kein Eintrag dieses Vertrags; ein Ticket gibt es dafür nicht.
- **`workflow.createTicket` mit `feature: null`** ist kein neuer Eintrag. Er bleibt in Gruppe B3 der [Tabelle des Boards](a-board-workflows.md); was sich ändert, trägt workflow-board/72.

## Tabelle

Die Kennungen der Operationen sind Vorschläge; entschieden ist nur, dass jeder Bereich ein Präfix hat (E146).

| Kennung | Zweck | Einordnung | Stufe | Antwortform | Wer darf | Operation | Bemerkung |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `releases.watch` | Stand der Release-Dateien beobachten | lesend | see | Strom (heute `releases.state`), dazu Ergebnis (R5) | jeder mit Stufe | `releases.watch` und `releases.show` | Nachricht. Je Datei Name, Pfad, `hash` und Inhalt oder der Grund, warum sie ungültig ist; `problem` für den Ordner (`outside`, `unreadable`, `truncated`). Fehlt der Ordner, ist die Liste leer |
| `releases.unwatch` | Beobachtung beenden | Strom-Ende | – | – | – | das Abmelden vom Strom (E126) | Nachricht |
| `releases.previewCreate` | Diff eines neuen Releases zeigen | lesend | see | Ergebnis | jeder mit Stufe | `releases.preview-create` | Schreibt nichts |
| `releases.create` | Release als neue Datei anlegen, samt Ordner | schreibend | control | Ergebnis | jeder mit Stufe (R2) | `releases.create` | Überschreibt nie (`exists`); der Aufrufer nennt Version, Name und Zieldatum, nie einen Pfad |
| `releases.preview` | Diffs mehrerer Änderungen zeigen | lesend | see | Ergebnis | jeder mit Stufe | `releases.preview`; fürs Veröffentlichen `releases.preview-publish` (R3) | Schreibt nichts |
| `releases.save` | Änderungen an mehreren Dateien gegen den gelesenen Stand schreiben | schreibend | control | Ergebnis | `releases.save`: jeder mit Stufe (R2), Absagen, abgesagte und veröffentlichte Releases nur der Mensch (R7, E282); `releases.publish`: nur der Mensch (E281) | `releases.save` und `releases.publish` (R3) | Höchstens 200 Dateien je Aufruf. Gründe: `changed`, `released`, `invalid-file`, `invalid-fields`, `refused`, `failed`. Löscht nichts, trägt „zerstörend“ nicht (E186) |

Das Ereignis `releases.state` ist keine Operation: Es wird das Element des Stroms.

## Vorschlag zur Teilung in Tickets

- **RE-1 Releases lesen** (4 Einträge, 4 Operationen): `releases.watch`, `releases.unwatch`, `releases.previewCreate`, `releases.preview` · releases/14
- **RE-2 Releases schreiben** (2 Einträge, 4 Operationen, darunter die Vorschau zum Veröffentlichen): `releases.create`, `releases.save` · releases/15
