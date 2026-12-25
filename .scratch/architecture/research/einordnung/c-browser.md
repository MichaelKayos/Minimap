# Einordnung des Fenstervertrags: Browser

Stand: 24.12.2026, Zweig `feature/zielarchitektur-umbau-tickets`. Grundlage: Plan `.scratch/architecture/specs/zielarchitektur.md` (A2, A4, A11, A23, E86, E87, E88, „Zählung des Fenstervertrags je Bereich“). Die Tabelle ist aus dem geladenen Vertrag erzeugt (`src/shared/contract/index.ts`, 816 Einträge: 623 Anfragen, 72 Nachrichten, 121 Ereignisse); kein Eintrag dieses Bereichs fehlt oder steht doppelt.

## Vertragsdateien

`src/shared/contract/browser.ts`; Route `src/main/ipc/routes/browser.ts`; Regeln in `src/shared/browser-policy.ts` und `src/main/adapters/electron/guest-policy.ts`; Vorbild für Agenten: Prüftab in `src/main/studio/check-approvals.ts`.

**Wie gelesen:** Vertrag, Route und beide Policy-Dateien sind gelesen.

## Zusammenfassung

Aufrufbare Einträge: **17** (13 Anfragen, 4 Nachrichten); dazu 4 Ereignisse, die keine Zeile bekommen. Die Zahlen decken sich mit der Zählung des Plans.

| Einordnung | Einträge |
| --- | --- |
| fensterprivat | 12 |
| offen | 5 |
| **Summe** | **17** |

Die offenen Zeilen sind entschieden; den Ausgang je Zeile nennt der Nachtrag am Ende.

Lesarten: „Stufe“ nennt bei `nur Mensch` „Besitzer“ (das Tor nimmt den Aufruf nur vom Fenster an, gleich mit welcher Stufe, A23); bei `fensterprivat`, `Protokoll` und `entfällt` steht ein Strich, weil keine Operation entsteht. In der Bemerkung steht zuerst, woher die Umgebung kommt: „Umgebung vom Fenster“ (die Route nimmt sie vom rufenden Fenster, als Operation wird sie ein Argument), „Umgebung als Argument, gegen das Fenster geprüft“, „Umgebung als Argument, ein Fenster muss sie zeigen (`not-open`)“, „ohne Umgebung (Profil)“, „ohne Umgebung (Erweiterungs-Host)“, „hängt am rufenden Fenster“ (braucht `needsApp`) oder „Pfad als Argument“ (ein Ordner oder eine Sandbox, kein Fenster nötig). Die Marke `reads` des Vertrags heißt nicht „lesend“: Sie gilt auch für Einträge, die nur das Fenster bedienen.

## Offene Einträge mit Frage und Empfehlung

Offen sind 5 Einträge: `browser.openTab`, `browser.navigate`, `browser.history`, `browser.closeTab`, `browser.capture`.

- **B1 `browser.openTab`, `navigate`, `history`, `closeTab`: `navigate`-Operationen oder fensterprivat?** Empfehlung: fensterprivat. Die Tabs gehören dem Menschen an seinem Fenster; ein Agent bekommt den Browser nur über den Prüftab, den der Mensch je Session freigibt (`studioCheck.approve`, höchstens 15 Minuten, Schritte über das Werkzeug „studio“). Soll der Katalog das abbilden, dann als Operationen des Prüftabs (öffnen, laden, lesen, aufnehmen) mit Wirkung `navigate`, `needsApp`, Grund `no-window` und der Freigabe als Voraussetzung, nicht als Operationen auf den Tabs des Nutzers. Einzelheiten unten.
- **B2 `browser.capture`: Operation oder fensterprivat?** Empfehlung: fensterprivat. Die Aufnahme ist ein Schritt beim Kommentieren (Bereich wählen, PNG in den App-Daten, danach `studioNotes.create` mit `captureId`). Zum Sehen hat ein Agent das bestehende `view.capture` (`see`).
- **Q1 (gilt für alle Bereiche): Welche Stufe verlangt die Wirkung `navigate`?** `define-operation.ts` kennt die Wirkung, legt aber keine Stufe dafür fest; A11 nennt nur Lesen (`view` oder `see`) und `write` (`control`). Das bestehende `view.show` zeigt etwas im Fenster und trägt `view` mit Wirkung `read`. Empfehlung: `view`, wenn die Operation nur zeigt, was der Aufrufer ohnehin lesen darf (`canvas.show`); `control`, wenn sie etwas lädt oder den Nutzer unterbricht (Browser-Tab laden, Dialog „Neue Session“ öffnen). Immer mit `needsApp` und dem Grund `no-window`.

## Was die Routen heute tun und was eine Operation riskiert

**Heute:** Jeder Eintrag gilt nur für Tabs des rufenden Fensters (die Route gibt den Sender an `studio.openTab(sender, …)` und die übrigen Aufrufe weiter). Die Kennung eines Tabs vergibt die Oberfläche. Höchstens acht Tabs je Fenster.

- `browser.openTab`: legt eine Gastfläche für eine Quelle an. Erlaubt sind nur Projekt-HTML über das eigene Schema `minimap-studio://page/<datei>` (genau eine Datei) und Dev-Adressen mit `http` auf Loopback (`127.0.0.1`, `localhost`, `[::1]`). Externes HTTPS ist aus (`blocked-origin`).
- `browser.navigate`: lädt, lädt neu oder hält an; die Adresse geht durch dieselbe Policy. Die Antwort kommt als Ergebnis, der Stand danach als Ereignis `browser.snapshot-changed`.
- `browser.history`: zurück oder vor im Verlauf des Tabs.
- `browser.closeTab`: schließt die Gastfläche.
- `browser.capture`: nimmt einen Bereich des Tabs als PNG auf und legt ihn in die App-Daten der Umgebung des Fensters, nie unter `.minimap/`; `browser.discardCapture` löscht ihn wieder.
- Die übrigen zwölf Einträge bedienen die Fläche (Rechteck, Standbild, Zeiger, Elementwahl, Tabs sichern) und sind fensterprivat.

**Risiko „Agent steuert einen Browser mit den Anmeldungen des Nutzers“:** Heute klein. Jede Gastfläche läuft in einer flüchtigen Partition je Fenster und Quelle (nie `persist:`), alle Rechte, Geräte, Bildschirmaufnahmen und Downloads sind abgelehnt, Pop-ups und JS-Dialoge sind aus, jede Anfrage geht durch die Policy. Es gibt also keine dauerhaften Sitzungen und keine fremden Seiten. Das Risiko wächst sofort, wenn externes HTTPS oder dauerhafte Partitionen dazukommen; eine Operation müsste dann neu bewertet werden.

**Was als Risiko bleibt, wenn die vier Einträge Operationen werden:**

1. Ein lokaler Dev-Server kann beim Laden etwas tun (GET mit Nebenwirkung, Admin-Seiten, Anmeldung auf `localhost` innerhalb der Partition). Ein Agent mit `control` könnte das auslösen.
2. Der Agent übernimmt die Ansicht des Nutzers: Er lädt in dem Tab um, den der Mensch gerade ansieht oder kommentiert, oder schließt ihn. Verankerte Rückmeldungen verlieren ihr Ziel.
3. Die Grenze von acht Tabs je Fenster: Ein Agent kann sie füllen.
4. Aufnahmen landen in den App-Daten des Profils und bleiben liegen, wenn niemand eine Rückmeldung daraus macht.
5. Ohne Fenster gibt es keine Gastfläche: Jede dieser Operationen braucht `needsApp` und antwortet sonst mit `no-window`.

**Empfehlung je Eintrag:**

| Kennung | Empfehlung | Falls doch Operation |
| --- | --- | --- |
| `browser.openTab` | fensterprivat | `navigate`, `needsApp`, nur in einem eigenen Tab des Agenten (Prüftab), Quelle nur nach Policy |
| `browser.navigate` | fensterprivat | `navigate`, `needsApp`, nur im Prüftab mit Freigabe, nie im Tab des Nutzers |
| `browser.history` | fensterprivat | wie `navigate`, als dessen Aktion |
| `browser.closeTab` | fensterprivat | nur für den eigenen Tab des Agenten |
| `browser.capture` | fensterprivat | lesend (`see`) über das bestehende `view.capture`, kein zweiter Weg |

## Vorschlag zur Teilung in Tickets

Je Gruppe höchstens etwa 15 Operationen. Offene Einträge stehen in keiner Gruppe; die Notiz nennt, wohin sie nach der Entscheidung gehören. Fensterprivate Einträge bleiben im Fenstervertrag und brauchen kein Ticket.

- **BR-1 (nur falls B1 anders entschieden wird) Prüftab als Operationen** (navigate; 0 Einträge, 4 Operationen). Notiz: öffnen, laden, schließen, aufnehmen, jeweils gebunden an die Freigabe aus `studioCheck.approve`; ohne diese Entscheidung entsteht in diesem Bereich keine Operation

## Tabelle

| Kennung | Zweck | Einordnung | Stufe | Antwortform | Bemerkung |
| --- | --- | --- | --- | --- | --- |
| `browser.restore` | Gespeicherte Browser-Tabs der Umgebung lesen | fensterprivat | – | – | Umgebung vom Fenster. Zustand von Tabs |
| `browser.save` | Browser-Tabs und Kommentar-Entwurf lokal sichern | fensterprivat | – | – | Umgebung vom Fenster. Zustand von Tabs |
| `browser.openTab` | Browser-Tab mit Quelle öffnen | offen | control (Frage Q1) | Ergebnis | hängt am rufenden Fenster. Der Tab gehört dem rufenden Fenster; die Kennung des Tabs vergibt die Oberfläche. Frage B1 |
| `browser.navigate` | Tab laden, neu laden oder anhalten | offen | control (Frage Q1) | Ergebnis + Strom (`browser.snapshot-changed`) | hängt am rufenden Fenster. Wirkt auf einen Tab des rufenden Fensters. Frage B1 |
| `browser.history` | Im Tab zurück oder vor gehen | offen | control (Frage Q1) | Ergebnis + Strom (`browser.snapshot-changed`) | hängt am rufenden Fenster. Folgt der Entscheidung zu `navigate`. Frage B1 |
| `browser.closeTab` | Tab schließen | offen | control (Frage Q1) | Ergebnis | hängt am rufenden Fenster. Folgt der Entscheidung zu `openTab`. Frage B1 |
| `browser.reportBounds` | Rechteck der Gastfläche melden | fensterprivat | – | – | hängt am rufenden Fenster. Nachricht. Fläche des Browsers |
| `browser.freeze` | Tab einfrieren und Standbild liefern | fensterprivat | – | – | hängt am rufenden Fenster. Fläche des Browsers |
| `browser.hide` | Gastfläche hinter dem Standbild verbergen | fensterprivat | – | – | hängt am rufenden Fenster. Nachricht. Fläche des Browsers |
| `browser.thaw` | Tab wieder auftauen | fensterprivat | – | – | hängt am rufenden Fenster. Nachricht. Fläche des Browsers |
| `browser.hover` | Knoten unter dem Zeiger mit Rahmen lesen | fensterprivat | – | – | hängt am rufenden Fenster. Markieren auf der Fläche |
| `browser.pick` | Element unter einem Punkt mit Anker lesen | fensterprivat | – | – | hängt am rufenden Fenster. Markieren auf der Fläche |
| `browser.pickNode` | Element aus der Elementliste wählen | fensterprivat | – | – | hängt am rufenden Fenster. Markieren auf der Fläche |
| `browser.candidates` | Benannte Elemente der Seite auflisten | fensterprivat | – | – | hängt am rufenden Fenster. Elementliste für den Tastaturweg; Agenten lesen die Seite über die Schritte des Prüftabs |
| `browser.reanchor` | Ziele der Rückmeldungen auf der Seite wiederfinden | fensterprivat | – | – | hängt am rufenden Fenster. Liest dazu die aktive Regel des Produktmodells der Umgebung des Fensters |
| `browser.capture` | Bereich des Tabs als PNG aufnehmen | offen | see | Ergebnis | hängt am rufenden Fenster. Schreibt ein PNG in die App-Daten der Umgebung des Fensters, nie unter `.minimap/`. Frage B2 |
| `browser.discardCapture` | Aufnahme ohne Rückmeldung löschen | fensterprivat | – | – | Umgebung vom Fenster. Nachricht. Aufräumen nach einem abgebrochenen Kommentar |

## Nachtrag: Ausgang der offenen Zeilen

Stand: 24. Dezember 2026. Die Zeilen der Tabelle oben bleiben, wie sie erhoben wurden. Hier steht je offener Zeile, was nach den Entscheidungen des Plans gilt. Nach E129 bleiben alle 17 Einträge des Browsers beim Fenster. Agenten erreichen einen Browser nur über den Prüftab mit Freigabe des Nutzers und sehen über `view.capture`.

Lesart: „Ticket“ nennt das Bauticket. Bei „fensterprivat“ steht dort das Ticket, das die Kennung als fensterprivat nennt, sonst „–“. Die geschlossene Liste aller Einträge, die keine Operation sind, baut app-rahmen/132. app-rahmen/126 nennt alle 17 Einträge des Browsers als fensterprivat, ohne Kennungen.

| Eintrag | Frage | Ausgang | Entscheidung | Ticket |
| --- | --- | --- | --- | --- |
| `browser.openTab` | B1 | fensterprivat (Fläche des Browsers) | E129 | – |
| `browser.navigate` | B1 | fensterprivat (Fläche des Browsers) | E129 | – |
| `browser.history` | B1 | fensterprivat (Fläche des Browsers). E129 nennt die Kennung nicht; sie gehört zu „alle 17 Einträge“. | E129 | – |
| `browser.closeTab` | B1 | fensterprivat (Fläche des Browsers). E129 nennt die Kennung nicht; sie gehört zu „alle 17 Einträge“. | E129 | – |
| `browser.capture` | B2 | fensterprivat (Fläche des Browsers). `studioNotes.create` nimmt `captureId` darum nur vom Fenster. | E129 | design-studio/31 |
