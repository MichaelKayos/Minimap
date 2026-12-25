# Einordnung des Fenstervertrags: Übrige: Sandbox und Systemmonitor

Stand: 24.12.2026, Zweig `feature/zielarchitektur-umbau-tickets`. Grundlage: Plan `.scratch/architecture/specs/zielarchitektur.md` (A2, A4, A11, A23, E86, E87, E88, „Zählung des Fenstervertrags je Bereich“). Die Tabelle ist aus dem geladenen Vertrag erzeugt (`src/shared/contract/index.ts`, 816 Einträge: 623 Anfragen, 72 Nachrichten, 121 Ereignisse); kein Eintrag dieses Bereichs fehlt oder steht doppelt.

## Vertragsdateien

`src/shared/contract/sandbox.ts` (Route `src/main/ipc/routes/sandbox.ts`, Kern unter `src/main/sandbox/`), `src/shared/contract/monitor.ts` (Kern-Erweiterung `system-monitor`, Route `src/main/ipc/routes/monitor.ts` über `src/main/ipc/plugins/system-monitor/index.ts`).

**Wie gelesen:** Verträge und Routen sind gelesen, dazu `src/main/sandbox/keep.ts` und `remove-open.ts`. Nur nach Vertrag und Kommentar eingeordnet: `sandbox.changes`, `work`, `orphans`, `foreignWriters`, `moving`.

## Zusammenfassung

Aufrufbare Einträge: **15** (14 Anfragen, 1 Nachricht); dazu 4 Ereignisse, die keine Zeile bekommen. Die Zahlen decken sich mit der Zählung des Plans.

| Einordnung | Einträge |
| --- | --- |
| lesend | 8 |
| teilen | 3 |
| fensterprivat | 2 |
| offen | 2 |
| **Summe** | **15** |

Die offenen Zeilen sind entschieden; den Ausgang je Zeile nennt der Nachtrag am Ende.

Lesarten: „Stufe“ nennt bei `nur Mensch` „Besitzer“ (das Tor nimmt den Aufruf nur vom Fenster an, gleich mit welcher Stufe, A23); bei `fensterprivat`, `Protokoll` und `entfällt` steht ein Strich, weil keine Operation entsteht. In der Bemerkung steht zuerst, woher die Umgebung kommt: „Umgebung vom Fenster“ (die Route nimmt sie vom rufenden Fenster, als Operation wird sie ein Argument), „Umgebung als Argument, gegen das Fenster geprüft“, „Umgebung als Argument, ein Fenster muss sie zeigen (`not-open`)“, „ohne Umgebung (Profil)“, „ohne Umgebung (Erweiterungs-Host)“, „hängt am rufenden Fenster“ (braucht `needsApp`) oder „Pfad als Argument“ (ein Ordner oder eine Sandbox, kein Fenster nötig). Die Marke `reads` des Vertrags heißt nicht „lesend“: Sie gilt auch für Einträge, die nur das Fenster bedienen.

## Offene Einträge mit Frage und Empfehlung

Offen sind 2 Einträge: `sandbox.remove`, `sandbox.stopMoving`.

- **U1 `sandbox.remove`, `sandbox.stopMoving` (und die Stufe von `create`, `createBeside`, `keepOrphan`): nur Besitzer oder `control`?** Eine Sandbox ist ein Ordner des Profils, nicht einer Umgebung: Anlegen, Löschen und Verschieben wirken auf das Profil und öffnen oder schließen Fenster. Die Regelliste nennt für „nur Mensch“ aber nur Einstellungen für das ganze Profil. Empfehlung: alle fünf nur für den Besitzer (A11: Wirkung auf das ganze Profil nur für `owner`; E87). Dass ein Agent sich selbst eine Sandbox anlegt, wäre eine eigene, spätere Entscheidung.

## Eingeordnet, aber zu bestätigen

Die Regeln entscheiden diese Fälle; die Einordnung dehnt sie aber oder hat eine Folge, die der Nutzer kennen sollte.

- `sandbox.createBeside` ist als „teilen“ geführt wie `create`, ergibt aber keine zweite Operation: Die Route ruft dieselbe Funktion mit `beside = true` (`src/main/ipc/routes/sandbox.ts`, Zeilen 45 und 46). Der Eintrag ist nicht tot (Aufrufer `src/renderer/src/composables/use-folder-actions.ts`) und bleibt dem Fenster.

## Anmerkungen

- `sandbox.create` teilt sich in „Sandbox anlegen“ (Operation, liefert den Pfad) und „im Fenster öffnen“ (fensterprivat). `sandbox.keepOrphan` teilt sich in den Ordnerdialog (fensterprivat) und „verwaiste Sandbox nach Ziel verschieben“ (Operation mit Ziel als Argument). Hier ist der Dialog keine Sicherheitsgrenze, nur die Wahl eines Ziels.
- `sandbox.remove` fragt die Fenster der Sandbox nach Ungespeichertem und kann `cancelled` antworten. Als Operation ohne Fenster entfällt die Rückfrage; der Grund bleibt im geschlossenen Satz.
- `monitor.show` ruft im Fenster `terminal.show` oder `shell.show` und ist fensterprivat wie `terminal.focusElsewhere` im Teil Terminal.
- Die Zählung des Plans führt hier 10 fachlich, 1 fensterprivat und 4 unklar. Nach dieser Einordnung: 8 lesend, 3 teilen, 2 fensterprivat, 2 offen.

## Vorschlag zur Teilung in Tickets

Je Gruppe höchstens etwa 15 Operationen. Offene Einträge stehen in keiner Gruppe; die Notiz nennt, wohin sie nach der Entscheidung gehören. Fensterprivate Einträge bleiben im Fenstervertrag und brauchen kein Ticket.

- **UE-1 Sandbox lesen** (lesend; 6 Einträge, 6 Operationen): `sandbox.changes`, `sandbox.work`, `sandbox.removing`, `sandbox.orphans`, `sandbox.foreignWriters`, `sandbox.moving`
- **UE-2 Sandbox ändern** (teilen; 3 Einträge, 2 Operationen): `sandbox.create`, `sandbox.createBeside`, `sandbox.keepOrphan`. Notiz: von `create` und `keepOrphan` nur der Teil ohne Fenster und Dialog, `createBeside` ist dieselbe Operation wie `create`; nach U1 dazu `sandbox.remove` und `sandbox.stopMoving` (dann 4)
- **UE-3 Systemmonitor** (lesend; 2 Einträge, 1 Operation): `monitor.watch`, `monitor.unwatch`. Notiz: `monitor.unwatch` ist das Ende des Stroms

## Tabelle

| Kennung | Zweck | Einordnung | Stufe | Antwortform | Bemerkung |
| --- | --- | --- | --- | --- | --- |
| `sandbox.create` | Sandbox anlegen und im Fenster öffnen | teilen | Besitzer (Frage U1) | Ergebnis | ohne Umgebung (Profil). Teile: Anlegen als Operation (liefert den Pfad) und Öffnen des Fensters (fensterprivat, wie `environments.open`). Frage U1 |
| `sandbox.createBeside` | Wie `create`, das fragende Fenster bleibt offen | teilen | Besitzer (Frage U1) | Ergebnis | ohne Umgebung (Profil). Teile wie `create`; der Operations-Teil ist dieselbe Operation (die Route ruft `create(sender, true)` statt `create(sender, false)`), es entsteht keine zweite. Der Eintrag hat einen Aufrufer (`use-folder-actions.ts`) und bleibt für das Fenster, wie `environments.openBeside`. Frage U1 |
| `sandbox.changes` | Änderungen einer Sandbox zählen (Commits, Dateien, Entwürfe) | lesend | see | Ergebnis | Pfad als Argument. Nur für bekannte Sandboxes; ein fremder Pfad startet kein Git |
| `sandbox.work` | Laufende Sessions und Terminals einer Sandbox zählen | lesend | see | Ergebnis | Pfad als Argument. Der Pfad gilt nur für die Sandbox des Fensters oder eine aus der Liste der Startseite |
| `sandbox.remove` | Sandbox löschen und ihre Fenster schließen | offen | Besitzer oder control | Ergebnis + Strom (`sandbox.removing-changed`) | Pfad als Argument. Fragt die Fenster der Sandbox nach Ungespeichertem (`cancelled`) und schließt sie. Frage U1 |
| `sandbox.removing` | Lesen, welche Sandboxes gerade gelöscht werden | lesend | see | Ergebnis + Strom (`sandbox.removing-changed`) | ohne Umgebung (Profil) |
| `sandbox.takeRefusal` | Grund eines gescheiterten Löschens einmal abholen | fensterprivat | – | – | Umgebung vom Fenster. Verbraucht Zustand: nur einmal, sonst `null`; ein Hinweis für das wieder geöffnete Fenster |
| `sandbox.orphans` | Verwaiste Sandboxes lesen | lesend | see | Ergebnis + Strom (`sandbox.orphans-changed`) | ohne Umgebung (Profil) |
| `sandbox.foreignWriters` | Verwaiste Sandboxes mit fremden Schreibern lesen | lesend | see | Ergebnis | ohne Umgebung (Profil) |
| `sandbox.keepOrphan` | Ort wählen und verwaiste Sandbox dorthin verschieben | teilen | Besitzer (Frage U1) | Ergebnis | Pfad als Argument. Teile: Ordnerdialog (fensterprivat) und Verschieben mit Ziel als Argument (Operation). Frage U1 |
| `sandbox.moving` | Lesen, welche Sandboxes vor dem Beenden umziehen | lesend | see | Ergebnis + Strom (`sandbox.moving-changed`) | ohne Umgebung (Profil) |
| `sandbox.stopMoving` | Umzug beim Beenden abbrechen | offen | Besitzer oder control | Ergebnis | ohne Umgebung (Profil). Teil des Ablaufs zum Beenden. Frage U1 |
| `monitor.watch` | Systemmonitor messen lassen und beobachten | lesend | see | Strom (`monitor.snapshot`) | ohne Umgebung (Profil); Kern-Erweiterung `system-monitor`. Antwort heute nur als Ereignis; gemessen wird nur, solange jemand beobachtet. Zeigt Prozesse und Terminals aller Fenster |
| `monitor.unwatch` | Messen für dieses Fenster beenden | lesend | – | – | hängt am rufenden Fenster; Kern-Erweiterung `system-monitor`. Nachricht. Keine eigene Operation: das Ende des Stroms |
| `monitor.show` | Fenster des Terminals nach vorn holen, Feld zeigen | fensterprivat; sein Handler ruft seit E231 die Operation `sessions.showTerminal` (nur der Mensch) | – | – | ohne Umgebung (Profil); Kern-Erweiterung `system-monitor`. Fokus; ruft im Fenster `terminal.show` oder `shell.show`. Gleich eingeordnet wie `terminal.focusElsewhere` im Teil Terminal (`b-terminal-shell.md`) |

## Nachtrag: Ausgang der offenen Zeilen

Stand: 24. Dezember 2026. Die Zeilen der Tabelle oben bleiben, wie sie erhoben wurden. Hier steht je offener Zeile, was nach den Entscheidungen des Plans gilt.

Lesart: „Ticket“ nennt das Bauticket.

| Eintrag | Frage | Ausgang | Entscheidung | Ticket |
| --- | --- | --- | --- | --- |
| `sandbox.remove` | U1 | Operation, nur der Mensch. Sagt ein Fenster der Sandbox Nein zum Schließen, antwortet sie mit `cancelled`, und nichts ist gelöscht. | E130 | systemmonitor/14 |
| `sandbox.stopMoving` | U1 | Operation, nur der Mensch. E130 nennt nur „Sandboxes anlegen und entfernen“; systemmonitor/14 leitet den Ausgang aus der Wirkung auf das ganze Profil ab (A11, E87). | E87, E130 | systemmonitor/14 |
