# Einordnung des Fenstervertrags: Studio und Design

Stand: 24.12.2026, Zweig `feature/zielarchitektur-umbau-tickets`. Grundlage: Plan `.scratch/architecture/specs/zielarchitektur.md` (A2, A4, A11, A23, E86, E87, E88, „Zählung des Fenstervertrags je Bereich“). Die Tabelle ist aus dem geladenen Vertrag erzeugt (`src/shared/contract/index.ts`, 816 Einträge: 623 Anfragen, 72 Nachrichten, 121 Ereignisse); kein Eintrag dieses Bereichs fehlt oder steht doppelt.

## Vertragsdateien

`src/shared/contract/studio.ts`, `studio-notes.ts`, `studio-handoffs.ts`, `studio-check.ts`, `studio-design-systems.ts`, `studio-dev.ts` (Kern-Erweiterung `design-studio`, Routen `src/main/ipc/plugins/design-studio/`), `interviews.ts`, `ideation.ts`, `personas.ts`, `research-pool.ts` (Kern-Erweiterung `studio-assistants`, Routen `src/main/ipc/plugins/studio-assistants/`), `canvas.ts` (Kern-Erweiterung `canvas`, Route `src/main/ipc/plugins/canvas/routes.ts`). „ECS“ ist kein eigener Vertragsbereich: Es ist das Produktmodell hinter `studio.inventory`, `studio.evidence` und `studio.model` (`src/shared/studio/product-model.ts`). `studioExchange` und `styleRules` gehören zur Kern-Erweiterung `interactions` und damit nicht hierher.

**Wie gelesen:** Verträge und Routen sind Eintrag für Eintrag gelesen. Nur nach Vertrag und Kommentar eingeordnet: `canvas.watchFiles` (die Datei `watch.ts` der Canvas-Route ist nicht gelesen).

## Zusammenfassung

Aufrufbare Einträge: **58** (56 Anfragen, 2 Nachrichten); dazu 10 Ereignisse, die keine Zeile bekommen. Die Zahlen decken sich mit der Zählung des Plans.

| Einordnung | Einträge |
| --- | --- |
| lesend | 14 |
| schreibend | 29 |
| navigate | 1 |
| fensterprivat | 2 |
| offen | 12 |
| **Summe** | **58** |

Die offenen Zeilen sind entschieden; den Ausgang je Zeile nennt der Nachtrag am Ende.

Lesarten: „Stufe“ nennt bei `nur Mensch` „Besitzer“ (das Tor nimmt den Aufruf nur vom Fenster an, gleich mit welcher Stufe, A23); bei `fensterprivat`, `Protokoll` und `entfällt` steht ein Strich, weil keine Operation entsteht. In der Bemerkung steht zuerst, woher die Umgebung kommt: „Umgebung vom Fenster“ (die Route nimmt sie vom rufenden Fenster, als Operation wird sie ein Argument), „Umgebung als Argument, gegen das Fenster geprüft“, „Umgebung als Argument, ein Fenster muss sie zeigen (`not-open`)“, „ohne Umgebung (Profil)“, „ohne Umgebung (Erweiterungs-Host)“, „hängt am rufenden Fenster“ (braucht `needsApp`) oder „Pfad als Argument“ (ein Ordner oder eine Sandbox, kein Fenster nötig). Die Marke `reads` des Vertrags heißt nicht „lesend“: Sie gilt auch für Einträge, die nur das Fenster bedienen.

## Offene Einträge mit Frage und Empfehlung

Offen sind 12 Einträge: `studio.rename`, `studioHandoffs.send`, `studioHandoffs.apply`, `studioHandoffs.deliver`, `studioCheck.approve`, `studioCheck.revoke`, `studioDesignSystems.show`, `studioDesignSystems.chooseFile`, `interviews.ask`, `interviews.cancel`, `ideation.proposals`, `ideation.start`.

- **S1 `studio.rename`, `interviews.cancel`: entfallen sie?** Beide haben keinen Aufrufer in `src/` und `tests/` außerhalb von Vertrag und Route. Empfehlung: `studio.rename` als schreibende Operation behalten (Route und Kern sind fertig, Umbenennen ist für CLI und Agenten nützlich; A2 verlangt es aber nicht, weil die Oberfläche es nicht anbietet). `interviews.cancel` entfällt: Den Abbruch eines Laufs zum Modell trägt mit A6 die Harness-Laufzeit.
- **S2 `studioHandoffs.send`, `apply`, `deliver`: Darf ein Agent sie rufen?** Sie tippen den Auftrag in eine laufende Terminal-Session; E92 erlaubt das nur dem Fenster und einem Gerät mit `control`. Empfehlung: schreibend mit `control`, aber mit der Schranke aus E92 am Eintrag (für `minimap-agent` und `external` ein geschlossener Grund). Dazu teilen: „Auftrag anlegen“ (Datei im Arbeitsordner, für alle mit `control`) und „zustellen“ (nur Fenster und Gerät).
- **S3 `studioCheck.approve`, `revoke`: nur Mensch?** Die Freigabe gibt einer Session für höchstens 15 Minuten das Recht, den Prüftab des Fensters zu steuern; die Regelliste nennt sie nicht. Empfehlung: beide nur Mensch (A23), mit `needsApp`; `revoke` ebenso, weil die Freigabe am Fenster hängt.
- **S4 `studioDesignSystems.show`: lesend, obwohl es Dateien erzeugt?** Der Eintrag trägt bewusst kein `reads`, weil das Lesen `tokens.css` und Token-Blöcke nachzieht. Empfehlung: als Strom lesend (`see`) führen und das Nachziehen in den Kern legen (beim Öffnen der Umgebung und bei Änderung der `DESIGN.md`), damit eine Lese-Operation nichts schreibt.
- **S5 `studioDesignSystems.chooseFile` und `import` mit Quelle `chosen`: teilen?** Die Dateiwahl ist die Sicherheitsgrenze für einen Import von außerhalb des Projekts. Empfehlung: nicht teilen. `chooseFile` und der Import mit `chosen` bleiben ein fensterprivater Ablauf; die Operation `import` nimmt nur die Quelle `project`.
- **S6 `interviews.ask`, `ideation.proposals`, `ideation.start`: Wer erteilt die Einwilligung?** Alle drei zeigen in der Route einen Einwilligungsdialog, bevor Inhalte an ein Modell gehen. Empfehlung: Die Einwilligung wird eine eigene Operation nur für den Menschen (je Ordner gemerkt). Die Läufe selbst (`ask`, `proposals`, `generate`, `research`) sind schreibend mit `control` und antworten ohne Einwilligung mit einem geschlossenen Grund; `ideation.start` entfällt dann als eigener Eintrag.
- **Q1 (gilt für alle Bereiche): Welche Stufe verlangt die Wirkung `navigate`?** `define-operation.ts` kennt die Wirkung, legt aber keine Stufe dafür fest; A11 nennt nur Lesen (`view` oder `see`) und `write` (`control`). Das bestehende `view.show` zeigt etwas im Fenster und trägt `view` mit Wirkung `read`. Empfehlung: `view`, wenn die Operation nur zeigt, was der Aufrufer ohnehin lesen darf (`canvas.show`); `control`, wenn sie etwas lädt oder den Nutzer unterbricht (Browser-Tab laden, Dialog „Neue Session“ öffnen). Immer mit `needsApp` und dem Grund `no-window`.

## Anmerkungen

- **S7 `canvas.show`:** Die Route zeigt nichts, sie beobachtet eine Datei für einen Slot. Als `navigate`-Operation eingeordnet, weil die Regel Einträge an einem Slot so führt; fachlich wäre es ein Strom „Canvas-Datei beobachten“ (`see`) plus das bestehende `view.show` für das Zeigen.
- Die Assistenten (`interviews`, `personas`, `researchPool`) und `studio.inventory`, `evidence`, `model` nehmen die Umgebung als Argument und prüfen sie gegen das Fenster. Als Operation bleibt das Argument, die Prüfung übernimmt das Tor.
- `studio.model` trägt Ein- und Ausgabe als JSON-Text. Eine Operation braucht dafür Schemas (A5).

## Vorschlag zur Teilung in Tickets

Je Gruppe höchstens etwa 15 Operationen. Offene Einträge stehen in keiner Gruppe; die Notiz nennt, wohin sie nach der Entscheidung gehören. Fensterprivate Einträge bleiben im Fenstervertrag und brauchen kein Ticket.

- **ST-1 Studio lesen: Prototypen, Rückmeldungen, Aufträge, Prüftab** (lesend; 6 Einträge, 6 Operationen): `studio.show`, `studio.resolveSource`, `studioNotes.show`, `studioHandoffs.show`, `studioCheck.show`, `studioDev.target`. Notiz: nach S4 dazu `studioDesignSystems.show`
- **ST-2 Produktmodell (ECS)** (lesend und schreibend; 3 Einträge, 6 Operationen): `studio.inventory`, `studio.evidence`, `studio.model`. Notiz: `studio.model` wird vier Operationen: `load`, `save`, `activate`, `reset`
- **ST-3 Prototypen, Rückmeldungen und Aufträge schreiben** (schreibend; 9 Einträge, 9 Operationen): `studio.create`, `studio.remove`, `studio.assign`, `studioNotes.create`, `studioNotes.change`, `studioNotes.restore`, `studioNotes.remove`, `studioHandoffs.hold`, `studioHandoffs.discard`. Notiz: nach S1 dazu `studio.rename`, nach S2 dazu `studioHandoffs.send`, `apply`, `deliver` (dann 13)
- **ST-4 Designsysteme schreiben** (schreibend; 9 Einträge, 9 Operationen): `studioDesignSystems.setDefault`, `studioDesignSystems.create`, `studioDesignSystems.import`, `studioDesignSystems.duplicate`, `studioDesignSystems.link`, `studioDesignSystems.choose`, `studioDesignSystems.ignore`, `studioDesignSystems.restoreHash`, `studioDesignSystems.delete`
- **ST-5 Studio-Assistenten lesen** (lesend; 5 Einträge, 6 Operationen): `interviews.load`, `ideation.history`, `personas.list`, `personas.evidence`, `researchPool.list`. Notiz: dazu der Lese-Teil von `personas.local`
- **ST-6 Studio-Assistenten schreiben** (schreibend; 9 Einträge, 9 Operationen): `interviews.save`, `ideation.generate`, `ideation.research`, `ideation.cancel`, `personas.local`, `personas.save`, `researchPool.create`, `researchPool.insight`, `researchPool.link`. Notiz: nach S6 dazu `interviews.ask`, `ideation.proposals` und die Einwilligung (nur Mensch)
- **ST-7 Canvas** (navigate, lesend, schreibend; 3 Einträge, 3 Operationen): `canvas.show`, `canvas.watchFiles`, `canvas.save`. Notiz: `canvas.watchFiles` kann im Strom von `canvas.show` aufgehen (dann 2)

## Tabelle

| Kennung | Zweck | Einordnung | Stufe | Antwortform | Bemerkung |
| --- | --- | --- | --- | --- | --- |
| `studio.inventory` | Inventar der laufenden App für das Produktmodell lesen | lesend | see | Ergebnis | Umgebung als Argument, gegen das Fenster geprüft; Kern-Erweiterung `design-studio`. Ausgabe ist JSON-Text ohne Schema; als Operation braucht sie ein Ausgabeschema. Teil des Produktmodells (ECS) |
| `studio.evidence` | Belege (Code, Tests, Docs) des Produktmodells lesen | lesend | see | Ergebnis | Umgebung als Argument, gegen das Fenster geprüft; Kern-Erweiterung `design-studio`. Teil des Produktmodells (ECS) |
| `studio.model` | Produktmodell (ECS) laden, speichern, aktivieren, zurücksetzen | schreibend | control (laden: see) | Ergebnis | Umgebung als Argument, gegen das Fenster geprüft; Kern-Erweiterung `design-studio`. Multiplexer über `command` (JSON-Text, `productCommandSchema`): nach Aktion teilen in `load` (lesend) und `save`, `activate`, `reset` (schreibend); Ein- und Ausgabe als Schema statt Text |
| `studio.show` | Prototypen der Umgebung beobachten | lesend | see | Strom (`studio.snapshot`) | Umgebung vom Fenster; Kern-Erweiterung `design-studio`. Antwort heute nur als Ereignis |
| `studio.create` | Prototyp anlegen | schreibend | control | Ergebnis | Umgebung vom Fenster; Kern-Erweiterung `design-studio`. Kennung kommt vom Aufrufer (zweiter Aufruf: `exists`); die Verknüpfung mit dem Standard-Designsystem setzt der Hauptprozess |
| `studio.rename` | Prototyp umbenennen | offen | control | Ergebnis | Umgebung vom Fenster; Kern-Erweiterung `design-studio`. Kein Aufrufer in `src/` und `tests/` (Suche nach `studio.rename`, `.rename(` in `stores/studio*.ts`, `studio-rename`); nur Vertrag und Route. Frage S1 |
| `studio.remove` | Prototyp-Datei löschen | schreibend | control | Ergebnis | Umgebung vom Fenster; Kern-Erweiterung `design-studio`. Nur gegen den gelesenen Stand (`version`); vergisst die Zuordnung der Session |
| `studio.assign` | Session einem Prototyp zuordnen | schreibend | control | Ergebnis | Umgebung vom Fenster; Kern-Erweiterung `design-studio`. Speichert lokal im Profil, nicht im Projekt |
| `studio.resolveSource` | Quelle eines Prototyps auflösen (Datei oder URL) | lesend | see | Ergebnis | Umgebung vom Fenster; Kern-Erweiterung `design-studio`. Nennt den Arbeitsordner der zugeordneten Session |
| `studioNotes.show` | Rückmeldungen der Umgebung beobachten | lesend | see | Strom (`studio-notes.snapshot`) | Umgebung vom Fenster; Kern-Erweiterung `design-studio`. Antwort heute nur als Ereignis |
| `studioNotes.create` | Rückmeldung zu einem Prototyp anlegen | schreibend | control | Ergebnis | Umgebung vom Fenster; Kern-Erweiterung `design-studio`. `captureId` verweist auf eine Aufnahme aus `browser.capture` (fensterprivat); für andere Aufrufer ohne dieses Feld |
| `studioNotes.change` | Kommentar, Review oder Ziele einer Rückmeldung ändern | schreibend | control | Ergebnis | Umgebung vom Fenster; Kern-Erweiterung `design-studio`. Nur gegen den gelesenen Stand |
| `studioNotes.restore` | Gelöschte Rückmeldung wieder anlegen | schreibend | control | Ergebnis | Umgebung vom Fenster; Kern-Erweiterung `design-studio` |
| `studioNotes.remove` | Rückmeldung löschen | schreibend | control | Ergebnis | Umgebung vom Fenster; Kern-Erweiterung `design-studio`. Löscht auch ihre Aufnahmen in den App-Daten |
| `studioHandoffs.show` | Aufträge und Zustelljournal beobachten | lesend | see | Strom (`studio-handoffs.snapshot`) | Umgebung vom Fenster; Kern-Erweiterung `design-studio`. Antwort heute nur als Ereignis |
| `studioHandoffs.send` | Auftrag anlegen und an Session zustellen | offen | control | Ergebnis + Strom (`studio-handoffs.snapshot`) | Umgebung vom Fenster; Kern-Erweiterung `design-studio`. Tippt den Auftrag in die laufende Terminal-Session (`terminals.beginPrompt`); E92 lässt das nur Besitzer und Gerät. Frage S2 |
| `studioHandoffs.apply` | Designsystem-Auftrag an Session des Prototyps zustellen | offen | control | Ergebnis + Strom (`studio-handoffs.snapshot`) | Umgebung vom Fenster; Kern-Erweiterung `design-studio`. Wie `send`, ohne Rückmeldungen. Frage S2 |
| `studioHandoffs.deliver` | Zurückgehaltenen Auftrag wieder zustellen | offen | control | Ergebnis + Strom (`studio-handoffs.snapshot`) | Umgebung vom Fenster; Kern-Erweiterung `design-studio`. Stellt in die Terminal-Session zu. Frage S2 |
| `studioHandoffs.hold` | Wartenden Auftrag zurückhalten | schreibend | control | Ergebnis | Umgebung vom Fenster; Kern-Erweiterung `design-studio`. Ändert nur das Journal im Profil |
| `studioHandoffs.discard` | Auftrag im Journal verwerfen | schreibend | control | Ergebnis | Umgebung vom Fenster; Kern-Erweiterung `design-studio`. Die Auftragsdatei bleibt |
| `studioCheck.show` | Stand der Prüftab-Freigabe dieses Fensters lesen | lesend | view | Ergebnis + Strom (`studio-check.changed`) | hängt am rufenden Fenster; Kern-Erweiterung `design-studio`. Gilt je Fenster; ohne Fenster `no-window` |
| `studioCheck.approve` | Prüftab für eine Session freigeben (höchstens 15 Minuten) | offen | Besitzer | Ergebnis | Umgebung vom Fenster; Kern-Erweiterung `design-studio`. Erteilt einer Session das Recht, den Prüftab dieses Fensters zu steuern (`tabId` des Fensters); die Regeln nennen diese Freigabe nicht. Frage S3 |
| `studioCheck.revoke` | Prüftab-Freigabe dieses Fensters widerrufen | offen | Besitzer | Ergebnis | hängt am rufenden Fenster; Kern-Erweiterung `design-studio`. Nimmt ein Recht zurück. Frage S3 |
| `studioDesignSystems.show` | Designsysteme der Umgebung beobachten | offen | see | Strom (`studio-design-systems.snapshot`) | Umgebung vom Fenster; Kern-Erweiterung `design-studio`. Ohne `reads`: Das Lesen erzeugt `tokens.css` und Token-Blöcke. Frage S4 |
| `studioDesignSystems.setDefault` | Standard-Designsystem setzen | schreibend | control | Ergebnis | Umgebung vom Fenster; Kern-Erweiterung `design-studio`. Gegen den gelesenen Stand von `design-systems.json` |
| `studioDesignSystems.create` | Leeren Ordner und Datei eines Designsystems anlegen | schreibend | control | Ergebnis | Umgebung vom Fenster; Kern-Erweiterung `design-studio` |
| `studioDesignSystems.import` | `DESIGN.md` als Designsystem importieren | schreibend | control | Ergebnis | Umgebung vom Fenster; Kern-Erweiterung `design-studio`. Quelle `project`: gewöhnliche Operation. Quelle `chosen` gilt nur für einen Pfad, den die Dateiwahl dieses Fensters eben geliefert hat; für andere Aufrufer `outside`. Frage S5 |
| `studioDesignSystems.duplicate` | Designsystem duplizieren | schreibend | control | Ergebnis | Umgebung vom Fenster; Kern-Erweiterung `design-studio` |
| `studioDesignSystems.link` | `DESIGN.md` am Ort verknüpfen | schreibend | control | Ergebnis | Umgebung vom Fenster; Kern-Erweiterung `design-studio` |
| `studioDesignSystems.choose` | Designsystem eines Prototyps wählen oder lösen | schreibend | control | Ergebnis | Umgebung vom Fenster; Kern-Erweiterung `design-studio`. Ersetzt danach den Token-Block des Prototyps |
| `studioDesignSystems.ignore` | Änderung am Designsystem für einen Prototyp ignorieren | schreibend | control | Ergebnis | Umgebung vom Fenster; Kern-Erweiterung `design-studio` |
| `studioDesignSystems.restoreHash` | „Ignorieren“ rückgängig machen | schreibend | control | Ergebnis | Umgebung vom Fenster; Kern-Erweiterung `design-studio` |
| `studioDesignSystems.delete` | Designsystem löschen und Prototypen umhängen | schreibend | control | Ergebnis | Umgebung vom Fenster; Kern-Erweiterung `design-studio`. Den Standard nie (`is-default`) |
| `studioDesignSystems.chooseFile` | Dateidialog für `DESIGN.md` öffnen, Namen lesen | offen | – | Ergebnis | Umgebung vom Fenster; Kern-Erweiterung `design-studio`. Dialog und Lesen in einem; der gewählte Pfad schaltet `import` mit `chosen` frei. Frage S5 |
| `studioDev.shown` | Fenster meldet, ob es den Prototyp zeigt | fensterprivat | – | – | hängt am rufenden Fenster; Kern-Erweiterung `design-studio`. Antwort des Fensters auf den Befehl `studio-dev.show` |
| `studioDev.target` | Dev-Browser-Ziel einer Session lesen | lesend | see | Ergebnis | Umgebung vom Fenster; Kern-Erweiterung `design-studio`. Nennt auch, ob der Agent der Session das Werkzeug „studio“ hat |
| `studioDev.adopt` | Geprüfte Fassung in die Nutzeransicht übernehmen | fensterprivat | – | – | hängt am rufenden Fenster; Kern-Erweiterung `design-studio`. Gilt nur dem Prüftab dieses Fensters; Bestätigung des Menschen an seiner Browser-Fläche |
| `interviews.load` | Interviews der Umgebung laden | lesend | see | Ergebnis | Umgebung als Argument, gegen das Fenster geprüft; Kern-Erweiterung `studio-assistants`. Daten liegen im Profil je Ordner |
| `interviews.save` | Stand der Interviews speichern | schreibend | control | Ergebnis | Umgebung als Argument, gegen das Fenster geprüft; Kern-Erweiterung `studio-assistants`. Ganzer Stand gegen `revision`; enthält auch Zustand der Oberfläche (`unsent`) |
| `interviews.ask` | Nächste Frage des Interviewers vom Modell holen | offen | control | Ergebnis | Umgebung als Argument, gegen das Fenster geprüft; Kern-Erweiterung `studio-assistants`. Zeigt beim ersten Mal einen Einwilligungsdialog (`dialog.message`), dann ein Lauf zum Modell (A6: durch den Harness). Frage S6 |
| `interviews.cancel` | Laufende Interview-Anfrage abbrechen | offen | control | Ergebnis | Umgebung als Argument, gegen das Fenster geprüft; Kern-Erweiterung `studio-assistants`. Kein Aufrufer in `src/` und `tests/` (Suche nach `interviews.cancel`, `cancel` in `stores/studio-assistants/interviews.ts`). Frage S1 |
| `ideation.proposals` | Modellvorschläge zu einer Idee erzeugen | offen | control | Ergebnis | Umgebung als Argument, gegen das Fenster geprüft; Kern-Erweiterung `studio-assistants`. Einwilligungsdialog in der Route (`model-proposals.ts`), dann ein Lauf zum Modell. Frage S6 |
| `ideation.start` | Ideen-Auftrag nach Einwilligung freigeben | offen | Besitzer | Ergebnis | Umgebung vom Fenster; Kern-Erweiterung `studio-assistants`. Dialog und Freigabe in einem: gibt eine Auftragskennung, 60 Sekunden gültig. Frage S6 |
| `ideation.generate` | Fassung der Idee vom Modell erzeugen und speichern | schreibend | control | Ergebnis | Umgebung vom Fenster; Kern-Erweiterung `studio-assistants`. Nur mit Auftrag aus `start`; schreibt `.minimap/studio/ideas/<id>/index.html`; Lauf zum Modell (A6) |
| `ideation.research` | Recherche-Erkenntnisse zur Idee vom Modell holen | schreibend | control | Ergebnis | Umgebung vom Fenster; Kern-Erweiterung `studio-assistants`. Nur mit Auftrag aus `start`; startet einen Lauf zum Modell, schreibt nichts |
| `ideation.cancel` | Ideen-Auftrag abbrechen | schreibend | control | Ergebnis | hängt am rufenden Fenster; Kern-Erweiterung `studio-assistants`. Die Aufträge hängen am Fenster (`WindowPart`); als Operation je Aufrufer |
| `ideation.history` | Fassungen der Ideen lesen | lesend | see | Ergebnis | Umgebung vom Fenster; Kern-Erweiterung `studio-assistants` |
| `personas.list` | Personas der Umgebung lesen | lesend | see | Ergebnis | Umgebung als Argument, gegen das Fenster geprüft; Kern-Erweiterung `studio-assistants` |
| `personas.local` | Lokalen Persona-Entwurf lesen, setzen oder löschen | schreibend | control (lesen: see) | Ergebnis | Umgebung als Argument, gegen das Fenster geprüft; Kern-Erweiterung `studio-assistants`. Multiplexer: ohne `draft` lesen, mit `draft` schreiben, `null` löschen; nach Aktion teilen. Der Entwurf liegt im Profil |
| `personas.evidence` | Belege je Fassung einer Persona lesen | lesend | see | Ergebnis | Umgebung als Argument, gegen das Fenster geprüft; Kern-Erweiterung `studio-assistants` |
| `personas.save` | Persona speichern oder freigeben | schreibend | control | Ergebnis | Umgebung als Argument, gegen das Fenster geprüft; Kern-Erweiterung `studio-assistants` |
| `researchPool.list` | Forschungsnotizen und Erkenntnisse lesen | lesend | see | Ergebnis | Umgebung als Argument, gegen das Fenster geprüft; Kern-Erweiterung `studio-assistants`. Daten liegen im Profil je Ordner |
| `researchPool.create` | Forschungsnotiz anlegen | schreibend | control | Ergebnis | Umgebung als Argument, gegen das Fenster geprüft; Kern-Erweiterung `studio-assistants` |
| `researchPool.insight` | Erkenntnis aus Notizen anlegen | schreibend | control | Ergebnis | Umgebung als Argument, gegen das Fenster geprüft; Kern-Erweiterung `studio-assistants` |
| `researchPool.link` | Notiz mit Persona verknüpfen oder lösen | schreibend | control | Ergebnis | Umgebung als Argument, gegen das Fenster geprüft; Kern-Erweiterung `studio-assistants` |
| `canvas.show` | Canvas-Datei in einem Feld zeigen und beobachten | navigate | view (Frage Q1) | Strom (`canvas.update`) | Nachricht; Umgebung vom Fenster; Kern-Erweiterung `canvas`. Die Route beobachtet nur die Datei für den Slot und meldet ihren Inhalt; das Zeigen selbst macht die Oberfläche. Anmerkung S7 |
| `canvas.save` | Canvas-Datei gegen gelesenen Stand schreiben | schreibend | control | Ergebnis | Umgebung vom Fenster; Kern-Erweiterung `canvas`. Wirft ohne Umgebung (`gone`); `create` legt eine gelöschte Datei wieder an |
| `canvas.watchFiles` | Dateiknoten der gezeigten Canvas beobachten | lesend | see | Strom (`canvas.files`) | Nachricht; Umgebung vom Fenster; Kern-Erweiterung `canvas`. Der Slot ist nur der Schlüssel des Abos; geht im Strom der Canvas auf |

## Nachtrag: Ausgang der offenen Zeilen

Stand: 24. Dezember 2026. Die Zeilen der Tabelle oben bleiben, wie sie erhoben wurden. Hier steht je offener Zeile, was nach den Entscheidungen des Plans gilt.

Lesart: „Ticket“ nennt das Bauticket. Bei „fensterprivat“ steht dort das Ticket, das die Kennung als fensterprivat nennt, sonst „–“. Die geschlossene Liste aller Einträge, die keine Operation sind, baut app-rahmen/132; dasselbe Ticket prüft, dass entfallene Einträge nicht mehr im Vertrag stehen.

| Eintrag | Frage | Ausgang | Entscheidung | Ticket |
| --- | --- | --- | --- | --- |
| `studio.rename` | S1 | Operation, schreibend mit `control`. Sie bleibt, obwohl die Oberfläche sie nicht anbietet. | E127 | design-studio/31 |
| `studioHandoffs.send` | S2 | geteilt. „Auftrag anlegen“: Operation, schreibend mit `control`; sie tippt nichts in ein Terminal. Zustellen: Operation, nur der Mensch, weil es in eine laufende Terminal-Session tippt. | E92, E127 | design-studio/31 (anlegen); design-studio/39 (zustellen) |
| `studioHandoffs.apply` | S2 | geteilt wie `studioHandoffs.send`. „Auftrag anlegen“: Operation, schreibend mit `control`. Zustellen: Operation, nur der Mensch. | E92, E127 | design-studio/31 (anlegen); design-studio/39 (zustellen) |
| `studioHandoffs.deliver` | S2 | Operation, nur der Mensch. Sie stellt einen zurückgehaltenen Auftrag in die laufende Terminal-Session zu. | E92, E127 | design-studio/39 |
| `studioCheck.approve` | S3 | Operation, nur der Mensch. Sie braucht ein Fenster und antwortet ohne Fenster mit `no-window`. | E127 | design-studio/39 |
| `studioCheck.revoke` | S3 | Operation, nur der Mensch. Sie braucht ein Fenster und antwortet ohne Fenster mit `no-window`. | E127 | design-studio/39 |
| `studioDesignSystems.show` | S4 | Operation, lesend ab `see`, als Strom. Das Nachziehen von `tokens.css` und den Token-Blöcken wandert in den Kern, damit Lesen nichts schreibt. | E175 | design-studio/40 |
| `studioDesignSystems.chooseFile` | S5 | fensterprivat (Dialog). Der Import aus einer gewählten Datei bleibt ein Ablauf am Fenster; die Operation aus `studioDesignSystems.import` nimmt nur die Quelle `project`. design-studio/34 baut diesen Import und nennt „die Dateiwahl“, nicht die Kennung. | E127 | – |
| `interviews.ask` | S6 | Operation, schreibend mit `control`. Sie zeigt keinen Dialog und antwortet ohne Einwilligung mit einem festen Grund. Die Einwilligung erteilt eine eigene Operation: Operation, nur der Mensch. | E123 | design-studio/37; die Einwilligung design-studio/36; die Bindung an das Fenster löst vorher design-studio/35 |
| `interviews.cancel` | S1 | entfällt. Den Abbruch eines Laufs trägt das Harness. | E127 | design-studio/37 |
| `ideation.proposals` | S6 | Operation, schreibend mit `control`. Sie zeigt keinen Dialog und antwortet ohne Einwilligung mit einem festen Grund. Die Einwilligung erteilt eine eigene Operation: Operation, nur der Mensch. | E123 | design-studio/37; die Einwilligung design-studio/36; die Bindung an das Fenster löst vorher design-studio/35 |
| `ideation.start` | S6 | entfällt. Das Fenster ruft stattdessen den Dialog, die Erteilung und danach den Lauf. | E123 | design-studio/36 |
