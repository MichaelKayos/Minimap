# FreeHand: was Minimap übernehmen kann

**Nachtrag 18. Dezember 2026:** Die Feature-Discovery-Recherche ITER-01 hat Abschnitt 5 und die Anhänge des Papers wörtlich gelesen. Die Zahlen hier stimmen; ergänzt ist: Die Ablationen liefen nur auf GPT-6-astra, der Zähler wurde nie allein geprüft, und auf Claude ist das Bild gemischt (FreeHand vorn auf Opus 5.5, Claude Code vorn auf Sonnet 5.5). Dossier lokal unter `docs/research/feature-research/agent-harness/`.

Stand 18. Dezember 2026 · [Bereich Agent Harness](../../spec.md) · Quellen am Ende

**Frage.** Was können wir aus Microsoft FreeHand für den Harness unserer Agenten übernehmen? Dabei zählt, was Minimap schon gebaut hat oder gerade baut. Das Ziel ist ein möglichst leichter Harness, der zum Composer und zu den Ideen für Agents und NPCs (Behavior Tree, GOAP) passt.

**Art der Aussagen.** Tags wie in `feature-discovery-research`: `[fact]` ist belegt, `[inference]` ist abgeleitet, `[hypothesis]` ist zu prüfen und `[unknown]` ist offen. Alle Benchmarkzahlen stammen von den Autoren selbst und sind nicht nachgeprüft.

## Kurzfassung

1. `[fact]` FreeHand ist ein Coding-Agent als Forschungsartefakt zum Paper „Freehand: The Bitter Lesson Comes to Agent Harnesses“ (arXiv 2612.02442, Dezember 2026, MIT, Alpha). Das Modell bekommt eine Shell (`bash`), eine selbst verwaltete Kontextdatei und einen Zähler („meter“): Turn, Kontextgröße, Tokens, Kosten und Zeit nach jedem Turn. Alles Weitere entscheidet das Modell. Es gibt keinen Planmodus, keine Todo- oder Subagent-Werkzeuge und keine Freigabeabfrage in der Schleife.
2. `[signal]` Selbstangabe; Abschnitt 5 nur als Zusammenfassung gelesen, nicht wörtlich. Laut Paper schneidet FreeHand mit Frontier-Modellen in 11 von 11 Einstellungen besser und günstiger ab als die Harnesses der Anbieter. Mit kleineren Modellen gewinnen die vorgebenden Harnesses um 5,1 bis 6,7 Punkte („crutch to cage“). Die einzige Ablation, die die Genauigkeit spürbar ändert: Prompt und Werkzeugsatz von Codex zurück, Schleife behalten. Das kostet 3,8 bzw. 2,5 Punkte bei 52 bis 67 % höheren Kosten. Ersetzt man den selbst verwalteten Kontext durch automatische Verdichtung, bleibt die Genauigkeit gleich und die Kosten steigen um 5 bis 18 %. Der Zähler allein wurde nicht ablatiert.
3. `[inference]` **Minimap besitzt die Modellschleife nicht.** Claude Code, Codex und Antigravity führen ihre eigene Schleife. Minimap ändert nichts an ihrer Konfiguration und setzt keine Hooks ein (`PRODUCT.md`). Der Autopilot ruft selbst kein Modell auf (`always-on-agents`, Q5). Deshalb lässt sich FreeHand nicht als Laufzeit übernehmen. Übernehmen lassen sich der **Grundsatz** und einzelne Bausteine auf der Ebene, die Minimap tatsächlich steuert (Tabelle unten).
4. `[hypothesis]` Der Widerspruch zu Behavior Tree und GOAP löst sich auf, wenn das Verhaltensmodell **zwischen** den Aufträgen entscheidet und nie **innerhalb** eines Turns: welcher Auftrag, welcher Agent, wann, mit welchem Ausschnitt und welchen Grenzen. Den Lösungsweg wählt das Modell frei. Das entspricht der Trennung in [agent-runtime.md](../../../agents-actors-and-personas/specs/agent-runtime.md#verhalten-und-planung): Die Laufzeit entscheidet, was zulässig ist, und das Verhaltensmodell wählt unter den zulässigen Vorschlägen. Die Hypothese ist noch nicht entschieden und gehört ins Grilling ([01](../../issues/01-harness-grundsaetze-grillen.md)).

## Wo Minimap eingreifen kann

| Ebene | Was Minimap dort steuert | Beispiel heute |
|---|---|---|
| **T** · Terminal-Session | Nur die erste Nachricht, Session-Vorlagen und Dateien im Repo (`AGENTS.md`, Skills, `.scratch/`). Danach führt Claude Code. | Autopilot-Vorlage `auto-ticket`, `/implement-ticket` |
| **N** · native Session | Was der Anbietervertrag erlaubt: Start, Freigaben, Unterbrechen, Fortsetzen, Kontext übergeben | Codex App Server, `agy acp` ([native-agent-sessions](../../../native-agent-sessions/spec.md)) |
| **M** · eigener Modellaufruf | Prompt, Werkzeuge, Kontext und Grenzen vollständig | Interview, lesender Modellaufruf, geplante Konsultation |
| **H** · Host | Alles um die Schleife herum: Board, Worktrees, Aufträge, Beobachtung, Journal, Freigaben, Kosten | Workflow-Board, Autopilot, Kostenbuch, Agent Inbox |

## Übernahme je Baustein

| # | FreeHand-Baustein | Ebene | Bewertung | Wer es bei uns schon trägt |
|---|---|---|---|---|
| B1 | **Beschreibung statt Regeln.** Der Systemprompt (`prompt.md`, etwa sieben Zeilen) beschreibt die Laufzeit und gibt keine Vorgaben. | T, M | **anpassen und messen.** Unsere Vorlagen und Skills geben viel vor (Orchestrator, Wellen, Prüfschritte). Das Paper legt nahe, dass das starke Modelle bremst. Für schwächere Modelle hilft es. Erst messen, dann kürzen. | `session-templates`, Skills im Repo, Interview-Prompt |
| B2 | **Zähler nach jedem Turn** (Kontext, Tokens, Kosten, Zeit) | H für Menschen; N, M für das Modell | **übernehmen auf H**, auf M als Teil der Antwort. Auf T nicht übernehmbar, weil das Statuszeile oder Hooks in Claude Code bräuchte. | `kosten` (liest Transkripte, ausdrücklich ohne Budgets), `agent-providers/31-verbrauch` |
| B3 | **Selbst verwalteter Kontext.** Das Transkript ist eine Datei, die das Modell kürzt. | M | **nur für eigene Modellaufrufe**, niedrige Priorität. Laut Ablation spart es Kosten und ändert die Genauigkeit nicht. Auf T und N entscheidet der Anbieter. | `native-agent-sessions/37-kontext`, `38-verdichten` |
| B4 | **Ein Werkzeug.** `bash` als einziges Werkzeug, MCP nur über `bash`. | — | **nicht übernehmbar.** Den Werkzeugsatz bestimmt der Anbieter. Für eigene Modellaufrufe gilt das Gegenteil: Eine Konsultation läuft ausschnittsgebunden ohne Werkzeuge. | `agents-actors-and-personas/55` |
| B5 | **Keine Steuerung in der Schleife** (kein Planmodus, keine Todos, keine Subagents, keine Freigaben) | T, N | **als Grundsatz für die Schleife prüfen.** Freigaben bleiben trotzdem, aber beim Host und an Wirkungen gebunden, nicht als Frage im Turn. Siehe „Spannungsfeld“. | `agents-actors-and-personas/49`, `58`; Konsultation |
| B6 | **Steuerung auf Seiten des Menschen.** Unterbrechen, Lenken (Enter) oder Einreihen (Strg+Enter), Rücknahme je Turn, Zurückspulen, Abzweigen, Diff | H, N | **übernehmen.** Den größten Teil gibt es schon. Neu wäre die Rücknahme je Turn mit der Kennzeichnung „behält deine Änderungen“ oder „überschreibt deine Änderungen“. | Composer mit Warteschlange und Umlenken, `aenderungen-pruefen`, `native-agent-sessions/19`, `20` |
| B7 | **Ereignisstrom ohne Fenster** (`--json`, `schema: 1`, unbekannte Felder ignorieren, feste Exitcodes) | H | **übernehmen** als gemeinsames Format für Laufereignisse von Autopilot, Workflows und Agentenaufträgen. Passt zu ADR 0014 (Ausgaben und Ereignisse als Schemas). | `workflows/12-laufjournal`, `always-on-agents/07`, `architecture/120`, `the-minimap-cli` |
| B8 | **Hooks und MCP nur vom Nutzer**, nie aus dem Repo. Vertrauen steuert nur, was in den Kontext geht. | H | **bestätigt unsere Linie** („keine ausführbaren Hooks aus Projektdateien“). Nichts zu bauen. | `agent-runtime.md`, Verträge |
| B9 | **Umgebungsvariablen filtern** (`*KEY*`, `*SECRET*`, `*TOKEN*` ausschließen) | H | **prüfen.** Welche Umgebung erben die Sessions, die Minimap startet? | `security`, `terminal` |
| B10 | **Kein Sandbox, Container empfohlen** | H | **prüfen.** Ein Worktree trennt die Dateien, aber nicht die Rechte. Eine optionale isolierte Ausführung für unbeaufsichtigte Läufe ist offen. | `worktree-management`, `always-on-agents` |
| B11 | **Grenzen je Lauf** (`max_cost_usd`, `max_turns`) | N, M; H nur als Stopp | **prüfen.** Ein Autopilot, der unbeaufsichtigt läuft, braucht eine Grenze. Auf T kann Minimap nur stoppen. | `kosten` (keine Budgets), `workflows/14`, `agents-actors-and-personas/48` |
| B12 | **Belege vor jeder Änderung an dem, was das Modell sieht** (Benchmark-Pflicht in `CONTRIBUTING.md`, Harbor-Adapter) | H | **übernehmen.** Das ist die Lücke mit dem größten Nutzen. Für Vorlagen, Skills, `AGENTS.md` und Verhaltensregeln gibt es heute keine wiederholbare Messung. | keiner; `dreaming-and-agentic-improvement` nennt Messgrößen |
| B13 | Skills im Agent-Skills-Format, `AGENTS.md`, Slash-Befehle | T | **nichts zu tun.** Claude Code bringt das selbst mit, und wir nutzen es. | — |
| B14 | **FreeHand als Anbieter über ACP** (`freehand acp`) | N | **zurückstellen.** Kein natives Windows (nur WSL), Alpha, ACP ohne Freigabeanfragen und ohne Dateisystemdelegation. | `agent-providers/32-dritter-anbieter`, `native-agent-sessions/14` |
| B15 | Lenken mitten im Turn (`response.steer`) | N | **beim Anbieter.** Nur übernehmbar, wo der Vertrag es anbietet. | `native-agent-sessions` |

## Spannungsfeld: FreeHand gegen Behavior Tree und GOAP

`[fact]` FreeHand lehnt alles ab, was den Lösungsweg vorgibt. Das Paper misst den Verlust, wenn Prompt und Werkzeugsatz wieder vorgeben (B1, B5). `[fact]` Unser Agent-Editor plant einen visuellen Behavior Tree mit Zielen und Erfolgskriterien (G13). Ticket 49 vergleicht Ereignisregeln, Behavior Tree und GOAP. Die Laufzeit ist dort noch offen.

`[hypothesis]` **H1 · Wählen statt Lenken.** Wie ein NPC wählt der Agent über Baum oder Planer sein nächstes Ziel, also Auftrag, Rolle, Ausschnitt und Grenzen. Die Ausführung des Auftrags ist dann ein freier Turn ohne vorgegebenen Weg. Freigaben gehören nicht zum Aktionsraum des Planers (wie in `agent-runtime.md`). Damit gilt der Baum nur dort, wo FreeHand nichts sagt: zwischen den Läufen.

`[hypothesis]` **H2 · Krücke je Modellstufe.** Nach dem Paper hilft Vorgabe schwächeren Modellen. Ein Harness-Profil könnte deshalb je Modellstufe festlegen, wie viel Struktur die erste Nachricht mitgibt: knapp für Opus, ausführlicher für Haiku. Das wäre Konfiguration und keine zweite Laufzeit.

`[unknown]` Ob H1 die Fälle aus Ticket 49 trägt (Person tippt noch, Ausschnitt geändert, Gegenprobe fehlt), zeigt erst der Vergleich mit aufgezeichneten Ereignissen. Gegenbeispiel: Eine Regel wie „bei rotem Check nicht erneut versuchen“ (Autopilot Q7) wirkt im Turn. Sie bleibt trotzdem Host-Entscheidung, weil der Host den nächsten Lauf startet.

## Was „leichtgewichtig“ hier heißt

`[recommendation]` Diese Leitplanken gehen ins Grilling:

- **Keine eigene Agentenschleife für Code-Arbeit.** Der Harness ist Minimap selbst: Beschreibung, Grenzen, Zähler, Journal und Steuerung durch den Menschen rund um die Schleifen der Anbieter.
- **Daten statt Code.** Harness-Profile, Verhaltensbäume und Grenzen sind Dateien mit Schema (Valibot). Aus Projektdateien wird kein Code ausgeführt.
- **Keine neue Laufzeitabhängigkeit**, solange der Vergleich in `agents-actors-and-personas/56` nicht für ein Framework spricht.
- **Eine Ereignissprache** für alle Läufe (B7) statt je Bereich eigener Journale.
- **Messen vor Ändern** (B12): Wer verändert, was das Modell sieht, legt einen Vergleich vor.

## Offene Fragen und Annahmen

| ID | Annahme | Wichtigkeit | Beleglage | Prüfung |
|---|---|---|---|---|
| A-01 | Die Ergebnisse des Papers gelten auch für Claude Code mit unseren Vorlagen. | hoch | schwach: Selbstangabe, andere Aufgaben | Vergleich knapper gegen ausführlicher Vorlage an wiederholbaren Tickets ([harness-evaluation/01](../../../harness-evaluation/issues/01-wiederholbare-tickets-als-pruefstand.md)) |
| A-02 | Wählen statt Lenken (H1) deckt die Fälle aus Ticket 49 ab. | hoch | keine | aufgezeichnete Folge aus 49 mit H1 durchspielen ([02](../../issues/02-waehlen-statt-lenken.md)) |
| A-03 | Ein gemeinsames Ereignisformat ersetzt die Journale der Bereiche, ohne deren Verträge zu brechen. | mittel | einige: ADR 0014 | Abgleich mit den Draft-PRs ([03](../../issues/03-gemeinsame-laufereignisse.md)) |
| A-04 | Ein Zähler für Menschen genügt, ohne den Zähler für das Modell auf T. | mittel | keine | Nutzerprobe nach dem Grilling |
| A-05 | Unbeaufsichtigte Läufe brauchen Grenzen über den Stopp hinaus. | mittel | einige: Autopilot Q7, Q8 | [laufgrenzen/01](../../../laufgrenzen/issues/01-grenzen-je-ebene.md) |

## Quellen

Alle am 18. Dezember 2026 abgerufen.

- Projektseite: <https://microsoft.github.io/FreeHand/>
- Repository: <https://github.com/microsoft/FreeHand> mit `README.md`, `AGENTS.md`, `CONTRIBUTING.md`, `pyproject.toml`, `src/freehand/prompt.md`, `docs/usage.md`, `docs/config.md`, `docs/security.md`, `docs/acp.md`, `docs/workbench.md`, `docs/web-ui.md`, `docs/container.md`
- Paper: <https://arxiv.org/abs/2612.02442> (v2, 9. Dezember 2026)

**Nicht oder nur teilweise gelesen.** Vom Paper ist der Anfang wörtlich gelesen. Abschnitt 5 (Ablationen) und die Anhänge liegen nur als Zusammenfassung vor, und das Ende ist ungelesen. Ebenfalls ungelesen sind `docs/benchmarks.md`, `docs/gateway.md` und der Quellcode unter `src/`. Das Eintragsformat der Hooks fehlt in der abgerufenen Seite.

**Minimap-Stand.** Commit `6b987b634` auf `main`. Die laufenden Draft-PRs sind in [spec.md](../../spec.md#bezug-zu-laufender-arbeit) eingeordnet.
