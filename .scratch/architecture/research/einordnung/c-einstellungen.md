# Einordnung des Fenstervertrags: Einstellungen (mit Prompts und Einrichtung)

Stand: 24.12.2026, Zweig `feature/zielarchitektur-umbau-tickets`. Grundlage: Plan `.scratch/architecture/specs/zielarchitektur.md` (A2, A4, A11, A23, E86, E87, E88, „Zählung des Fenstervertrags je Bereich“). Die Tabelle ist aus dem geladenen Vertrag erzeugt (`src/shared/contract/index.ts`, 816 Einträge: 623 Anfragen, 72 Nachrichten, 121 Ereignisse); kein Eintrag dieses Bereichs fehlt oder steht doppelt.

## Vertragsdateien

`src/shared/contract/settings.ts`, `prompts.ts`, `setup.ts`, `cli-calls.ts`, `template-variables.ts`, `environment-file.ts`; Schlüssel und Merkmale der Einstellungen in `src/shared/settings.ts`. Routen unter `src/main/ipc/routes/` (`settings.ts`, `prompts.ts`, `setup.ts`, `cli-calls.ts`, `template-variables.ts`, `environment-file.ts`).

**Wie gelesen:** Verträge sind Eintrag für Eintrag gelesen, die Routen zu `setup`, `cliCalls` und `settings` ebenfalls. Nur nach Vertrag und Kommentar eingeordnet: `prompts.*`, `templateVariables.example`, `environmentFile.*`.

## Zusammenfassung

Aufrufbare Einträge: **21** (16 Anfragen, 5 Nachrichten); dazu 5 Ereignisse, die keine Zeile bekommen. Die Zahlen decken sich mit der Zählung des Plans.

| Einordnung | Einträge |
| --- | --- |
| lesend | 11 |
| schreibend | 2 |
| nur Mensch | 4 |
| fensterprivat | 2 |
| offen | 2 |
| **Summe** | **21** |

Die offenen Zeilen sind entschieden; den Ausgang je Zeile nennt der Nachtrag am Ende.

Lesarten: „Stufe“ nennt bei `nur Mensch` „Besitzer“ (das Tor nimmt den Aufruf nur vom Fenster an, gleich mit welcher Stufe, A23); bei `fensterprivat`, `Protokoll` und `entfällt` steht ein Strich, weil keine Operation entsteht. In der Bemerkung steht zuerst, woher die Umgebung kommt: „Umgebung vom Fenster“ (die Route nimmt sie vom rufenden Fenster, als Operation wird sie ein Argument), „Umgebung als Argument, gegen das Fenster geprüft“, „Umgebung als Argument, ein Fenster muss sie zeigen (`not-open`)“, „ohne Umgebung (Profil)“, „ohne Umgebung (Erweiterungs-Host)“, „hängt am rufenden Fenster“ (braucht `needsApp`) oder „Pfad als Argument“ (ein Ordner oder eine Sandbox, kein Fenster nötig). Die Marke `reads` des Vertrags heißt nicht „lesend“: Sie gilt auch für Einträge, die nur das Fenster bedienen.

## Offene Einträge mit Frage und Empfehlung

Offen sind 2 Einträge: `setup.run`, `cliCalls.program`.

- **N1 `setup.run`: schreibend mit `control` oder nur Mensch?** Die Einrichtung schreibt Projektdateien, darunter einen Skill unter `.claude/` und `.agents/` und einen Abschnitt in `AGENTS.md` oder `CLAUDE.md`. Das ist Konfiguration der Agenten-Werkzeuge (L8), kein MCP-Eintrag; die Regelliste nennt sie nicht. Empfehlung: nur Mensch, wie `mcpProject.apply` (nur auf Klick, ADR 0028); `setup.status` und `setup.plan` bleiben lesend.
- **N2 `cliCalls.program`: teilen?** Ein Eintrag mit den Aktionen `read`, `choose` (öffnet den Dateidialog) und `reset`. Der Dialog ist die Sicherheitsgrenze: Welches Programm Minimap startet, kommt nie als Pfad über den Vertrag. Empfehlung: nach Aktion teilen, aber den Dialog nicht vom Schreiben lösen: `read` lesend (`see`), `reset` nur Mensch, `choose` bleibt ein Ablauf nur am Fenster ohne Pfad als Argument.

## Eingeordnet, aber zu bestätigen

Die Regeln entscheiden diese Fälle; die Einordnung dehnt sie aber oder hat eine Folge, die der Nutzer kennen sollte.

- **N4** `settings.all` liefert heute jedem Fenster alle Werte, auch die mit dem Merkmal „trägt Rechte“ (`agentApiAccess`, `pluginSwitches`, `ollamaMcpServers` mit Umgebungsvariablen im Klartext). E88 regelt nur das Schreiben. Empfehlung: `settings.get` und `settings.list` geben anderen Aufrufern als dem Besitzer bei diesen Schlüsseln keinen Wert, mindestens nicht `ollamaMcpServers`.
- **N3** `prompts.setOverride`, `prompts.resetOverride`, `cliCalls.setOverride`, `cliCalls.resetOverride` sind als nur Mensch eingeordnet: Sie wirken auf das ganze Profil (A11, Zeile „mit Wirkung nur für `owner`“), und der Vertrag der Prompts verlangt es schon heute. Für `cliCalls` kommt dazu, dass Argumente, Umgebungsvariablen und der abgesicherte Modus bestimmen, was eine gestartete CLI darf. Beide sind keine `settings.*`-Operationen, sondern eigene Bestände.
- `settings.set` ist ein Eintrag für alle Schlüssel. Als Operation `settings.set` folgt die Einordnung dem Schlüssel: Geltung `folder` ohne Merkmal schreibend mit `control`; Geltung `app` nur Besitzer; mit Merkmal „trägt Rechte“ nur Mensch (`agentApiAccess`, `mcpEndpointAutoStart`, `mcpEndpointPort`, `mcpServerExtensions`, `mcpServerInbox`, `mcpServerMinimap`, `ollamaMcpServers`, `ollamaFolderMcpServers`, `pluginSwitches`, Entwicklungsmodus, Fernzugriff).

## Anmerkungen

- **Abbildung auf `settings.*`:** `settings.all` fällt auf `settings.list`, `settings.describe` und `settings.get`; `settings.set` auf `settings.set`; das Ereignis `settings.changed` auf `settings.watch`. Aus anderen Bereichen fallen dazu: `app.language` und `app.setLanguage` (Sprache), `agentAccess.preGrants` und `agentAccess.setPreGrant` (`agentApiAccess`), `extensionApi.settings` und `extensionApi.setSetting` (Einstellungen von Erweiterungen), die Schalter und der Port des MCP-Endpunkts.
- **Keine Einstellungen, obwohl heute in `settings` gespeichert:** `setupHintDismissed` und `setupOffered` (`setup.dismissHint`, `setup.markOffered`) und weitere Schlüssel mit Zustand der Oberfläche (`backlogCollapsed`, `sessionTreeCollapsed`, `closeHintShown`, `sidebarWidth` u. a.). Sie sind fensterprivat und sollten aus `settings.list` herausfallen.
- `prompts.*`, `cliCalls.*`, `environmentFile.*` und `setup.*` fallen auf keine der fünf Einstellungs-Operationen: eigene Bestände und Projektdateien mit eigenen Operationen.
- `environmentFile.unwatch` ist keine eigene Operation, sondern das Ende des Stroms von `environmentFile.watch`.

## Vorschlag zur Teilung in Tickets

Je Gruppe höchstens etwa 15 Operationen. Offene Einträge stehen in keiner Gruppe; die Notiz nennt, wohin sie nach der Entscheidung gehören. Fensterprivate Einträge bleiben im Fenstervertrag und brauchen kein Ticket.

- **EI-1 Einstellungs-Operationen `settings.list`, `describe`, `get`, `set`, `watch`** (lesend, schreibend, nur Mensch je Schlüssel; 2 Einträge, 5 Operationen): `settings.all`, `settings.set`. Notiz: zwei Einträge werden fünf Operationen; die Einträge anderer Bereiche (siehe Abbildung) hängen sich an
- **EI-2 Prompts und CLI-Aufrufe lesen** (lesend; 4 Einträge, 4 Operationen): `prompts.texts`, `cliCalls.preview`, `cliCalls.safeMode`, `templateVariables.example`. Notiz: nach N2 dazu der Lese-Teil von `cliCalls.program`
- **EI-3 Einrichtung und `ENVIRONMENT.md`** (lesend und schreibend; 7 Einträge, 6 Operationen): `setup.status`, `setup.plan`, `environmentFile.watch`, `environmentFile.unwatch`, `environmentFile.proposal`, `environmentFile.preview`, `environmentFile.save`. Notiz: nach N1 dazu `setup.run`
- **EI-4 Nur Mensch: Prompts und CLI-Aufrufe ändern** (nur Mensch; 4 Einträge, 4 Operationen): `prompts.setOverride`, `prompts.resetOverride`, `cliCalls.setOverride`, `cliCalls.resetOverride`. Notiz: nach N2 dazu `reset` aus `cliCalls.program`

## Tabelle

| Kennung | Zweck | Einordnung | Stufe | Antwortform | Bemerkung |
| --- | --- | --- | --- | --- | --- |
| `settings.all` | Alle Einstellungen mit Vorgaben lesen | lesend | see | Ergebnis | ohne Umgebung (Profil). Fällt auf `settings.list`, `settings.describe` und `settings.get`. Liefert auch Werte, die Rechte tragen, darunter `ollamaMcpServers` mit `env` im Klartext (siehe N4). Enthält heute auch Zustand der Oberfläche (`sidebarWidth` u. a.), der die Schicht verlässt |
| `settings.set` | Eine Einstellung setzen | schreibend | control (Geltung `folder`), Besitzer (Geltung `app`, trägt Rechte) | Ergebnis + Strom (`settings.changed`) | ohne Umgebung (Profil). Nachricht ohne Antwort; ein Schreibfehler wird heute nur protokolliert. Fällt auf `settings.set`, `settings.changed` auf `settings.watch`. Ein Eintrag für alle Schlüssel: Die Einordnung folgt dem Schlüssel |
| `prompts.texts` | Prompttexte mit Vorgabe und Zustand lesen | lesend | see | Ergebnis + Strom (`prompts.changed`) | ohne Umgebung (Profil). Kein `settings.*`: Prompts sind ein Bestand (Abschnitt „Einstellungen“ des Plans), also eine eigene Operation |
| `prompts.setOverride` | Prompttext je Sprache überschreiben | nur Mensch | Besitzer | Ergebnis | ohne Umgebung (Profil). Wirkt auf das ganze Profil (A11); der Vertrag sagt: Anweisungen an Agenten ändert nur ein Fenster. Kein `settings.set` |
| `prompts.resetOverride` | Überschreibung eines Prompttexts zurücksetzen | nur Mensch | Besitzer | Ergebnis | ohne Umgebung (Profil). Wie `setOverride` |
| `setup.status` | Einrichtungsstand des Ordners lesen | lesend | see | Ergebnis + Strom (`setup.status-changed`) | Umgebung vom Fenster. Mischt den Stand des Ordners (`configured`) mit Zustand der Oberfläche (`hintDismissed`, `offered` aus den Einstellungen); als Operation nur `configured`. Wirft ohne Umgebung (`gone`) |
| `setup.plan` | Zeigen, was die Einrichtung schreiben würde | lesend | see | Ergebnis | Umgebung vom Fenster. Die Vorschau zu `run` |
| `setup.run` | Ordner einrichten (Dateien, Skill, Abschnitt in Agentendatei) | offen | control oder Besitzer | Ergebnis | Umgebung vom Fenster. Schreibt auch unter `.claude/`, `.agents/` und einen Abschnitt in `AGENTS.md` oder `CLAUDE.md`, also in die Konfiguration der Agenten-Werkzeuge (L8). Frage N1 |
| `setup.dismissHint` | Hinweis „Projekt einrichten“ für den Ordner ausblenden | fensterprivat | – | – | Umgebung vom Fenster. Nachricht. Zustand der Oberfläche, heute in `settings.setupHintDismissed`; verlässt die Schicht der Einstellungen |
| `setup.markOffered` | Merken, dass der Dialog schon angeboten wurde | fensterprivat | – | – | Umgebung vom Fenster. Nachricht. Zustand der Oberfläche, heute in `settings.setupOffered` |
| `cliCalls.preview` | CLI-Aufruf eines Wegs mit Abweichungen zeigen | lesend | see | Ergebnis + Strom (`cli-calls.changed`) | Umgebung vom Fenster. Die Umgebung des Fensters füllt nur die Vorlagenvariablen; ohne sie Platzhalter. Die Abweichungen selbst liegen im Profil |
| `cliCalls.program` | Programm eines Anbieters lesen, wählen, zurücksetzen | offen | see (lesen), Besitzer (wählen, zurücksetzen) | Ergebnis | ohne Umgebung (Profil). Multiplexer `read`, `choose`, `reset`; `choose` öffnet den Dateidialog, der Pfad kommt nie über den Vertrag. Frage N2 |
| `cliCalls.safeMode` | Stand „abgesicherter Modus“ von Claude lesen | lesend | see | Ergebnis | ohne Umgebung (Profil) |
| `cliCalls.setOverride` | Teil eines CLI-Aufrufs oder abgesicherten Modus ändern | nur Mensch | Besitzer | Ergebnis | ohne Umgebung (Profil). Wirkt auf das ganze Profil (A11) und trägt Rechte: Argumente, Umgebungsvariablen und der abgesicherte Modus bestimmen, was eine gestartete CLI darf. Siehe N3 |
| `cliCalls.resetOverride` | Abweichung eines CLI-Aufrufs zurücksetzen | nur Mensch | Besitzer | Ergebnis | ohne Umgebung (Profil). Wie `setOverride`. Siehe N3 |
| `templateVariables.example` | Beispielwerte der Vorlagenvariablen lesen | lesend | see | Ergebnis | Umgebung vom Fenster. Wirft ohne Umgebung (`gone`) |
| `environmentFile.watch` | Stand von `ENVIRONMENT.md` beobachten | lesend | see | Strom (`environment-file.state`) | Umgebung vom Fenster. Nachricht; Antwort heute nur als Ereignis |
| `environmentFile.unwatch` | Beobachtung von `ENVIRONMENT.md` beenden | lesend | – | – | hängt am rufenden Fenster. Nachricht. Keine eigene Operation: das Ende des Stroms |
| `environmentFile.proposal` | Felder für eine neue `ENVIRONMENT.md` vorschlagen | lesend | see | Ergebnis | Umgebung vom Fenster |
| `environmentFile.preview` | Diff vor dem Schreiben von `ENVIRONMENT.md` zeigen | lesend | see | Ergebnis | Umgebung vom Fenster. Die Vorschau zu `save` |
| `environmentFile.save` | `ENVIRONMENT.md` gegen gelesenen Stand schreiben | schreibend | control | Ergebnis | Umgebung vom Fenster. Kein `settings.set`: eine Datei des Projekts mit eigenem Format (ADR 0038) |

## Nachtrag: Ausgang der offenen Zeilen

Stand: 24. Dezember 2026. Die Zeilen der Tabelle oben bleiben, wie sie erhoben wurden. Hier steht je offener Zeile, was nach den Entscheidungen des Plans gilt.

Lesart: „Ticket“ nennt das Bauticket.

| Eintrag | Frage | Ausgang | Entscheidung | Ticket |
| --- | --- | --- | --- | --- |
| `setup.run` | N1 | Operation, nur der Mensch. Sie schreibt genau, was `setup.plan` zeigt, und nur auf Klick im Fenster (ADR `0028`). | E130 | app-rahmen/130 |
| `cliCalls.program` | N2 | geteilt nach Aktion. `read`: Operation, lesend ab `see`. `reset`: Operation, nur der Mensch. `choose`: Operation, nur der Mensch; sie öffnet den Dateidialog im rufenden Fenster, nimmt keinen Pfad als Argument und antwortet ohne Fenster mit `no-window`. | E116, E130 | app-rahmen/128 (`read`); app-rahmen/130 (`reset`, `choose`) |
