# Mein AI-Workflow

> Erfahrungsbericht. Für aktuelle Rollen, Prüfungen und Übergaben gelten der [Wertstrom](wertstrom.md) und die [Ticketregeln](agents/issue-tracker.md). Für Codex gibt es eine [Arbeitsanleitung](agents/codex.md).

So ist Minimap entstanden: **Ich entscheide, die Agenten klären, bauen und prüfen.** Alles, was dabei entschieden oder festgestellt wird, landet als Markdown im Repo. So kann jede neue Session dort weitermachen, wo die letzte aufgehört hat.

Dieses Dokument beschreibt den Ablauf, wie er tatsächlich lief, einschließlich der Stellen, an denen er nachgebessert werden musste (Abschnitt „Was nicht rund lief“).

Der [Workflow-Board-Clickdummy](../.scratch/workflow-board/prototype/ai-workflow/clickdummy.html) ergänzt das Session-Raster um **Features** mit eigenem Board. Unter **Workflow konfigurieren → Ticket-Ordner** öffnet **Feature-Ordner auswählen** die Ordnerauswahl. Voreingestellt ist `.scratch/`. Tickets mit einer vorhandenen `Status:`-Zeile lassen sich auch ohne Frontmatter anzeigen. Beim Anlegen eines Features im ausgewählten Ordner schreibt der Clickdummy nach Freigabe durch den Browser eine `spec.md` mit Name und Beschreibung. Ticket- und Session-Änderungen werden im Clickdummy simuliert. Dateireferenzen lassen sich aus dem Explorer ins Ticket ziehen.

Mit einer gespeicherten Ordnerfreigabe liest der Clickdummy beim nächsten Öffnen die aktuellen Tickets ein. Falls der Browser die Freigabe erneut verlangt, kannst du sie in der Workflow-Konfiguration über **Zugriff erlauben** bestätigen.

Die [Spezifikation und Umsetzungstickets](../.scratch/workflow-board/specs/ai-workflow.md) beschreiben den Einbau in Minimap.

## Kurzfassung

1. **Klären:** Offene Fragen werden einzeln als Tickets auf einer Karte gesammelt und abgearbeitet, durch Befragung, Recherche, Prototyp oder Messung.
2. **Festschreiben:** Die Antworten fließen in eine Spezifikation, das Glossar und ADRs. Lücken werden als neue Tickets angelegt, nicht still entschieden.
3. **Schneiden:** Die Spezifikation wird in kleine Bau-Tickets mit Abnahmekriterien zerlegt, jedes mit seinen Abhängigkeiten. **Auch nach der Spezifikation kommen jederzeit neue Tickets direkt hinzu** (Wünsche, Fehler, Review-Befunde) und werden genauso abgearbeitet.
4. **Bauen:** Pro Bau-Ticket läuft eine **eigene Session**. Sie setzt das Ticket um, prüft mit Typecheck und Tests und lässt zwei unabhängige Reviews laufen. Dann committet sie.
5. **Nachprüfen:** Eine **Koordinations-Session** liest den Bericht, prüft Commit, Typecheck, Tests und Build selbst nach und legt mir die Entscheidungen und Grenzen vor.
6. **Schließen und zurückblicken:** Kriterien abhaken, Ungeprüftes benennen, `resolved` setzen. Neue Ideen und Review-Befunde werden wieder zu Tickets.

```
Frage ──► Karte ──► Klärungs-Tickets ──► Spezifikation / Glossar / ADR
                                                │
                                                ▼
                                          Bau-Tickets
                                                │
         ┌──────────────────────────────────────┘
         ▼
   Bau-Session ──► Reviews ──► Commit ──► Nachprüfung ──► Ticket schließen
         ▲                                     │
         └──── neue Tickets direkt, ◄──────────┘
               aus Ideen, Fehlern, Reviews
               und Entscheidungen
```

## Wer macht was

| Rolle | Aufgabe |
|---|---|
| **Ich** | Entscheide alles Offene, gebe neue Ideen vor, prüfe von Hand in der laufenden App, was nur ein Mensch prüfen kann. |
| **Koordinations-Session** | Die Session, mit der ich spreche. Schneidet neue Ideen zu Tickets, startet je Ticket eine Bau-Session mit einem Auftrag, prüft deren Ergebnis nach und fasst es für mich zusammen. Sie baut keine Bau-Tickets selbst, damit ihr Kontext frei bleibt, pflegt aber Dokumente wie Spezifikation, README und Tickets. |
| **Bau-Session** | Setzt genau ein Ticket um, von der Lektüre der Spezifikation bis zum Commit. |
| **Reviewer** (Subagents) | Zwei lesende Prüfer je Ticket: einer gegen die Standards des Repos, einer gegen Ticket und Spezifikation. |
| **Recherche-Agent** | Liest Primärquellen im Hintergrund und schreibt das Ergebnis nach `research/`. |
| **Codex** | Zweiter Agent für größere, abgegrenzte Pakete als eigener Branch `codex/…` mit Pull Request, etwa Windows, Ende-zu-Ende-Tests, Arbeitsordner-Vertrauen und der Clickdummy. |

## Werkzeuge

| Werkzeug | Wofür |
|---|---|
| **Claude Code** (Desktop-App) | Alle genannten Claude-Rollen. Die Koordination und die Bau-Sessions sind getrennte Sessions. |
| **Skills von mattpocock** | Feste Abläufe: `grilling`, `domain-modeling`, `research`, `prototype`, `to-tickets`, `implement`, `tdd`, `code-review`, `diagnosing-bugs`, `codebase-design`, `pr`. |
| **Minimap selbst** | Das Produkt ist zugleich mein Werkzeug: Es zeigt, welche Sessions laufen und welche auf mich warten. |

## Wo das Wissen liegt

Alles liegt als Markdown im Repo. Es gibt kein externes Ticketsystem.

| Datei | Inhalt |
|---|---|
| `CLAUDE.md` | Einstieg für jeden Agenten: wo Tickets, Labels und Domain-Doku liegen, und die Pflicht, Tickets nach dem Bauen abzuhaken und nach „Nachprüfen“ zu stellen. |
| `docs/agents/` | Spielregeln: [Issue-Tracker](agents/issue-tracker.md) (inklusive [Tickets schließen](agents/issue-tracker.md#closing-implementation-tickets)), [Triage-Labels](agents/triage-labels.md), [Domain-Doku](agents/domain.md). |
| `GLOSSARY.md` | Die Fachbegriffe. Agenten verwenden genau diese Wörter. |
| `docs/adr/` | Architekturentscheidungen, z. B. [Electron statt Tauri](adr/0001-electron-statt-tauri.md). |
| `.scratch/<bereich>/` | Ein Ordner je Bereich (die Ordner unter `.scratch/` sind die Liste), jeder mit `spec.md` und `issues/`. Die Pläne der Vorhaben liegen unter `specs/` (das Hauptvorhaben: [`sessions/specs/session-app.md`](../.scratch/sessions/specs/session-app.md) mit [Karte](../.scratch/sessions/specs/session-app-map.md)), Recherchen, Prototypen und Bilder unter `research/`, `prototype/` und `assets/` je Vorhaben. |
| `docs/user-flows.md`, `docs/clickdummy.html` | Was die App kann und wie sie aussehen soll. |
| `docs/review/` | Architektur-Review mit Umsetzungsplan. |
| `docs/electron-testing.md` | Wie die Ende-zu-Ende-Tests laufen. |

## Phase 1: Klären

Ein großes Vorhaben beginnt mit einer **Karte** (`map.md`) mit Ziel, Notizen, bisherigen Entscheidungen und offenen Fragen. Jede offene Frage wird ein **Klärungs-Ticket**. Für Minimap waren es 17: acht `grilling`, sechs `research`, zwei `task` und ein `prototype`.

| Typ | Was passiert | Beispiel |
|---|---|---|
| `grilling` | Der Agent befragt mich, bis die Entscheidung steht | Electron oder Terminal-App? |
| `research` | Agent liest Primärquellen, Ergebnis nach `research/` | Lokale Session-Daten, Terminal-Einbettung |
| `prototype` | Wegwerf-Prototyp beantwortet eine Frage | Fenster-Layout in drei Varianten |
| `task` | Etwas ausprobieren oder messen | Speicher pro `claude attach` (etwa 135 MB) |

Regeln:

- `Blocked by:` nennt, was vorher fertig sein muss.
- Ein Agent setzt `Status: claimed`, bevor er beginnt, und `resolved`, wenn die Antwort unter `## Answer` steht.
- Jede Antwort bekommt eine Zeile mit Link in der Karte unter „Decisions so far“.
- Bei Gesprächs-Tickets laufen `grilling` und `domain-modeling` mit, damit neue Begriffe sofort ins Glossar kommen.

## Phase 2: Festschreiben

Ein eigenes Ticket setzt die **Spezifikation** (`spec.md`) aus den Antworten zusammen und entscheidet dabei nichts neu. Lücken oder Widersprüche werden mit ⚠️ markiert und als neue Tickets angelegt. Jedes dieser Tickets trägt seine Antwort direkt in die Spezifikation ein. Ziel: Alles Wesentliche ist entschieden, bevor gebaut wird.

Auch später bleibt die Spezifikation die Quelle: Ändert eine Entscheidung etwas (z. B. die Sortierung nach Status oder `Esc` im Terminal), wird sie im selben Zug angepasst.

## Phase 3: Bau-Tickets schneiden

Die Spezifikation wird in senkrecht geschnittene Tickets zerlegt, jedes liefert etwas, das man in der App sieht. Für Minimap entstanden so zuerst die Tickets 18 bis 36, vom Gerüst über Startseite, Raster, Terminal und Sessions bis zum Explorer. Jedes Ticket hat:

- **What to build:** was der Nutzer danach sieht oder tun kann
- **Blocked by:** Abhängigkeiten
- **Status:** `ready-for-agent`, später `resolved`
- **Abnahmekriterien** als Checkliste
- **`## Comments`** für Abweichungen, Grenzen und Entscheidungen beim Bauen

### Neue Ideen während des Baus

Neue Wünsche gehen denselben Weg, in kleinen Schritten:

1. Ich nenne die Idee.
2. Die Koordinations-Session erkundet den Code und legt einen **Entwurf** vor, mit Titel, Abhängigkeiten, Kriterien und ausdrücklich benannten **Annahmen** („Meine Annahmen, bitte prüfen“), auch mit den Nachteilen.
3. Ich korrigiere oder bestätige.
4. Erst dann entstehen die Ticketdatei und die Änderung in der Spezifikation.

So entstanden z. B. die Tickets zum Archiv (37), zur Sortierung nach Status (38) und zum Ordnerwechsel (39). Lücken in meiner Beschreibung fallen dabei auf, etwa ein fehlender Status in einer Reihenfolge.

### Neue Tickets nach der Spezifikation

Die Spezifikation ist der Start, nicht das Ende. **Neue Tickets können jederzeit direkt dazukommen**, ohne dass vorher die Karte, eine Klärungsrunde oder eine neue Spezifikation nötig wäre:

- **Woher sie kommen:** eigene Wünsche und Ideen, Fehler, Befunde aus Reviews, Lücken, die beim Bauen auffallen, und Folgearbeiten aus Berichten (die Tickets 40 bis 44 entstanden zum Beispiel nach der Spezifikation).
- **Wohin sie kommen:** als nächste freie Nummer in dasselbe `issues/`. Kleine, in sich geschlossene Vorhaben bekommen einen eigenen Ordner unter `.scratch/`, der nur Tickets enthält.
- **Wie sie aussehen:** wie jedes Bau-Ticket mit What to build, Blocked by, Abnahmekriterien und Status `ready-for-agent`. Reicht die Beschreibung nicht, kommt vorher der Entwurf mit Annahmen (siehe oben).
- **Wie sie abgearbeitet werden:** genau wie die Tickets aus der Spezifikation, also mit Phase 4 bis 6: eigene Bau-Session, zwei Reviews, Nachprüfung, Schließen.
- **Was mit der Spezifikation passiert:** Ändert ein neues Ticket etwas, das dort steht, wird die Spezifikation im selben Zug nachgeführt. Bleibt das aus, ist sie veraltet (siehe „Was nicht rund lief“). Ein Ticket, das nur Neues ergänzt, braucht keine Änderung dort.
- **Wenn es ein altes Ticket überholt:** Das alte bleibt abgehakt und bekommt einen Hinweis mit Link auf das neue.

## Phase 4: Bauen

Der Kern des Workflows, der sich pro Ticket wiederholt:

1. **Anstoßen:** Ich rufe `/implement` mit dem Ticket auf. Die Koordinations-Session fragt, ob das Ticket in einer neuen Session oder in ihr selbst gebaut werden soll. Bei den Bau-Tickets wählte ich jedes Mal die neue Session.
2. **Auftrag:** Die Koordination schreibt den Auftrag aus zwei Teilen: **was fertig sein soll** (Ticket, Spezifikationsabschnitte, „Prüfe mit Code-Review und committe“) und **Hintergrund**, den eine frische Session sonst nicht hat: Stand von `main`, die betroffenen Dateien, Erkenntnisse aus früheren Tickets, Risiken und Sicherheitsregeln fürs Testen.
3. **Bauen:** Die Bau-Session setzt das Ticket um, testgetrieben, wo es vereinbart ist, und lässt laufend Typecheck und Tests laufen.
4. **Zwei Reviews parallel:** Ein Reviewer prüft gegen die Standards und Smells des Repos, ein zweiter gegen Ticket und Spezifikation (bei sicherheitsrelevanten Tickets zusätzlich auf Sicherheit). Sie liefern getrennte Berichte und werden nicht gemischt. Die Bau-Session wartet auf beide, bevor sie Fehler behebt, damit sich nichts unter den Reviewern ändert.
5. **Commit:** Ein Commit pro Ticket mit deutscher Nachricht, z. B. „Umbenennen (Ticket 31)“. Brauchen die Review-Befunde einen eigenen Schritt, gibt es einen weiteren Commit.
6. **Bericht:** Kurz und ehrlich: was geht, was selbst entschieden wurde, was nur gegen Nachbauten getestet ist, was offen bleibt.

### Entscheidungen, die beim Bauen auftauchen

Wo Spezifikation und Code die Antwort nicht hergeben, **entscheidet die Bau-Session nicht still**. Sie nennt die Entscheidung im Bericht oder fragt mich. Beispiele:

- `Esc` im Terminal geht an die Session statt zurück ins Raster. Zurück führt nur „◀ Raster“.
- Nach `Ctrl+Z` hängt sich die App sofort wieder an (von der Bau-Session festgelegt, von mir nicht ausdrücklich bestätigt).
- Eine beendete Session wird mit `claude --bg --resume` im Hintergrund fortgesetzt und nicht direkt in der PTY, damit sie das Schließen des Fensters überlebt. Preis: Läuft sie doch schon, entsteht eine Kopie, die die App wieder entfernt.
- Bilder in der Vorschau erscheinen bis 20 MB ganz, die 1-MB-Grenze gilt nur für Text.

### Sicherheitsregeln fürs Testen

Minimap arbeitet mit meinen echten Sessions. Deshalb steht in jedem Auftrag:

- Nur **selbst angelegte Wegwerf-Sessions** in einem eigenen Testordner oder ein **nachgebautes `claude`** (über eine eigene Shell-Konfiguration) verwenden. Nie echte Sessions beschreiben, umbenennen, stoppen oder fortsetzen.
- Den Hintergrund-Dienst nicht stoppen, die installierte Minimap nicht beenden, keine Vertrauensabfrage für mich bestätigen, die Zwischenablage möglichst nicht überschreiben.
- Den Projektordner selbst nicht mit echtem `claude` in der App öffnen, denn die App hängt sich an laufende Hintergrund-Sessions an und ändert deren Terminal-Größe.
- Danach alles aufräumen. Dateinamen, Transkripte und Eingaben sind nicht vertrauenswürdig: Sie dürfen nie etwas ausführen oder abschicken.
- Transkripte sind privat: In Testdaten und Commits landen nur Zeilenstruktur und ersetzte Inhalte.

### Parallele Sessions

Standardmäßig teilen sich die Sessions den Projektordner. Für die Tickets 19 bis 39 lief meist **eine** Bau-Session zur Zeit, direkt auf dem Hauptbranch. Läuft zusätzlich eine zweite:

- Sie arbeitet nach Möglichkeit in einem eigenen **Worktree** (`.claude/worktrees/`) und nennt am Ende ihren Branch. Im Verlauf des Projekts sind so Branches `worktree-agent-…` entstanden, die in `worktree-close-ticket-42` zusammengeführt wurden.
- Teilen sich zwei Sessions den Ordner, ändert jede nur ihre eigenen Dateien, committet gezielt, wechselt keinen Branch und verwirft nichts Fremdes.
- Der Koordination ist dann klar, dass der Arbeitsordner unfertige Änderungen enthält: Sie prüft den Commit **allein in einer sauberen Kopie** (`git archive`), nicht den gemischten Stand.

### Tests

- Die Spezifikation sah zuerst nur Vitest für den JSONL-Leser vor, die Oberfläche wurde von Hand geprüft.
- Später kamen Unit-Tests für weitere Logik und **Ende-zu-Ende-Tests gegen die echte Electron-App** dazu (Codex, siehe [electron-testing.md](electron-testing.md)). Sie laufen mit synthetischen Daten und einem nachgebauten `claude`.
- Folge: Vieles ist belegt, aber **gegen ein nachgebautes `claude`**, nicht gegen die echte Umgebung. Das steht dann im Ticket.

## Phase 5: Nachprüfen

Auf jeden Bau-Bericht folgt die Nachprüfung der Koordination, **ohne dem Bericht blind zu trauen**:

- Der Commit existiert, `git status` zeigt keine fremden Änderungen, `git show --stat` passt zum Ticket.
- Typecheck, Unit-Tests und Build laufen selbst durch. Die Ende-zu-Ende-Tests laufen nicht jedes Mal, sondern bei Bedarf und zum Abschluss.
- Bei neuen Testdaten aus echten Transkripten eine Mustersuche nach persönlichen Angaben (Namen, E-Mail-Adressen, Benutzerpfade, Zugangsschlüssel).
- Den Bericht lesen und für mich zusammenfassen: was die Session behauptet, was ich nachgeprüft habe, was nur nachgestellt ist, was ich **von Hand** ausprobieren soll, und ob die Entscheidungen zu mir passen.

Mein Teil: Was nur ein Mensch prüfen kann (echte Tastendrücke, native Dialoge, Aussehen, echte Sessions), prüfe ich in der installierten App. Das wird im Ticket vermerkt.

## Phase 6: Schließen

Das Schließen gehört zur Umsetzung (siehe [Tickets schließen](agents/issue-tracker.md#closing-implementation-tickets)):

- Nur Kriterien abhaken, die umgesetzt **und** geprüft sind.
- Seit dem 7. Dezember 2026 schließt die Bau-Session nicht mehr selbst: Sie stellt das Ticket nach „Nachprüfen“ (`stage`). Erst die Nachprüfung (eine Nachprüf-Session oder ich) setzt `Status: resolved`, wenn Commit und Kriterien stimmen; sonst geht das Ticket mit Vermerk zurück nach „Bauen“ (workflow-board/40).
- Fehlt ein Kriterium, bleibt der Status, und ein Kommentar sagt, was fehlt.
- Abweichungen, bekannte Grenzen und Ungeprüftes kommen in `## Comments`.
- Wird ein Kriterium später durch ein anderes Ticket überholt, bleibt es abgehakt und bekommt einen Hinweis mit Link.

Ehrlichkeit vor Vollständigkeit: Ein offenes Kriterium mit Begründung ist besser als ein Haken, der nicht stimmt.

## Phase 7: Zurückblicken

- **Architektur-Review** (`docs/review/`): Ein Agent liest den ganzen Code, beschreibt Befunde und macht daraus einen Umsetzungsplan.
- **Clickdummy** (`docs/clickdummy.html`, `docs/clickdummy-review.md`): Entwurf der Oberfläche als HTML, meine Anmerkungen als Checkliste.
- **Code-Review** (`code-review`): prüft einen Branch gegen die Standards und gegen das Ticket.
- **Nachtrag zur Spezifikation:** Weicht sie nach einem Ticket vom Verhalten der App ab, wird sie nachgeführt oder als Lücke benannt.

Aus jedem Review werden neue Tickets, und der Kreislauf beginnt von vorn.

## Recherche im Hintergrund

Kann eine Frage ohne mich beantwortet werden, wird sie nicht in der Hauptsession gelesen, sondern an einen **Recherche-Agenten im Hintergrund** gegeben. Er prüft nur Primärquellen (Dokumentation, installierter Code, lokale Daten, nur lesend), trennt „dokumentiert“, „lokal beobachtet“ und „ungeprüft“ und schreibt das Ergebnis nach `research/`. Beispiel: „Kann Minimap archivierte Sessions erkennen?“ Das Ergebnis war ein Teil-Ja mit klaren Lücken und führte zu Ticket 37.

## Was nicht rund lief

Der Workflow ist nicht von Anfang an so gelaufen. Diese Schwächen zeigten sich und sind behoben oder benannt:

- **Tickets blieben offen.** `/implement` verlangt Umsetzen, Prüfen, Review und Commit, aber kein Schließen. Auch fertig gebaute Tickets blieben auf `ready-for-agent`, die meisten ohne Häkchen, einzelne uneinheitlich mit `resolved` oder `done`. Seit dem 1. Dezember 2026 gibt es die Regel „Tickets schließen“, und die alten Tickets sind nachgepflegt.
- **Die Spezifikation hinkte nach.** Ticket 42 (beendete Sessions hinter einem Button) änderte das Verhalten, ohne die Spezifikation anzupassen. Solche Abweichungen müssen im selben Zug nachgeführt werden.
- **Bau-Sessions teilten sich einen Ordner,** ohne dass das im Auftrag stand. Erst als zwei Tickets parallel liefen (32 und 35), kam die Verhaltensregel in den Auftrag.
- **Viel ist nur gegen Nachbauten geprüft.** Das ist gewollt, weil echte Sessions geschützt werden, aber es bleibt eine Lücke. Sie wird im Ticket genannt und von mir von Hand geschlossen.
- **Offen gelassene Randfälle** (z. B. beim Ordnerwechsel mitten in einem Start) stehen als Kommentar im Ticket, nicht in einem eigenen Ticket. Das kann später nötig werden.

## Grundsätze

- **Ich entscheide, die Agenten arbeiten zu.** Offene Entscheidungen werden Fragen an mich und nicht stillschweigend vom Agenten getroffen.
- **Alles steht im Repo.** Jede neue Session findet über `CLAUDE.md` den Weg zu Tickets, Glossar und Entscheidungen.
- **Trennen, was sich stört.** Koordination, Bauen und Prüfen laufen in getrennten Kontexten, die Reviews unabhängig voneinander.
- **Nachprüfen statt glauben.** Ein Bericht ist eine Behauptung, kein Beleg.
- **Echte Daten sind tabu.** Getestet wird an Wegwerf-Daten und Nachbauten.
- **Eine Sprache.** Begriffe kommen aus dem Glossar. Tickets, Doku und Commits sind auf Deutsch.
- **Offen über Grenzen.** Was nicht geprüft ist, steht im Ticket.
