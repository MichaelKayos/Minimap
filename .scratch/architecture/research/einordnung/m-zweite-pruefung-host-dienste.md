# Zweite Prüfung: Host-Dienste (Schritt 10)

Bericht der zweiten unabhängigen Prüfung des Entwurfs zu Schritt 10 ([Erhebung](e-host-dienste.md)), vom 25. Dezember 2026, unverändert abgelegt. Geprüft hat ein eigener, nur lesender Agent ohne den Verlauf des Entwurfs. Erste Prüfung: [Bericht](k-pruefung-host-dienste.md).

```
Empfehlung: nicht erfüllt — Auf dem Stand von Pull Request #351, auf dem Schritt 10 gebaut wird, hat die Liste 123 Einträge und drei davon kein Ziel, und für `context.call` ist am Tor aus #351 nicht festgelegt, was beim Weiterruf mit der Bindung des Tokens geschieht.
```

## Stand und Umfang der Prüfung

- Gelesen auf `986698263` (Arbeitsordner unverändert). Das Tor auf `origin/feature/ein-server-minimap` (`256db9c39`, 25.12.2026); #351 liegt weder in `main` noch in diesem Branch.
- Modus `loesung` nach `review-plan`, für die Rechte der Blick auf Sicherheit aus `review-quality-attributes` (Modus `plan`).
- Ganz gelesen:
  - Entwurf `e-host-dienste.md` (1004 Zeilen) und erster Bericht.
  - Im Plan: Anforderungen, „Ein Tor, ein Rechtemodell“, „Plugin-Modell“, „Reihenfolge“, die genannten Entscheidungszeilen, die 39 Zeilen des Schritts 10 in der Tickettabelle.
  - ADR `0021` mit Nachtrag.
  - Tickets erweiterungen/57, 58, 59, 63, 74, 76, 78, 81, 82, 85, 93; sessions/92, 93; always-on-agents/35; agenten-zugriff/43, 48, 54; design-studio/39; app-rahmen/140.
  - Auf dem Branch von #351: `gate.ts`, `caller.ts`, `token-hold.ts`, `contributed-operations.ts`, `core-operations.ts`.
- In Auszügen gelesen: erweiterungen/62, 66, 68, 84, 90, agenten-zugriff/47; auf #351 `define-operation.ts`, `plugins/define.ts`, `handlers.ts`.
- Mit Skript gezählt: die Zielspalte der elf Tabellen gegen `ALLOWED`, die Zeilen „Einträge, die dieses Ticket entfernt“ aller Tickets 57 bis 93, die Blocker jedes Tickets gegen die Tabelle im Plan.
- Abweichung von „nur lesen“: Für die erste Zählung habe ich eine Hilfsdatei `count-allowed.mjs` im Temp-Ordner des Nutzers angelegt (`$TEMP`, außerhalb des Repos) und nicht gelöscht. Danach liefen die Skripte ohne Datei.
- Der zweite Abgleich mit dem Advisor vor der Abgabe lief in einen Timeout; der Bericht ist ohne ihn abgeschlossen.

Qualitätsmerkmale (Modus `plan`):

| Merkmal | Urteil | Beleg |
| --- | --- | --- |
| Sicherheit | nicht erfüllt | N2, N5, N7 bis N10 |
| Zuverlässigkeit | nicht erfüllt | N4 (Neustart), N6 (Freigabe einer Belegung) |
| Datensicherheit | nicht erfüllt | N9 (Umzug in Schritt 7 gegen „kein Umzug“ in erweiterungen/68) |
| Leistung | nicht geprüft | Der Aufschlag verschachtelter Aufrufe am Tor (A26, 5 ms) ist nirgends gemessen |
| Bedienbarkeit | nicht erfüllt | N17 (Wörter der Vertrauensfrage) |
| Kompatibilität | trifft nicht zu | |
| Wartbarkeit | nicht geprüft | Regeltests und Probe „Entfernen“ sind als Kriterien da; offen ist N18 |

## Befunde der ersten Prüfung

| Befund | Behoben? | Beleg | Was fehlt |
| --- | --- | --- | --- |
| 1 (P0) Rechte auf Operationen | ja | E162, E183; Entwurf „Regel für das Manifest“; agenten-zugriff/48, Kriterien 2 und 6 | Wo `calls` geprüft wird und mit welchem Grund (N11) |
| 2 (P0) Tippen des Studios, Aufrufer | teils | E161, E194; Entwurf Abschnitt 10; sessions/93 | Der Weg für einen gespeicherten Aufrufer (N4); wer außer dem Fenster `owner` ist (N5). Die Zeile zu `opener` ist nach #351 überholt (N1) |
| 3 (P1) Dokumente, die der Kern mitliest | ja | E165; fünf Zeilen mit Ziel „Operation“; erweiterungen/81, Kriterien 3 bis 5; always-on-agents/35 | Dasselbe Muster bei Werten, die Rechte tragen (N9) |
| 4 (P1) `platform` von Git | ja | Entwurf Abschnitt 3 „`platform`“ (`ports.gitHost`); erweiterungen/66, Kriterium zu `gitHost` | – |
| 5 (P1) Anfragekontext | teils | `RequestContext` mit `caller`, `page`, `current()`, `call`; Tabelle der sieben Aufrufstellen (am Code bestätigt) | Die Passung auf das Tor (N2, N3) |
| 6 (P1) `Root` | ja | Entwurf „`files` und der Typ `Root`“: Felder, Lebensdauer, Neustart, keine vierte Wurzel (`turn-context.ts:38`, `follow.ts:46-50` bestätigt) | Wie die Sperre je Art von Wurzel gilt (N8) |
| 7 (P1) Breite für Nutzer-Plugins | teils | E163, E189; Tabelle „Zwei Breiten“; erweiterungen/74, Kriterium 2 | Die Breite gilt nur am Dienst, nicht für `calls` (N7) |
| 8 (P1) Vertrauensfrage je Herkunft | ja | E164; erweiterungen/74, Kriterium 7 | Schlüssel und Ablage des Vertrauens für Nutzerdaten (N17) |
| 9 (P1) Widerspruch im Plan | teils | Der Plan ist nachgezogen: L5, „Plugin-Modell“, Zeile zu ADR `0021`; der Nachtrag steht. Der Entwurf führt den Befund noch als „offen“ | Der Nachtrag widerspricht E163, E189, E191 (N12) |
| 10 (P1) API v1 im Dienstmodell | teils | Tabelle „Die API v1 im Dienstmodell“; E190 | Zwei Wege für `files` und `settings` (N7) |
| 11 (P1) Kennung je Eintrag | teils | Abschnitt 9; von 50 nachgeschlagenen Kennungen stehen 47 im genannten Ticket | Drei Einträge ohne Kennung, L9 ungeprüft (N14) |
| 12 (P1) Plan auf altem Stand, `guests`, `InteractionStore` | ja | Plan „Plugin-Modell“ neu; Signatur von `guests` im Entwurf; erweiterungen/68, Kriterium zu `interactionStore` | Der Entwurf nennt erweiterungen/90 für den Verbleib von `src/main/interaction-mcp`; dort steht nichts dazu |
| 13 (P1) erweiterungen/38 | ja | E166; erweiterungen/59 hängt nicht mehr an 38; erweiterungen/86 nennt die Tabelle der Behälter | – |
| 14 (P1) Ticket-Dateien | ja | 62 bis 93 liegen vor, Format stimmt; jeder der 122 Einträge fällt in genau einem Ticket (115 in 57 bis 85, 7 in 93); Blocker in Ticket und Plan gleich | Zählung gilt für 122, nicht für den Stand nach #351 (N1) |
| 15 (P2) eigene Ports | ja | Entwurf „Eigene Ports“; erweiterungen/57, Kriterium 3; erweiterungen/93, Kriterium 2 | – |
| 16 (P2) Meldeweg `trust-exemption` | ja | E193; erweiterungen/82, Kriterium 2 | Zustand „Erweiterung aus, Ordner gesetzt“ (N10) |
| 17 (P2) Entwicklungsmodus trägt Rechte | ja | E165, E193; app-rahmen/140 (Umzug, strengster Wert) | Derselbe Fehler bei Inbox und Interaktionen (N9) |
| 18 (P2) Wörter der Vertrauensfrage | nein | Nur ein Kriterium in erweiterungen/74 | Entwurf der Wörter (N17) |
| 19 (P2) `worktreeHolds` | ja | erweiterungen/58, Kriterium 2 | – |
| 20 (P2) E139 gegen E147 | ja | Entwurf Abschnitt 4; erweiterungen/86 „Wartet auf: Pull Request #357, Ticket 13“ | – |
| 21 (P2) Probe vor dem Bau | nein | erweiterungen/57 bleibt der Pilot | Der Pilot deckt die strittigen Teile nicht (N13) |

## Neue Befunde

| # | Stufe | Stelle | Befund | Folge | Klärt sich durch |
| --- | --- | --- | --- | --- | --- |
| N1 | P0 | Entwurf „Zahlen je Ziel“ (122); `tests/lint/core-glieder-erlaubt.ts` auf `origin/feature/ein-server-minimap`; E109 („Der Lauf startet erst, wenn PR #351 in `main` gemergt ist“) | Auf dem Stand von #351 hat die Liste 123 Einträge. Neu und ohne Ziel sind `inbox.sessionServerFiles`, `interactions.agentRuns` und `interactions.sessionServerFiles`; keiner der drei Namen steht im Plan, im Entwurf oder in einem Ticket. `interactions.opener` und `interactions.worktrees` gibt es dort nicht mehr. `InteractionPorts` hat dort sieben Glieder statt neun. `src/main/interaction-mcp/launch.ts` und `session-tool.ts` (Belege in Abschnitt 10 und erweiterungen/85) gibt es dort nicht; `placesOf` liegt im Kern (`src/main/agent-api/environment-of.ts`). Dazu kommt `operationsOn(core, …)` in `interactions/index.ts:300` als weiterer Zugriff auf `core`. Der Entwurf hat #351 nur am Tor abgeglichen. | Drei Einträge bleiben nach allen Tickets stehen; A10 lässt das nur mit einer Entscheidung des Nutzers zu. erweiterungen/58, 63, 72, 84 und 85 zählen falsch („10 von 122“, „neun Ports“, „3 Einträge“), und erweiterungen/85, Kriterium 4, baut für einen Eintrag, den es nicht mehr gibt. | Die Tabelle gegen die Liste von #351 neu zählen, die drei Einträge einordnen, Abschnitt 10 („`opener`“) und die fünf Tickets berichtigen. |
| N2 | P0 | Entwurf Abschnitt 3: „ist offen, ob das Tor diese Bindung beim Weiterruf erneut prüft oder nur beim ersten Aufruf; das klärt die zweite Prüfung“; `gate.ts:69-74,142-154,253-262`; `token-hold.ts:11-12` | Am Code steht fest: Der Handler bekommt `{ caller, input, signal }`. Den Halt des Tokens entfernt `admitted` vorher (`{ hold, ...caller }`), und der Ordner des Aufrufs steht nur am `GateCall`, nicht an der Anfrage. Ein Weiterruf mit dem Aufrufer der Anfrage kann die Bindung also nicht erneut prüfen. `open()` lässt dabei eine Operation mit `callers: 'own-runs'` zu, sobald `caller.run` gesetzt ist. Der Entwurf legt nicht fest, ob das gewollt ist, wo der Weiterruf ins Tor einsteigt und was der äußere Handler antwortet, wenn der innere Aufruf abgewiesen wird. Eine Entscheidung treffe ich nicht. | Ein Token mit Lauf erreicht über den Handler einer Kern-Erweiterung Operationen, die es direkt nur aus seinem Arbeitsordner erreicht, oder zwei Tickets bauen zwei Regeln. Betroffen sind alle 48 Einträge mit Ziel „Operation“. | Regel im Plan: einmal am Eingang oder bei jedem Weiterruf; was mit `own-runs` gilt. Danach Kriterium in agenten-zugriff/48. |
| N3 | P1 | Entwurf: „`owner`, `plugin` und ein Aufrufer ohne Umgebung … kommen erst mit agenten-zugriff/48 und dem Auflöser aus agenten-zugriff/54“; `caller.ts:45-47`; `gate.ts:100-103,162-163` | `Caller.environment` ist Pflicht, und das Tor wählt den Handler danach. Kein Kriterium in agenten-zugriff/43, 47, 48 oder 54 nennt einen Aufrufer ohne Umgebung. 54 löst nur `owner`, `external` und `minimap-agent` auf, nicht `plugin`. 48 gibt `plugin` „die Umgebung, in der sie eingeschaltet ist“; eine Kern-Erweiterung läuft aber einmal für die App. Belegter Fall: Die Route `chooseFolder` der Erweiterungs-Entwicklung antwortet auch einem Fenster ohne Ordner (`routes.ts:23`, `here`). | `environment: null` im `RequestContext` hat kein Gegenstück am Tor; Arbeit ohne Aufrufer kann nicht rufen oder ruft mit einer geratenen Umgebung. | Festlegen, welche Umgebung ein Takt trägt und wie das Tor einen Aufrufer ohne Umgebung behandelt; Kriterien in 48 und 54. |
| N4 | P1 | Entwurf Abschnitt 10 (`queuedBy?: { kind; id }`, „Baut: design-studio/39 (das Feld und die Regel)“); agenten-zugriff/43, Kriterium 1; agenten-zugriff/48, Kriterium 5; sessions/93, Kriterium 4; design-studio/39 | Für den Aufruf mit einem gespeicherten Aufrufer gibt es keine Schnittstelle: `context.call` hängt an einer Anfrage, Arbeit ohne Anfrage ruft als `plugin`. 43 verlangt, dass nur der IPC-Weg eines Fensters `owner` erzeugt; 48 und sessions/93 verlangen, dass ein Takt nach einem Neustart als `owner` angenommen wird. design-studio/39 (Schritt 9, `ready-for-agent`) kennt das Feld nicht und behält `terminals.beginPrompt`. `{ kind, id }` trägt weder Stufe noch Umgebung (E161 nennt beide), und `owner` hat keine Kennung. | Der Takt des Studios kann nach dem Umbau nicht tippen, oder jede Kern-Erweiterung bekommt einen Weg, als `owner` zu rufen. | Schnittstelle im Entwurf (wer stellt den gespeicherten Aufrufer aus und prüft ihn), Ausnahme in 43 benennen, Feld in design-studio/39. |
| N5 | P1 | sessions/93, Kriterium 2: „nur von `owner` und einem Gerät mit `control`“; E194; A23; erweiterungen/78, Kriterium 2; agenten-zugriff/43, Kriterium 3 | Drei Lesarten: A23 und erweiterungen/78 nehmen „nur der Mensch“ als nur `owner`; sessions/93 lässt ein Gerät zu, mit einer Stufe `control`, die es für Geräte seit E148 und E168 nicht mehr gibt; E194 schweigt zum Gerät. Dazu zählt nach E86 und 43 der Fenster-Teil einer vertrauten Nutzer-Erweiterung als `owner` und erreicht damit `sessions.typePrompt`. ADR `0021` nennt „kein Schreiben in Session-Terminals“ als Gurt; der Nachtrag sagt dazu nichts. | Die erste Operation des Katalogs, die in ein Terminal tippt, ist für Erweiterungen offen, ohne dass es entschieden wurde. | Entscheidung des Nutzers (Fragen 2 und 3 unten), dann ein Wortlaut in E194, sessions/93 und im Nachtrag. |
| N6 | P1 | sessions/92, Kriterium 1; erweiterungen/76, Kriterium 2; `git-writer.ts:60-84` | `claimWriter` nimmt heute einen Rückruf (`confirmGitWrite`), der den Nutzer fragt und mit „Fortfahren“ die Belegung trotz laufender Sessions erteilt, und gibt eine Belegung mit `dispose` und `checkWriters` zurück. Beides geht nicht durch ein Tor mit Ein- und Ausgabeschema. sessions/92 kennt keine Freigabe außer „endet mit dem Bereich des Aufrufers“; der Bereich eines Fensters endet erst mit dem Fenster. 76 verlangt bei einer schreibenden Session einen geschlossenen Grund und zugleich „Verhalten im Fenster unverändert“. Dasselbe gilt für `sessions.lease` (heute `withBackgroundLease`). | Die Arbeitskopie bleibt bis zum Schließen des Fensters belegt, oder der Weg „trotzdem fortfahren“ fällt still weg. | Ablauf im Entwurf: Grund mit den Haltern, Bestätigung, zweiter Aufruf, eigene Freigabe oder Strom. |
| N7 | P1 | Entwurf: „`calls` nennt Operationen des Katalogs über die Tabelle hinaus“; Tabelle „Die API v1 im Dienstmodell“ („Host-Dienst `files` …; im Katalog die Operationen des Bereichs Dateien“); erweiterungen/62, Kriterium 3; erweiterungen/74, Kriterium 2; dateien/94 | E163 hält Bytes, Anlegen und Löschen vom Nutzer-Plugin fern, E191 sperrt Pfade „am Dienst `files`“. Über `calls` nennt ein Nutzer-Plugin aber `explorer.delete` oder `preview.save` (dateien/94); dort steht keine Sperre, und 62 hält die Gurte nur in der Fassade der API v1. Zugleich bauen 62 und 74 dieselben vier Methoden auf zwei Wegen (Operation als `plugin`, Dienst `files`); für `settings` gilt dasselbe. | Breite und Sperre gelten nur für den, der den Dienst nimmt. Wo die Sperre sitzt, ist nicht eindeutig. | Je Methode ein Weg; Entscheidung, ob Breite und Sperre auch für Operationen aus `calls` gelten (Frage 4). |
| N8 | P1 | E191; erweiterungen/57, Kriterium 4, und 74, Kriterium 4 („`blockedWrite`“); `guards.ts:52-58`; `src/main/ipc/routes/extension-api.ts:66,93` | `blockedWrite` prüft die Ordner nur an den Gliedern vor dem letzten (`parts.slice(0, -1)`). `remove(root, '.claude', { recursive: true })` und `makeFolder(root, '.claude')` sind damit nicht gesperrt, ebenso das Löschen eines Elternordners. Die Prüfung am aufgelösten Ziel eines Links (`blockedTarget`) liegt in der Route, nicht in `guards.ts`. Offen ist auch, gegen welche Wurzel der Eintrag bei `worktree` und `chosen` zählt (bei einer gewählten Datei ist er leer). Heute fällt das nicht auf, weil die API v1 nur `update` kennt. | „Auch für Anlegen und Löschen“ (E163) hält für die gesperrten Ordner selbst nicht. | Die Sperre für die neuen Methoden beschreiben: Ordner selbst, rekursives Löschen, Links, je Art von Wurzel; Tests dazu in 57 und 74. |
| N9 | P1 | Entwurf Abschnitt 1: `inboxProfile` „alle 18 Methoden (`access`, `role`, …)“ und `interactionProfile` „`settings`“ mit Ziel `profile`; erweiterungen/68, Kriterium 3 („Die Dateien bleiben, wo sie liegen … kein Umzug“); app-rahmen/140; E88 | app-rahmen/140 (Schritt 7, vor Schritt 10) macht `inbox-roles-<id>.json`, `trust` aus `inbox-access-<id>.json` und `interaction-settings.json` zu Definitionen, die Rechte tragen, und zieht sie in die Ablage der Schicht. Der Entwurf legt dieselben Werte hinter den Dienst `profile`, wo die Erweiterung frei schreibt. Das ist Befund 17, behoben nur für `extensionProfile`. | Eine Erweiterung, auch ihr Takt als `plugin`, schreibt Werte, die nur der Besitzer schreiben darf, oder 68 findet die Dateien nicht mehr. | Die drei Werte aus dem Ziel `profile` nehmen und über `settings.*` führen; 68 berichtigen. |
| N10 | P1 | E193; erweiterungen/82, Kriterium 2 („setzt sie über `settings.set` mit dem Aufrufer `owner`“); `extension-development/development.ts:15`; `routes.ts:24-29`; E128 | Heute kommt der Entwicklungsordner nur aus dem Ordnerdialog; die Route nimmt keinen Pfad, und `choose` prüft vorher die `extension.json`. Als Einstellung nimmt `settings.set` einen freien Pfad von jedem `owner`, also nach E86 auch vom Fenster-Teil einer vertrauten Erweiterung. Offen ist auch, ob die Ausnahme gilt, wenn die Erweiterung `extension-development` aus ist; heute bietet dann niemand die Fähigkeit an. | Eine vertraute Erweiterung kann jeden Ordner von der Vertrauensfrage ausnehmen, samt `calls` und `services` (E164). | Festlegen, ob nur der Handler der Wahl den Wert setzt, und den Zustand „Erweiterung aus“. |
| N11 | P1 | erweiterungen/57, Kriterium 2 (`caller`, `environment`, `page`, `scope`, `current()`); agenten-zugriff/48; Tabelle im Plan | `call` steht im `RequestContext` des Entwurfs, aber in keinem Kriterium. 48 baut „den Weg ans Tor“ ohne den Kontext, 57 den Kontext ohne `call`. erweiterungen/58 und 76 bis 85 hängen nicht an 57. Mit welchem Grund ein Aufruf außerhalb von `calls` abgewiesen wird, steht nirgends; `AGENT_API_REASONS` kennt keinen. | Wer 58 baut, hat keine benannte Schnittstelle; „wird abgewiesen“ ist nicht prüfbar. | Ein Ticket nennt `context.call` mit Signatur und Grund; Blocker berichtigen. |
| N12 | P1 | ADR `0021`, Nachtrag: „`windows` (lesend) und die Dialoge des Systems gibt es für Kern und Nutzer“; „Sperre für `.claude/`, `CLAUDE.md` und `.mcp.json`“ | Plan („Nur für den Kern: … `system` … und `windows`“) und erweiterungen/74, Kriterium 3 (ein Manifest mit `windows` oder `system` lädt nicht) sagen das Gegenteil. Die Sperre hat nach E191 sieben Namen. E189, E190, E193 und E194 fehlen im Nachtrag. | Der ADR, der als Quelle von A10 gilt, beschreibt eine andere API als Plan und Tickets. | Nachtrag an E163, E189 bis E194 angleichen. |
| N13 | P1 | Entwurf, Befund 21: „Ob das als Probe reicht, entscheidet die zweite Prüfung“; erweiterungen/57 | `canvas` nennt keine `calls`, arbeitet nicht ohne Aufrufer und nutzt nur die Wurzel der Umgebung. Der Pilot prüft damit weder `context.call` noch `plugin` noch `worktree` und `chosen`. Er hängt selbst an agenten-zugriff/48 und 54 und kann nicht früh laufen. | Die Lücken aus N2 bis N4 und N6 zeigen sich erst in den Tickets danach. | Entscheidung, ob eine zweite Probe mit einem Aufruf durchs Tor und einem Takt vor den übrigen Tickets läuft (Frage 9). |
| N14 | P1 | Entwurf Abschnitt 9: „agent-harness/14 nennt noch keine Kennung“; „Läufe mit einem Turn“; „Start eines Turns über den Harness“; „nicht, dass die Antwort der Operation jedes Feld trägt“ | Drei Einträge (`git.claudeCalls`, `studio-assistants.assistants`, `inbox.agentProvider`) haben keine Kennung. Die Felder aus L9 sind nicht gegen die Operationen geprüft. erweiterungen/77, 79 und 80 dürfen eine Operation, die nicht in Abschnitt 9 steht, nicht anlegen. | Die drei Tickets bleiben an einer Frage stehen. | Kennungen aus agent-harness/13 und 14 nachtragen, L9 je Feld prüfen. |
| N15 | P2 | Entwurf: „Stand: 24. Dezember“, „offene Frage 1“ bis „4“, „bis auf Frage 6“; erweiterungen/74 („Offen sind die Fragen 1 bis 3“), 78, 82, sessions/93; erweiterungen/62 („werden Host-Dienste (57)“) | Die Fragen sind mit E189 bis E194 entschieden, Text und Tickets nennen sie offen. 62 nennt 57 statt 75 und `publish` als Dienst (E190). 74 lädt „bis zur Antwort auf Frage 1“ keinen Dienstnamen. | Ein Agent hält Entschiedenes für offen und wartet. | Texte nachziehen. |
| N16 | P2 | Entwurf: „36 landen in geteilten Diensten: … `system` 5, `windows` 5“ | `system` und `windows` sind nach Entwurf und Plan nur für den Kern. Geteilt sind 26 Einträge, nur für den Kern 18. | Die Zusammenfassung widerspricht dem Abschnitt darunter. | Zahlen berichtigen. |
| N17 | P2 | Entwurf: „je Operation die Beschriftung aus dem Katalog der Operationen“; `define-operation.ts` auf #351 | Eine Operation hat dort nur eine englische `description` für das Modell, kein Wort in zwei Sprachen. Nicht entworfen ist auch, woran das Vertrauen für eine Erweiterung aus den Nutzerdaten hängt (heute je Ordner und Hash) und was ohne Fenster gilt. | Die Vertrauensfrage ist die einzige Prüfung von `calls` und zeigt Kennungen. | Entwurf der Wörter und des Schlüssels vor erweiterungen/74. |
| N18 | P2 | Entwurf: `call<O extends OperationId>`; erweiterungen/84, Kriterien 2 und 6 | Inbox und Interaktionen rufen einander. Nicht gesagt ist, wie ein getypter Aufruf übersetzt, wenn die Probe „Entfernen“ die andere Erweiterung samt ihrer Operationen löscht. Das Skript der Probe habe ich nicht gelesen. | Die Probe scheitert für eine der beiden, oder beide hängen über `uses` aneinander. | Ein Satz im Entwurf und ein Test in 84. |
| N19 | P2 | Entwurf Abschnitt 9: `extensionDevelopment.*`, `studio.reportResult`, `studio.sessionOf`; `plugins/define.ts` auf #351 (`PluginOperation`: `` `${Id}.${string}` ``); E192 | Eine Operation, die eine Kern-Erweiterung beiträgt, muss dort mit ihrer Kennung beginnen (`extension-development.`, `design-studio.`). Für Operationen nach E192 (Handler im Kern, etwa `pullRequests.*`) fehlt der Zustand „Erweiterung aus“: Der Kern antwortet nie `extension-off`. | Die Kennungen des Entwurfs übersetzen nicht; abgeschaltet bleibt Fachliches erreichbar. | Kennungen angleichen, den Zustand benennen. |
| N20 | P2 | Tickets 57 bis 93, Zeilen „Prüfung:“ (etwa „`npm run probe:remove -- <id>`“); `docs/agents/issue-tracker.md:120` („Never include a command“) | Die Prüfzeilen nennen Befehle. | Formatabweichung in fast jedem Ticket. | Entscheidung, ob die Regel oder die Tickets gelten. |
| N21 | P2 | `gate.ts:206,213` (`access.check` legt bei fehlender Stufe eine Anfrage an) | Ein verschachtelter Aufruf im Namen eines Agenten kann eine Anfrage an den Nutzer für eine Operation anlegen, die der Agent nicht genannt hat. Der Entwurf sagt dazu nichts. | Unerwartete Rückfragen im Fenster. | Regel zusammen mit N2. |

## Stichprobe am Code

| Aussage des Entwurfs | Fundstelle | stimmt / stimmt nicht |
| --- | --- | --- |
| 122 Einträge in 11 Erweiterungen; 57, 48, 7, 7, 1, 2; Tabelle je Erweiterung; 66 Glieder | Skript über die elf Tabellen und `ALLOWED` | stimmt, auf diesem Branch |
| Aufteilung der 57: 13 ohne Dienst, 8 und 36 | Skript über „Wohin genau“ | Zahlen stimmen; das Wort „geteilt“ für `system` und `windows` stimmt nicht (N16) |
| `current` nach dem Lesen der Züge | `harness-details/index.ts:44` | stimmt |
| `current`, `environmentPages()`, `gitTerminal()`, `gitSupport.check` | `git/routes/git-actions.ts:135,69,75,106` | stimmt |
| `pages()`, `gitSupport.onChange` | `git/routes/git-bar-routes.ts:21-22` | stimmt |
| Toter Rückfall mit `sessions`, `terminals`, `stop` | `git/routes/git.ts:80-92`; `git/index.ts:112` reicht `holds` immer | stimmt |
| `showWorktreeFile`, `discardIncomplete`, `prepareWorktree` | `git/routes/git.ts:149-156,160,167-178` | stimmt |
| `claimWriter`, `current`, `dialog.message(page, …)` | `git/routes/git-writer.ts:55-70` | stimmt; Rückruf und Belegung fehlen im Entwurf (N6) |
| `environmentOf(owner)`; `pageShown`, `environmentOf(page)` je Takt | `system-monitor/measure.ts:27`; `monitor.ts:98-102` | stimmt |
| `exemptionChanged()`, `refresh()` | `extension-development/index.ts:102-103` | stimmt |
| `terminalForInput`, `isChanging`, `beginPrompt`, `endPrompt`; `send` und `apply` als einzige Aufrufer von `queue.send` | `design-studio/studio-handoffs.ts:116-119,150-158` | stimmt |
| Tippen mit `terminal.write(prompt)` und `'\r'` | `src/main/studio/handoff-queue.ts:175,178` | stimmt |
| `HandoffRecord` ohne Feld für den Aufrufer | `src/shared/studio/handoff.ts:45` | stimmt |
| `folderAt(cwd)` in `knownWorktree` mit vier Prüfungen | `inbox/autopilot.ts:70-76` | stimmt |
| Vorlagen über `localTemplates` mit dem ganzen Nutzerdatenordner; `workflow.templates` im Vertrag | `inbox/turn-context.ts:38`; `workflow/follow.ts:46-50`; `shared/contract/workflow.ts:504` | stimmt |
| `withBackgroundLease`, `isAttached`, `stopSession` mit `closeTerminal` | `inbox/parts.ts:93,174`; `inbox/take-over.ts:22-30` | stimmt |
| `placesOf` mit `opener.recentEnvironments()`; `environmentOfRun` | `interactions/parts.ts:121-127,224` | stimmt hier; auf #351 stimmt nicht (N1) |
| Neun Ports in `InteractionPorts` | `interactions/parts.ts:70` ff. | stimmt hier; auf #351 sieben |
| Breite der Sperre: `BLOCKED_FOLDERS`, `BLOCKED_FILES`, `CORE_FOLDERS`; `expect-required` | `src/shared/extension-api/guards.ts:26-35,70-73` | stimmt; der Ordner selbst ist nicht gesperrt (N8) |
| Keine Kern-Erweiterung schreibt auf einen gesperrten Pfad | eigene Suche, erweitert um `.claude-plugin`, `extension-settings`, `extensions` | stimmt, mit derselben Grenze (Pfade zur Laufzeit) |
| Felder des Manifests | `src/shared/extension-api/manifest.ts:145-213` | stimmt |
| Vertrauensfrage nur für `place: 'folder'`; Entwicklungsordner ausgenommen | `user-extensions.ts:185,189-191` | stimmt |
| Eigene Schlüssel; `mcpServerInbox` gehört dem Kern | `shared/plugins/harness-details/index.ts:11-12`; `shared/plugins/interactions/index.ts:40-41`; `shared/settings.ts:307` | stimmt |
| `readTextAt`, `folderAt` am Port | `ports/environment-files.ts:394,396` | stimmt |
| Import aus `workflows`; `PortsOf` | `ipc/plugins/define.ts:19,153-159` | stimmt |
| Die Regel zählt `ports.<name>` als Glied | `tests/lint/core-glieder.test.ts:44-48,90-93` | stimmt |
| `worktreeHolds` einmal; Bündel `assistants`; `createInterceptors` | `ipc/routes/all.ts` | stimmt in der Sache; Zeilen heute 117, 133-138, 147 statt 115, 131-137, 145 |
| Ausnahme `plugin-host` mit `workflows` | `.fallowrc.main.jsonc` | Inhalt stimmt; Zeile 340, nicht 328 |
| `askAutopilotQuestion` im Behälter; Beitrag der Inbox | `contributions.ts:64,173-178`; `inbox/index.ts:270-278` | stimmt |
| Der Kern liest `prProfile` und die Bücher des Autopiloten | `app/autopilot-parts.ts:60-66`; `autopilot/deciding-sessions.ts:8-12` | stimmt |
| `viewTexts` nimmt die Abweichung, sonst die Vorgabe | `shared/prompts/text-of.ts:42-49` | stimmt |
| `trust-exemption` hat zwei Abfragen | `shared/capabilities/trust-exemption.ts:22-28` | stimmt |
| `GitInternals` | `git/service.ts:174` | stimmt (Zeile 174 statt 173) |
| `guests` als `Pick<PreviewGuests, 'register' \| 'studio' \| 'isChat'>` | `design-studio/index.ts:70` | stimmt |
| `questions(…)` liefert `InteractionStore`; `src/main/interaction-mcp` steht nicht in `plugin-removal.json` | `ports/interaction-profile.ts:22`; `scripts/quality/plugin-removal.json` | stimmt |
| `StudioFrame`, `studioFrame`, `openQuestion` | `renderer/src/frame/plugin-slots.ts:106,155,136` | stimmt; Zeile 136 ist das Glied, nicht der Typ |
| Persönliche Arbeitskopie ist ein Worktree | `adapters/git-cli/personal.ts:108`; die genannte Zeile `pull-requests/index.ts:338` zeigt `reserve` | in der Sache stimmt; die Zeile belegt es nicht |
| Das Tor nimmt `{ caller, input, signal }`; zwei Arten mit je einer Umgebung; Token mit Lauf nur aus dem Arbeitsordner | `gate.ts:69-74`; `caller.ts:45-47`; `token-hold.ts:72-82` auf #351 | stimmt |
| Kennungen aus Abschnitt 9 stehen im genannten Ticket | 50 Kennungen nachgeschlagen | 47 stimmen; `workContexts.assign` steht in 108, `settings.watch` in app-rahmen/122 statt 140 |

## Fragen, die nur der Nutzer entscheidet

1. Prüft das Tor die Bindung eines Tokens bei jedem Weiterruf oder einmal am Eingang, und erreicht ein Handler für seinen Aufrufer Operationen mit `own-runs`? (N2)
2. Wer ist `owner` für `sessions.typePrompt`: nur das Fenster des Kerns, oder auch der Fenster-Teil einer vertrauten Nutzer-Erweiterung? (N5)
3. Erreicht ein gekoppeltes Gerät `sessions.typePrompt`, und mit welchem seiner drei Rechte? (N5)
4. Gelten Breite (E163) und Sperre (E191) auch für Operationen, die ein Nutzer-Plugin über `calls` nennt, oder nur am Dienst? (N7)
5. Setzt nur der Handler der Ordnerwahl den Entwicklungsordner, oder jeder `owner` über `settings.set`? Gilt die Ausnahme, wenn die Erweiterung aus ist? (N10)
6. Laufen Rolle und Vertrauen der Inbox und der Schalter der Interaktionen über die Einstellungsschicht (E88, app-rahmen/140) oder über `profile`? (N9)
7. Welches Ziel bekommen `inbox.sessionServerFiles`, `interactions.agentRuns`, `interactions.sessionServerFiles` aus #351 und `machine` aus #333? (N1)
8. Bleibt bei einer schreibenden Git-Aktion der Weg „trotzdem fortfahren“, und was gilt ohne Fenster? (N6)
9. Reicht der Pilot `canvas`, oder läuft vor den übrigen Tickets eine zweite Probe? (N13)

## Geprüft ohne Befund

- Jeder der 122 Einträge steht genau einmal in den Tabellen und fällt in genau einem Ticket; die Blocker von 39 Tickets stimmen mit dem Plan überein, und jede genannte Ticket-Datei gibt es.
- E137 (elf Dienste, Signaturen aus den Aufrufen), E140 (Fläche außerhalb der Liste mit Tickets 63, 64, 73, 79, 84, 88 bis 93), E165 (fünf Dokumente), E166, E182, E190, E192.
- Die Regel „ohne `services` und `calls` genau die API v1“ (E162) mit Kriterium in erweiterungen/74.
- Kein Schreiber einer Kern-Erweiterung auf gesperrte Pfade.
- Der Entwurf fügt nichts hinzu, das keine Entscheidung trägt: `services` für Nutzer-Plugins ist auf E189 begrenzt, `sessions.typePrompt` steht in E194, die neuen Operationen aus L1 bis L10 ersetzen je einen Eintrag.
- Kein neuer Bildschirm außer der Vertrauensfrage (N17).

## Nicht gelesen

- **Tickets:** erweiterungen/60, 61, 64, 65, 67, 69 bis 73, 75, 77, 79, 80, 83, 86 bis 89, 91, 92 (nur durchsucht oder gar nicht); agenten-zugriff/44 und 49; sessions/71; design-studio/31; die Gruppentickets anderer Bereiche außer den gesuchten Kennungen.
- **Plan und Erhebungen:** der Plan außerhalb der genannten Abschnitte; `c-erweiterungen.md`, `c-studio.md`, `d-profildateien.md`, `i-ueberschneidung-prs.md` (nur Suchtreffer).
- **ADRs:** `0034`, `0040`, `0047`.
- **Pull Request #351:** `access-register`, `callers.ts`, die Gesichter (MCP, Tür), `handlers.ts` hinter den ersten 20 Zeilen, `plugins/define.ts` außerhalb der Zeilen zu `operations`.
- **Andere Pull Requests:** die Branches von #333 und #357.
- **Code:** das Skript der Probe „Entfernen“, `src/main/ipc/routes/extension-api.ts` außer zwei Treffern, der Renderer außer `plugin-slots.ts`, die Adapter.
- **Im Entwurf:** die Spalte „Genutzte Methoden“ außerhalb der Stichprobe.
- **Nicht ausgeführt:** Tests, Typecheck, die App.
