# Mein AI-Workflow

So entsteht Minimap: Ich entscheide, die Agenten recherchieren, prüfen und bauen. Alles, was dabei entschieden wird, landet als Markdown im Repo. So kann jede neue Session dort weitermachen, wo die letzte aufgehört hat.

## Kurzfassung

1. **Klären:** Offene Fragen werden einzeln als Tickets auf einer Karte gesammelt und abgearbeitet, durch Recherche, Prototyp, Messung oder Befragung.
2. **Festschreiben:** Die Antworten fließen in Spezifikation, Glossar und ADRs.
3. **Schneiden:** Die Spezifikation wird in kleine, nummerierte Bau-Tickets mit Abnahmekriterien zerlegt.
4. **Bauen:** Ein Agent setzt ein Ticket um, isoliert in einem eigenen Worktree, mit Tests.
5. **Prüfen und schließen:** Kriterien abhaken, Lücken offen benennen, von Hand in der App prüfen, dann `resolved`.
6. **Zurückblicken:** Reviews (Architektur, Clickdummy, Code) erzeugen neue Tickets.

```
Frage ──► Karte (map.md) ──► Klärungs-Tickets ──► spec.md / GLOSSARY.md / ADR
                                                        │
                                                        ▼
            Review ◄── Prüfung in der App ◄── Umsetzung ◄── Bau-Tickets
              │                                              ▲
              └──────────────── neue Tickets ────────────────┘
```

## Werkzeuge

| Werkzeug | Wofür |
|---|---|
| **Claude Code** | Hauptagent: Klärung, Recherche, Umsetzung, Tests, Reviews. Läuft im Terminal, im Hintergrund (`--bg`) und in Minimap selbst. |
| **Skills von mattpocock** | Feste Abläufe: `grilling`, `domain-modeling`, `research`, `prototype`, `tdd`, `code-review`, `diagnosing-bugs`, `codebase-design`, `pr`. |
| **Codex** | Zweiter Agent für einzelne größere Pakete (z. B. Windows-Integration, Clickdummy-Oberfläche), jeweils als eigener Branch `codex/…` mit Pull Request. |
| **Git-Worktrees** | Jede Agenten-Session arbeitet in `.claude/worktrees/<name>`, damit parallele Sessions sich nicht in die Quere kommen. |
| **Minimap** | Das Produkt ist zugleich mein Werkzeug: Es zeigt alle Sessions eines Projekts und wer gerade auf mich wartet. |

## Wo das Wissen liegt

Alles liegt als Markdown im Repo. Es gibt kein externes Ticketsystem.

| Datei | Inhalt |
|---|---|
| `CLAUDE.md` | Einstieg für jeden Agenten: wo Tickets, Labels und Domain-Doku liegen. |
| `docs/agents/` | Spielregeln für die Agenten: [Issue-Tracker](agents/issue-tracker.md), [Triage-Labels](agents/triage-labels.md), [Domain-Doku](agents/domain.md). |
| `GLOSSARY.md` | Die Fachbegriffe (Umgebung, Session, Subagent, Herkunft …). Agenten verwenden genau diese Wörter. |
| `docs/adr/` | Architekturentscheidungen, z. B. [Electron statt Tauri](adr/0001-electron-statt-tauri.md). |
| `.scratch/<feature>/` | Ein Ordner pro Vorhaben: `map.md`, `spec.md`, `issues/`, `research/`, `prototype/`. |
| `docs/user-flows.md`, `docs/clickdummy.html` | Was die App kann und wie sie aussehen soll. |
| `docs/review/` | Architektur-Review mit Umsetzungsplan. |

## Phase 1: Klären (Wayfinding)

Ein großes Vorhaben beginnt mit einer **Karte** (`.scratch/<vorhaben>/map.md`). Sie enthält das Ziel, Notizen, die bisherigen Entscheidungen und die offenen Fragen.

Jede offene Frage wird ein **Klärungs-Ticket** in `issues/NN-<slug>.md` mit einem Typ:

| Typ | Was passiert | Beispiel |
|---|---|---|
| `research` | Agent liest Primärquellen und schreibt das Ergebnis nach `research/` | Lokale Session-Daten, Terminal-Einbettung |
| `prototype` | Wegwerf-Prototyp, um eine Frage zu beantworten | `PROTOTYPE-fenster-layout.html` |
| `task` | Etwas ausprobieren oder messen | Speicher pro `claude attach` gemessen (~135 MB) |
| `grilling` | Der Agent befragt mich, bis die Entscheidung steht | Electron oder Terminal-App? |

Regeln:

- `Blocked by:` sagt, welche Tickets vorher fertig sein müssen. Das nächste Ticket ist das erste offene, nicht blockierte.
- Ein Agent setzt `Status: claimed`, bevor er anfängt, und `resolved`, wenn die Antwort unter `## Answer` steht.
- Jede Antwort bekommt eine Zeile mit Link unter „Decisions so far“ in der Karte.
- Bei Gesprächs-Tickets laufen immer `grilling` und `domain-modeling` mit, damit neue Begriffe sofort ins Glossar und Entscheidungen in ADRs kommen.
- Antworten an mich kommen auf Deutsch.

## Phase 2: Festschreiben

Sobald genug entschieden ist, setzt ein Ticket die **Spezifikation** zusammen (`spec.md`). Lücken werden mit ⚠️ markiert und als neue Tickets angelegt. Jedes dieser Tickets trägt seine Antwort direkt in die Spezifikation ein. Ziel: Alles ist entschieden, bevor gebaut wird.

## Phase 3: Bau-Tickets schneiden

Die Spezifikation wird in kleine, senkrecht geschnittene Tickets zerlegt. Jedes liefert etwas, das man in der App sieht. Jedes Ticket hat:

- **What to build:** was der Nutzer danach sieht oder tun kann
- **Blocked by:** Abhängigkeiten
- **Status:** ein Label aus der Triage-Liste (`needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`)
- **Abnahmekriterien** als Checkliste
- **`## Comments`** für Verlauf, Abweichungen und Grenzen

Kleinere Vorhaben bekommen keine Karte, nur einen eigenen Ordner mit Tickets (z. B. `.scratch/herkunft/`, `.scratch/git-branch/`).

## Phase 4: Bauen

- Ein Agent nimmt ein Ticket mit `ready-for-agent` und arbeitet in einem eigenen **Worktree**. Mehrere Agenten können parallel an verschiedenen Tickets arbeiten. Ihre Branches werden danach zusammengeführt.
- Gebaut wird nach Möglichkeit testgetrieben (`tdd`): Vitest für die Logik, WDIO-E2E-Tests gegen die echte Electron-App (siehe [electron-testing.md](electron-testing.md)).
- Pro Ticket ein Commit mit deutscher Nachricht, z. B. „Ticket 47: Teiler zwischen den Hälften verschieben“.
- Fehler werden mit `diagnosing-bugs` systematisch eingegrenzt statt geraten.

## Phase 5: Prüfen und schließen

Das Schließen gehört zur Umsetzung (siehe [Closing implementation tickets](agents/issue-tracker.md#closing-implementation-tickets)):

- Nur Kriterien abhaken, die umgesetzt **und** geprüft sind.
- Sind alle abgehakt: `Status: resolved`. Sonst bleibt der Status, und ein Kommentar sagt, was fehlt.
- Abweichungen, bekannte Grenzen und Ungeprüftes kommen in die Kommentare, z. B. „nur gegen ein nachgebautes `claude` getestet“ oder „E2E war flaky“.
- Was nur ein Mensch prüfen kann, prüfe ich von Hand in der laufenden App. Das wird im Ticket mit Datum vermerkt.

Ehrlichkeit vor Vollständigkeit: Ein offenes Kriterium mit Begründung ist besser als ein Haken, der nicht stimmt.

## Phase 6: Zurückblicken

- **Architektur-Review** (`docs/review/`): Ein Agent liest den ganzen Code, beschreibt Befunde und macht daraus einen Umsetzungsplan.
- **Clickdummy-Review** (`docs/clickdummy-review.md`): Meine Anmerkungen zum HTML-Clickdummy als Checkliste.
- **Code-Review** (`code-review`): prüft einen Branch gegen die Standards des Repos und gegen das Ticket.

Aus jedem Review werden neue Tickets, und der Kreislauf beginnt von vorn.

## Grundsätze

- **Ich entscheide, die Agenten arbeiten zu.** Offene Entscheidungen werden zu `grilling`-Tickets und nicht stillschweigend vom Agenten getroffen.
- **Alles steht im Repo.** Jede neue Session findet über `CLAUDE.md` den Weg zu Tickets, Glossar und Entscheidungen.
- **Eine Sprache.** Begriffe kommen aus dem Glossar. Tickets, Doku und Commits sind auf Deutsch.
- **Kleine Schritte.** Ein Ticket, ein Worktree, ein Commit.
- **Offen über Grenzen.** Was nicht geprüft ist, steht im Ticket.
