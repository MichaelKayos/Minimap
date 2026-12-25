# Einordnung des Fenstervertrags: Anbieter und Kosten (mit Konten und Ollama)

Stand: Worktree `feature-zielarchitektur-umbau-tickets`, Commit `eb2136528`. Plan: A2, A4, A11 (Wirkung auf das ganze Profil nur vom Besitzer), A23.

**Welche Verträge:** `providers`, `accounts`, `costs` und `ollama`.

**Abgleich mit der Zählung des Plans:** Der Plan nennt für „Anbieter und Kosten“ 18 Anfragen, 1 Nachricht und 1 Ereignis; das sind `providers`, `costs` und `ollama`. Die Konten (`accounts`: 8 Anfragen, 1 Nachricht, 1 Ereignis) zählt er bei den Sessions mit. Nach dem Auftrag stehen sie hier; darum sind es 26 Anfragen und 2 Nachrichten.

**Wie gelesen:** Jeder Vertragseintrag und jede Route (`routes/providers.ts`, `accounts.ts`, `costs.ts`, `ollama.ts`, `login-terminals.ts`, `cost-requests-parts.ts`), dazu `src/main/costs/cost-requests.ts` und `executable` in `src/main/providers/preferences.ts`. Nur nach Name, Schema und Route sind eingeordnet: `providers.quota`, `quotaIds`, `targets`, `offer`, `remember`, `accounts.check`, `accounts.loginOptions`, `costs.saveTeamSnapshot`.

## Zahlen

28 aufrufbare Einträge (26 Anfragen, 2 Nachrichten); dazu 2 Ereignisse, die hier nur als Antwortform vorkommen. Die Zahlen sind aus den Tabellenzeilen gerechnet; ein Skript hat die Kennungen und die Art gegen die Vertragsdateien geprüft.

| Einordnung | Einträge |
| --- | --- |
| `lesend` | 16 |
| `schreibend` | 4 |
| `nur Mensch` | 5 |
| `fensterprivat` | 2 |
| `teilen` | 1 |
| **Summe** | **28** |

Je Vertragsdatei:

- `providers` (`src/shared/contract/providers.ts`): 8 Einträge (6 lesend, 1 schreibend, 1 nur Mensch)
- `accounts` (`src/shared/contract/accounts.ts`): 9 Einträge (3 lesend, 4 nur Mensch, 2 fensterprivat)
- `costs` (`src/shared/contract/costs.ts`): 9 Einträge (5 lesend, 3 schreibend, 1 teilen)
- `ollama` (`src/shared/contract/ollama.ts`): 2 Einträge (2 lesend)

## Offene Einträge und Fragen

Kein Eintrag ist `offen`. Drei Fragen zu Einträgen, deren Einordnung steht:

- **P1 · Konten lesen (`accounts.list`, `accounts.loginOptions`, `accounts.check`):** Der Kopf des Vertrags sagt: „Nur ein Fenster ruft ihn, nie eine Erweiterung, die CLI oder ein Agent.“ A4 sagt: Die CLI kann, was die App kann. Dürfen andere Aufrufer die Konten lesen? **Empfehlung:** ja, ab `see`. Die Einträge tragen weder E-Mail noch Kontokennung, und `sessions.start` braucht die Wahl eines Kontos. Eintragen, Umbenennen, Entfernen, An- und Abmelden bleiben beim Menschen.
- **P2 · Schreiben mit Wirkung auf das Profil (`costs.setPrices`, `costs.renameMachine`):** Nach A11 nimmt das Tor sie nur vom Besitzer an, obwohl sie nichts erteilen. Wie steht das im Katalog? **Empfehlung:** Einordnung schreibend mit einem eigenen Merkmal für die Geltung (`app`), getrennt vom Merkmal „nur Mensch“ aus A23. Die CLI erreicht sie damit nicht; das ist die Ausnahme E87 von A4.
- **P3 · `costs.exportCsv` (Einordnung `teilen`):** Der Hauptprozess fragt nur nach dem Ort und schreibt; den CSV-Text baut die Oberfläche. Braucht die CLI einen Export? **Empfehlung:** Der Eintrag bleibt beim Fenster (Dialog). Für andere Gesichter genügt `costs.snapshot`. Eine lesende Operation, die CSV liefert, lohnt erst, wenn der Bau des Texts aus der Oberfläche nach `src/shared` zieht.

## Hinweise

- **H1 · Anmelden an zwei Stellen:** `accounts.login` (im Terminal, für Konten) und `native.signIn`, `cancelSignIn`, `signOut` (für Anbieter nativer Sessions, in `b-sessions.md`) tun fachlich dasselbe; `native.acceptLogin` übernimmt eine geänderte Anmeldung in eine Session. Alle fünf sind nur für den Menschen.
- **H2 · `providers.savePreferences` bündelt:** globale Vorgaben, Standardkonto global und je Ordner, den Anbieter des Ordners und die Richtlinie (`trusted`, erlaubte Instanzen, Arten und Modelle, `autonomous`, `handoffs`). Wegen Richtlinie, Standardkonto und der Auswahl der Konten je Projekt (`folderAccounts`) ist der ganze Eintrag nur für den Menschen. Ein Teilen (etwa der Anbieter des Ordners mit `control`) wäre möglich; ich empfehle es nicht, solange die Einstellungen nicht ohnehin in die Schicht aus A14 ziehen.
- **H3 · `ollama.prompt` prüft die Umgebung nicht:** Die Route gibt den Systemprompt jeder genannten Session zurück, auch einer aus einem anderen Ordner. Als Operation braucht sie die Prüfung des Ordners; fachlich gehört sie zu `sessions.read`.
- **H4 · Geheimnisse:** Keine Antwort dieses Bereichs trägt Schlüssel oder Tokens. Die Ausgabe des Terminals von `accounts.login` kann Anmeldedaten zeigen; sie läuft als Byte-Strom am Fenster und wird laut `src/main/terminal/CLAUDE.md` nirgends gesammelt.
- **H5 · Einträge, die nur als Bedingung eine Umgebung verlangen:** `providers.quotaIds`, `quota`, `executable` und `targets` antworten ohne Ordner leer, nutzen ihn aber nicht. Als Operation gelten sie für das Profil.

## Vorschlag für den Schnitt in Tickets

Je Gruppe höchstens 15 Einträge. `PL` sind lesende, `PS` schreibende Gruppen.

- **PL1 · Anbieter, Konten und Ollama lesen**, 11 Einträge: `providers.quotaIds`, `providers.quota`, `providers.preferences`, `providers.executable`, `providers.targets`, `providers.offer`, `accounts.list`, `accounts.check`, `accounts.loginOptions`, `ollama.status`, `ollama.prompt`
- **PL2 · Kosten lesen** (`watch`, `unwatch` und `snapshot` werden eine Operation mit Ergebnis und Strom), 5 Einträge: `costs.watch`, `costs.unwatch`, `costs.snapshot`, `costs.prices`, `costs.machineLabel`
- **PS1 · Anbieter und Kosten schreiben** (nach der Entscheidung zu P3 kommt der fachliche Teil von `costs.exportCsv` dazu), 4 Einträge: `providers.remember`, `costs.setPrices`, `costs.saveTeamSnapshot`, `costs.renameMachine`

Nicht in einer Gruppe: die 5 Einträge nur für den Menschen (`providers.savePreferences`, `accounts.add`, `accounts.rename`, `accounts.remove`, `accounts.login`), die 2 fensterprivaten (`accounts.closeLogin`, `accounts.chooseFolder`) und `costs.exportCsv`. Sie gehören in das Ticket für den Nutzer „Einordnung bestätigen“.

## Tabelle

Abkürzungen in der Tabelle:

- **Art:** A = Anfrage, N = Nachricht.
- **U:F:** Der Eintrag nimmt die Umgebung vom rufenden Fenster (`registry.environmentOf`). Als Operation braucht er sie als Argument oder aus der Bindung des Aufrufers. **U:–:** Er braucht keine Umgebung.
- **G:** ob die Antwort Geheimnisse tragen kann. `nein`; `Inhalt` (Text aus Transkript, Diff, Stand oder Ausgabe, der Eingefügtes enthalten kann, aber keine Schlüssel von Minimap); sonst ausgeschrieben.
- **Stufe `owner`:** nur das Fenster (A23). **`–`:** keine Operation.
- **Einordnung `teilen`:** Der Eintrag bündelt Teile verschiedener Einordnung; die Teile stehen in der Bemerkung.
- **Antwortform „Ergebnis (danach `…`)“:** Die Antwort kommt als Ergebnis; das genannte Ereignis ist nur das Signal an Beobachter, neu zu lesen. **„Strom (Ende von `…`)“:** Der Eintrag bestellt einen Strom ab.
- **Ticket:** die Gruppe aus dem Abschnitt „Vorschlag für den Schnitt in Tickets“.

### `providers` (8)

| Kennung | Art | Zweck | Einordnung | Stufe | Antwortform | Bemerkung | Ticket |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `providers.quotaIds` | A | Konten, für die es ein Kontingent gibt | `lesend` | see | Ergebnis | U:F (nur als Bedingung, die Liste gilt für das Profil) · G:nein | PL1 |
| `providers.quota` | A | Kontingent und Limits eines Kontos | `lesend` | see | Ergebnis | U:F (nur als Bedingung) · G:nein (Zahlen und Zeitfenster) | PL1 |
| `providers.preferences` | A | Vorgaben der Anbieter: Standard, Konten, Richtlinie des Ordners | `lesend` | see | Ergebnis | U:F · G:nein (Pfad des Programms, Kennungen der Konten) | PL1 |
| `providers.savePreferences` | A | Speichert Vorgaben, Standardkonto und Richtlinie des Ordners | `nur Mensch` | owner | Ergebnis | U:F · G:nein · Trägt die Richtlinie (`policy`: `trusted`, erlaubte Instanzen, Arten, Modelle, `autonomous`, `handoffs`), das Standardkonto global und je Ordner und die Konten, die im Projekt gelten (`folderAccounts`); dazu globale Vorgaben (Wirkung auf das Profil). Hinweis H2. | – |
| `providers.remember` | A | Merkt den zuletzt gewählten Anbieter des Ordners | `schreibend` | control | Ergebnis | U:F · G:nein | PS1 |
| `providers.executable` | A | Sucht das Programm des Anbieters (nur „prüfen“) | `lesend` | see | Ergebnis | U:F (nur als Bedingung) · G:nein (Pfad) · Der Vertrag markiert den Eintrag nicht mit `reads: true`; die einzige Aktion `test` ruft `program.locate()` und ändert nichts (`src/main/providers/preferences.ts`). | PL1 |
| `providers.targets` | A | Wählbare Anbieter und Arten | `lesend` | see | Ergebnis | U:F (nur als Bedingung) · G:nein | PL1 |
| `providers.offer` | A | Was ein Anbieter für einen Start anbietet | `lesend` | see | Ergebnis | U:F · G:nein · Geprüft gegen die Richtlinie des Ordners (`policy.offer`). | PL1 |

### `accounts` (9)

| Kennung | Art | Zweck | Einordnung | Stufe | Antwortform | Bemerkung | Ticket |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `accounts.list` | A | Alle eingetragenen Konten | `lesend` | see | Ergebnis | U:– (Profil) · G:nein (laut Vertrag weder E-Mail noch gehashte Kontokennung) · Frage P1. | PL1 |
| `accounts.add` | A | Trägt einen Ordner als Konto ein | `nur Mensch` | owner | Ergebnis (danach `accounts.changed`) | U:– (Profil) · G:nein · Konten; mit `create` legt Minimap den Ordner an. | – |
| `accounts.rename` | A | Benennt ein Konto um | `nur Mensch` | owner | Ergebnis (danach `accounts.changed`) | U:– (Profil) · G:nein · Konten; Wirkung auf das Profil. | – |
| `accounts.remove` | A | Trägt ein Konto aus Minimap aus | `nur Mensch` | owner | Ergebnis (danach `accounts.changed`) | U:– (Profil) · G:nein · Der Ordner bleibt. | – |
| `accounts.check` | A | Liest den Zustand eines oder aller Konten neu | `lesend` | see | Strom (`accounts.changed`) | U:– (Profil) · G:nein · Ohne Ergebnis; ruft die CLI des Kontos und meldet nur Änderungen. Der Vertrag markiert den Eintrag nicht mit `reads: true`. Frage P1. | PL1 |
| `accounts.loginOptions` | A | Welche Wege zum An- und Abmelden die CLI anbietet | `lesend` | see | Ergebnis | U:– (Profil) · G:nein · Liest `--help` der installierten CLI. Frage P1. | PL1 |
| `accounts.login` | A | Meldet ein Konto im Terminal des Fensters an oder ab | `nur Mensch` | owner | Ergebnis + Strom (`terminal.opened`, `terminal.data`, `terminal.exit`) | U:– (läuft im Temp-Ordner, nicht in der Umgebung) · G:nicht in der Antwort; die Ausgabe des Terminals kann Anmeldedaten zeigen · Braucht ein Fenster für das Terminal. | – |
| `accounts.closeLogin` | N | Fenster zeigt das Anmelde-Terminal nicht mehr | `fensterprivat` | – | – | Terminal der Fläche. | – |
| `accounts.chooseFolder` | A | Ordnerdialog des Systems für den Kontoordner | `fensterprivat` | – | Ergebnis | Dialog; liefert nur den gewählten Pfad zur Anzeige und liest oder schreibt nichts. | – |

### `costs` (9)

| Kennung | Art | Zweck | Einordnung | Stufe | Antwortform | Bemerkung | Ticket |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `costs.watch` | A | Meldet das Fenster für den Stand der Kosten an | `lesend` | see | Strom (`costs.changed`) | U:F · G:nein · Mit `costs.snapshot` zusammen eine Operation mit Ergebnis und Strom. | PL2 |
| `costs.unwatch` | N | Beendet die Anmeldung | `lesend` | see | Strom (Ende von `costs.changed`) | Kein eigener Katalogeintrag: Das Abbestellen gehört zur Operationsart Strom. | PL2 |
| `costs.snapshot` | A | Stand der Kosten für den Ordner | `lesend` | see | Ergebnis | U:F · G:nein (Titel von Sessions, Summen) | PL2 |
| `costs.exportCsv` | A | Fragt nach dem Ort und schreibt die CSV-Datei | `teilen` | je Teil | Ergebnis | U:– · G:nein · Speichern-Dialog des Systems und Schreiben. Den Text baut die Oberfläche und reicht ihn als `text` herein. Frage P3. | – |
| `costs.prices` | A | Eigene Preise und Stand der eingebauten Tabelle | `lesend` | see | Ergebnis | U:– (Profil) · G:nein | PL2 |
| `costs.setPrices` | A | Schreibt geänderte Preise je Modell | `schreibend` | control (Profil: nur owner, A11) | Ergebnis | U:– · G:nein · `prices.json` im Profil: Wirkung auf das ganze Profil. Frage P2. | PS1 |
| `costs.saveTeamSnapshot` | A | Schreibt die Summen dieses Rechners ins Projekt | `schreibend` | control | Ergebnis | U:F · G:nein · Schreibt `.minimap/usage/<Bezeichnung>.json`; laut Vertrag nur auf den Klick, nie im Hintergrund. | PS1 |
| `costs.machineLabel` | A | Bezeichnung dieses Rechners | `lesend` | see | Ergebnis | U:– (Profil) · G:nein | PL2 |
| `costs.renameMachine` | A | Ändert die Bezeichnung dieses Rechners | `schreibend` | control (Profil: nur owner, A11) | Ergebnis | U:– · G:nein · `machine-label.json` im Profil. Frage P2. | PS1 |

### `ollama` (2)

| Kennung | Art | Zweck | Einordnung | Stufe | Antwortform | Bemerkung | Ticket |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `ollama.status` | A | Zustand, Version und Modelle des lokalen Ollama | `lesend` | see | Ergebnis | U:– · G:nein | PL1 |
| `ollama.prompt` | A | Systemprompt des letzten Laufs einer Session | `lesend` | see | Ergebnis | U:– · G:Inhalt · Die Route prüft die Umgebung nicht (`probe.prompt(sessionId)`, `src/main/ipc/routes/ollama.ts`). Hinweis H3. | PL1 |
