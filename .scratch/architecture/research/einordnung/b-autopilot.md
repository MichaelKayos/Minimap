# Einordnung des Fenstervertrags: Autopilot

Stand: Worktree `feature-zielarchitektur-umbau-tickets`, Commit `eb2136528`. Plan: A1 und E98 (`minimap autopilot <Ordner>` als Handlung des Menschen am Terminal), E73 (der Autopilot läuft im Kern), A23.

**Welche Verträge:** `autopilot`. Die Zahlen stimmen mit dem Plan überein (10 Anfragen, 1 Nachricht, 1 Ereignis). Der Schalter „Autopilot“ an Feature und Epic liegt im Vertrag `workflow` (`setFeatureAutopilot`, Route `feature-autopilot.ts`) und gehört zum Bereich Board; für ihn gilt dieselbe Regel.

**Wie gelesen:** Der Vertrag und die Routen `routes/autopilot.ts` und `routes/pr-automation.ts` ganz, vom Wächter (`src/main/autopilot/watcher.ts`) nur `dialog`, `resume` und der Kommentar an `attach`. Von `retry` ist der Kommentar und der Rumpf in `src/main/autopilot/retry.ts` gelesen. `adoptSelection`, `prStart`, `prPreview` und `savePrOptions` sind nach Kommentar und Route eingeordnet, ohne Blick in den Dienst.

## Zahlen

11 aufrufbare Einträge (10 Anfragen, 1 Nachricht); dazu 1 Ereignis, das hier nur als Antwortform vorkommt. Die Zahlen sind aus den Tabellenzeilen gerechnet; ein Skript hat die Kennungen und die Art gegen die Vertragsdateien geprüft.

| Einordnung | Einträge |
| --- | --- |
| `lesend` | 4 |
| `schreibend` | 1 |
| `nur Mensch` | 1 |
| `fensterprivat` | 1 |
| `offen` | 4 |
| **Summe** | **11** |

Je Vertragsdatei:

- `autopilot` (`src/shared/contract/autopilot.ts`): 11 Einträge (4 lesend, 1 schreibend, 1 nur Mensch, 1 fensterprivat, 4 offen)

## Offene Einträge und Fragen

Einordnung `offen` (4 Einträge). Die Regel „schaltet den Autopiloten ein oder aus“ entscheidet sie nicht:

- **AP-F1 · `autopilot.resume`:** „Fortsetzen“ hebt „angehalten“ auf und beendet das Warten auf ein Limit ohne Zeitpunkt. Ist das Einschalten? **Empfehlung:** nur Mensch. Angehalten wird an einer Grenze oder nach einem Fehler; das Fortsetzen ist die Entscheidung, wieder ohne Aufsicht zu starten.
- **AP-F2 · `autopilot.prStart`:** Der Eintrag startet einen Stapel von Sessions für die Tickets eines Pull Requests. **Empfehlung:** nur Mensch. Er wirkt wie das Einschalten des Autopiloten für einen Pull Request; einzelne Sessions startet ein Aufrufer mit `control` über `sessions.start`.
- **AP-F3 · `autopilot.savePrOptions`:** Der Eintrag speichert Modus (`manual`, `assisted`, `automatic`, `review`) und Grenzen im Profil; `prStart` prüft dagegen. Trägt die Einstellung Rechte? **Empfehlung:** nur Mensch (E88: Was Rechte trägt, liegt im Profil und wird nur vom Besitzer geschrieben).
- **AP-F4 · `autopilot.retry`:** „Erneut starten“ startet genau ein Ticket sofort, auch bei ausgeschaltetem oder angehaltenem Autopiloten und über die belegten Plätze hinaus (`src/main/autopilot/retry.ts`). Ist das ein Start wie `sessions.start`, oder umgeht es den Schalter? **Empfehlung:** schreibend mit `control`. Der Eintrag schaltet nichts ein, startet eine einzige Session für ein benanntes Ticket und weigert sich, wenn dort schon etwas läuft; das entspricht dem Start einer Terminal-Session mit erstem Prompt aus E100. Wer AP-F1 und AP-F2 anders entscheidet, sollte diesen Eintrag mitentscheiden.

## Hinweise

- **H1 · `autopilot.saveConfig` ganz nur für den Menschen:** Die Konfiguration trägt den Schalter `on`. Ein Teilen (Schalter beim Menschen, der Rest mit `control`) empfehle ich nicht: Auch `profile` (das Rechteprofil der Läufe), Anbieter, Modell und `concurrency` bestimmen, was ohne Aufsicht läuft.
- **H2 · Ohne Fenster:** Der Wächter eines Ordners lebt heute, solange ein Fenster den Ordner zeigt (`attach` in `watcher.ts`), und `autopilot.dialog` lässt ihn auch ausgeschaltet lesen. Mit E98 hält der Kern den Wächter; `autopilot.state` wird dann eine Operation mit Ergebnis und Strom, und `dialog` bleibt ein Eintrag des Fensters.
- **H3 · Geheimnisse:** Kein Eintrag trägt Schlüssel. `autopilot.state` kann unter `stuck` die Ausgabe eines Fehlstarts tragen.

## Vorschlag für den Schnitt in Tickets

Nach E76 je ein Ticket für lesende und für schreibende Operationen; beide liegen weit unter 15 Einträgen.

- **APL1 · Autopilot lesen**, 4 Einträge: `autopilot.prOptions`, `autopilot.prPreview`, `autopilot.config`, `autopilot.state`
- **APS1 · Autopilot schreiben** (die vier offenen Einträge kommen nach der Entscheidung dazu oder bleiben beim Fenster), 1 Eintrag: `autopilot.adoptSelection`

Nicht in einer Gruppe: `autopilot.saveConfig` (nur Mensch), die 4 offenen Einträge und `autopilot.dialog` (fensterprivat). Sie gehören in das Ticket für den Nutzer „Einordnung bestätigen“.

## Tabelle

Abkürzungen in der Tabelle:

- **Art:** A = Anfrage, N = Nachricht.
- **U:F:** Der Eintrag nimmt die Umgebung vom rufenden Fenster (`registry.environmentOf`). Als Operation braucht er sie als Argument oder aus der Bindung des Aufrufers. **U:–:** Er braucht keine Umgebung.
- **G:** ob die Antwort Geheimnisse tragen kann. `nein`; `Inhalt` (Text aus Transkript, Diff, Stand oder Ausgabe, der Eingefügtes enthalten kann, aber keine Schlüssel von Minimap); sonst ausgeschrieben.
- **Stufe `owner`:** nur das Fenster (A23). **`–`:** keine Operation.
- **Einordnung `teilen`:** Der Eintrag bündelt Teile verschiedener Einordnung; die Teile stehen in der Bemerkung.
- **Antwortform „Ergebnis (danach `…`)“:** Die Antwort kommt als Ergebnis; das genannte Ereignis ist nur das Signal an Beobachter, neu zu lesen. **„Strom (Ende von `…`)“:** Der Eintrag bestellt einen Strom ab.
- **Ticket:** die Gruppe aus dem Abschnitt „Vorschlag für den Schnitt in Tickets“.

### `autopilot` (11)

| Kennung | Art | Zweck | Einordnung | Stufe | Antwortform | Bemerkung | Ticket |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `autopilot.prOptions` | A | Autopilot-Optionen eines Pull Requests lesen | `lesend` | see | Ergebnis | U:F · G:nein | APL1 |
| `autopilot.savePrOptions` | A | Speichert Modus und Grenzen für einen Pull Request | `offen` | (Empfehlung: owner) | Ergebnis | U:F · G:nein · Liegt im Profil (`prProfile`); der Modus entscheidet, ob `prStart` Läufe ohne Aufsicht zulässt. Frage AP-F3. | – |
| `autopilot.prPreview` | A | Vorschau: welche Tickets eines Pull Requests starten würden | `lesend` | see | Ergebnis | U:F · G:nein · Derselbe Weg wie `prStart`, ohne Stapel: startet nichts. | APL1 |
| `autopilot.prStart` | A | Startet den Autopiloten für Tickets eines Pull Requests | `offen` | (Empfehlung: owner) | Ergebnis | U:F · G:nein · Startet einen Stapel von Sessions ohne Aufsicht, geprüft gegen die gespeicherten Optionen (`admission`). Frage AP-F2. | – |
| `autopilot.config` | A | Konfiguration des Autopiloten für den Ordner | `lesend` | see | Ergebnis | U:F · G:nein | APL1 |
| `autopilot.saveConfig` | A | Speichert die Konfiguration, samt Schalter an oder aus | `nur Mensch` | owner | Ergebnis (danach `autopilot.changed`) | U:F · G:nein · Trägt `on`, dazu Rechteprofil (`profile`), Anbieter, Modell und `concurrency`; lokal je Rechner und Ordner. Hinweis H1. | – |
| `autopilot.state` | A | Stand des Wächters mit Verlauf der Läufe | `lesend` | see | Ergebnis + Strom (`autopilot.changed`) | U:F · G:Inhalt möglich (Ausgabe eines Fehlstarts unter `stuck`) · Ohne Wächter aus dem Gespeicherten. | APL1 |
| `autopilot.retry` | A | Startet genau dieses Ticket sofort erneut | `offen` | (Empfehlung: control) | Ergebnis | U:F · G:nein · Startet eine Terminal-Session ohne Aufsicht, laut `src/main/autopilot/retry.ts` „auch wenn der Autopilot aus oder angehalten ist oder alle Plätze belegt sind“; liefert ihre Kennung. Im Register eine Session mit `origin.automatic`. Frage AP-F4. | – |
| `autopilot.resume` | A | Hebt „angehalten“ auf | `offen` | (Empfehlung: owner) | Ergebnis (danach `autopilot.changed`) | U:F · G:nein · Hebt auch das Warten auf ein Limit ohne Zeitpunkt auf (`watcher.ts`, `resume`). Frage AP-F1. | – |
| `autopilot.adoptSelection` | A | Schreibt die lokale Auswahl in die `spec.md` der Features | `schreibend` | control | Ergebnis | U:F · G:nein · Ändert Dateien des Projekts und löscht danach die lokale Auswahl. | APS1 |
| `autopilot.dialog` | N | Meldet, ob der Dialog „Autopilot“ offen ist | `fensterprivat` | – | – | U:F · Zustand eines Dialogs. Nebenwirkung: Solange er offen ist, liest der Wächter auch ausgeschaltet; ohne Fenster ersetzt das der Strom von `autopilot.state`. Der Vertrag markiert den Eintrag nicht mit `reads: true`. | – |
