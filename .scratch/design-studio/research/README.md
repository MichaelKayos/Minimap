# Recherche und Review: Design Studio mit nativem Agenten-Chat

Stand: 11. Dezember 2026. Grundlage: Spec Q1–Q22, Clickdummy Runde 1 und das Konzept „Native Agenten-Sessions“ aus PR 20 (`origin/pr20`, `cd76dd7d`, `.scratch/native-agent-sessions/`). Erstellt mit vier Subagents, die Berichte stehen daneben:

| Bericht | Inhalt |
|---|---|
| [feedback-tools.md](feedback-tools.md) | Webrecherche zu visuellen Feedback- und Annotationswerkzeugen: Agentation, Stagewise, Vercel Toolbar, Cursor Design Mode, Figma, BugHerd, Pastel und weitere |
| [chat-und-vorschau.md](chat-und-vorschau.md) | Webrecherche: Agenten-Chat neben einer Live-Vorschau, bei Lovable, v0, Bolt, Replit, Cursor, Windsurf, Codex, Claude Code und VS Code |
| [review-native-agents.md](review-native-agents.md) | Passung von Q1–Q22 und der Tickets 01–22 zum Konzept aus PR 20, mit Grilling-Fragen N1–N15 |
| [ux-review-clickdummy.md](ux-review-clickdummy.md) | Heuristisches Review des Clickdummys, P0–P3, Layoutvorschlag mit Chat in der Seitenleiste |

Die Belegstärke steht in jedem Bericht: Doku geöffnet, Forum geöffnet oder nur Suchtreffer. Reddit ließ sich nicht abrufen. Studien gibt es fast nur zu allgemeinen KI-Leitlinien, nicht zu Feedback-Werkzeugen.

## Spikes

Stand: 12. Dezember 2026. Gemessen unter Windows 11 mit Electron 45.7.0; macOS, Linux und das gepackte Paket misst Ticket [22](../issues/22-sicherheits-und-plattform-gate.md). Entscheidungen daraus: S1–S11 in der [Spec](../spec.md#entscheidungen-runde-3-spikes-2026-12-12). Der Spike-Code bleibt auf den lokalen Branches `spike/design-studio-03` bis `spike/design-studio-07` und wird nicht gemergt; die Fixtures liegen unter `fixtures/design-studio/`.

| Bericht | Ergebnis |
|---|---|
| [03 WebContentsView und CDP](spikes/03-webcontentsview-cdp.md) (SP-01) | Go mit Bedingungen: Lage auf 1 DIP, eingefrorene Aufnahme unter Dialogen (p95 134 ms), CDP-Teile gehen, Abbau ohne Reste; Adaptervertrag `BrowserHost`, [ADR 0020](../../../docs/adr/0020-design-studio-zeigt-seiten-in-einer-webcontentsview-mit-cdp.md). |
| [04 Quellen und Isolation](spikes/04-quellen-isolation.md) (SP-02) | Projekt-HTML und Dev-URL frei mit Quellpolicy (Gast-Session je Quelle, Haken, Proxy weist alles ab, WebRTC-Richtlinie); externes HTTPS nur mit Egress-Proxy, bleibt aus. |
| [05 Anker-Korpus](spikes/05-anker-korpus.md) (SP-03) | 39 Fassungen, 468 Zellen; 90 / 30 / 45 mit zwei Regeln: 0 falsche automatische Treffer, Q-04 100 %; ohne `data-testid` nie automatisch. |
| [06 MCP-Konfiguration](spikes/06-mcp-config.md) (SP-04) | Claude (`-p`, `--bg`) und Codex App Server grün, Bindung über Token je Start und Pipe; Antigravity nicht messbar, entfällt vorerst. |
| [07 Ablage](spikes/07-ablage-studio.md) (SP-05) | Eine Datei je Datensatz mit IDs aus Zeit und Zufall, Vergleich über den Inhalt; Lücke beim externen Editor (etwa 1 : 7.500) angenommen, `claimReplace` als kern-und-ports/09; Worktree-Regel. |

## Was Nutzer am meisten stört

1. **„Fertig“ ohne Prüfung.** Agenten melden Erfolg, ohne die gerenderte Seite anzusehen. Das ist das am stärksten belegte Problem: mehrere Claude-Code-Issues, Foren von Replit und Google AI Studio, die Fallstudie von Chrome.
2. **Falsches Element.** In Worten lässt sich schwer sagen, welches Element gemeint ist. Auch Auswahlwerkzeuge verlieren die Auswahl oder setzen sie falsch, besonders in iframes, über Herkunftsgrenzen und in der Geräte-Emulation (Cursor-Forum, Figma Make).
3. **Kommentare verlieren ihr Ziel**, sobald sich das Layout ändert oder eine SPA die Ansicht ohne neue URL wechselt (Figma-Forum mit 168 Antworten, Doku von BugHerd und Agentation).
4. **Schleifen und Kosten.** Ein Knopf „Fix“ ohne Bremse verbraucht Kontingent mit kleinen visuellen Korrekturen (v0-Community).
5. **Viewport hängt an der Panelbreite.** Die Prüfung des Agenten sieht dann eine Mobilbreite, obwohl Desktop gemeint war (von Cursor-Mitarbeitern bestätigt).
6. **Unklar, was mit Nachrichten während eines Laufs passiert:** Warteschlange, Steuern oder Abbruch.

## Muster, die sich durchgesetzt haben

- **Auswahl als Kontext-Chip:** Ein Klick wählt das Element, Pfeiltasten springen zu Eltern oder Kind, Umschalt wählt mehrere, Ziehen markiert einen Bereich. Jede Auswahl wird ein Chip mit Selektor, Komponente, Bounding Box und zugeschnittenem Bild, sichtbar im Composer und vor dem Senden entfernbar. Cursor und Stagewise dokumentieren das Entfernen nicht, Minimap kann es besser machen.
- **Gesammelt senden:** nummerierte Pins sammeln, dann eine Nachricht (Cursor „Batch edits“, Annotationsmodus von Codex, Lovable). Das deckt sich mit Rückmeldung und Auftrag.
- **Ergebnis je Rückmeldung:** Der Agent antwortet je Thread und schließt ihn über MCP (Vercel Toolbar). Eine Liste filtert nach Seite und Status.
- **Prüfung als Teil der Antwort:** Claude Code `autoVerify` macht vor dem Ende Screenshots. Lovable und Replit haben Versionen mit Vorschau und Zurücksetzen. Figma setzt „Geändert“ automatisch und bietet einen Vergleich.
- **Verankerung mit Rückfall:** mehrere Anker je Notiz, in fester Reihenfolge versucht (Hypothesis, für Text). Pastel behält eine Notiz ohne Ziel mit ihrem Originalbild.
- **Laufende Nachrichten:** Queue, Steer und „Stop and send“ (VS Code); in der Warteschlange „Läuft nach der aktuellen Aufgabe“ (Lovable).
- **Barrierefreiheit:** Der Verlauf ist ein Tab-Stopp mit Roving Focus, `role="log"` und `aria-busy`. Nur Anfang und Ende eines Laufs werden angesagt. Freigaben nehmen den Fokus und geben ihn zurück.

## Was das für das Design Studio heißt

**Bestätigt, bleibt:**
- Rückmeldung mit Ziel, Route, Viewport und Bild.
- „gefunden / mehrdeutig / fehlt“ als Wort.
- Gesammelter Auftrag.
- Nur der Nutzer setzt „erledigt“.
- Ein isolierter Prüftab mit Belegen.
- Ein eigenes WebContentsView: Claude in Chrome sperrt localhost, Minimap nicht.
- Der Viewport ist schon heute unabhängig von der Panelbreite (Q4, Viewport-Auswahl).

**Neu oder geschärft:**
1. **Ergebnis sagt, wie geprüft wurde:** im Prüftab, nur behauptet oder „nicht geprüft“, als Wort an der Rückmeldung (feedback-tools, chat-und-vorschau).
2. **Zustand „geändert“** mit Vorher/Nachher an der Rückmeldung, wenn sich das Ziel seit der Erfassung sichtbar geändert hat.
3. **Aktualität der Vorschau als Wort**, wenn die Datei nach dem Lauf geändert und die Seite noch nicht neu geladen ist.
4. **Auftrag wird Chat-Nachricht:** Chips der Rückmeldungen beziehungsweise der Auftragsdatei, entfernbar vor dem Senden. Der Dialog „Auftrag erstellen“ und der Reiter „Aufträge“ entfallen weitgehend (ux-review, P1). Die Ergebnisse bleiben an der Rückmeldung neben der Seite, nicht nur im Chat.
5. **Senden während des Laufs:** „Wartet“ und „Zurückhalten“ bleiben. Steuern gibt es nur, wenn der Anbieter es kann; sonst fällt es sauber auf die Warteschlange zurück.
6. **Strukturiertes Ergebnis** über ein Minimap-eigenes MCP-Werkzeug `report_result` statt eines geparsten Abschnitts `## Ergebnis`. Bis der Spike SP-04 je Anbieter steht, bleibt der Dateiweg.

## Konflikte, die entschieden werden müssen

- **Terminal ersetzen oder ergänzen?** Gewünscht ist der native Agent in der Seitenleiste. Im Konzept von PR 20 ist Claude nativ rechtlich offen (Paket D), die Vorgabe der Session-Art ist `terminal`, und die Zielgruppe arbeitet mit Claude Code. Das Review empfiehlt deshalb beide Wege, mit nativem Chat als Ziel.
- **Platz:** Der Chat braucht etwa 360–400 px.
  - Bei 1280 px bleiben neben linker Seitenleiste, Spalte und Chat nur etwa 310 px Seite.
  - Vorschlag aus dem UX-Review: Im Studio ist die linke Seitenleiste eingeklappt. Bei 1280 px Seite etwa 600, Rückmeldungen 300, Chat 380 px. Bei 1030 px eine rechte Leiste mit den Reitern „Chat“ und „Rückmeldungen (n)“, die Seite wird nie verdeckt.
- **Stufe 3 hängt an MCP je Anbieter.** `--mcp-config` gilt nur für die Claude-CLI. Ob Codex App Server und Antigravity ACP einen MCP-Server anhängen können, ist unbelegt. PR 20 führt MCP erst unter „Spätere Parität“.
- **Begriffe:** „Freigabe“ und „Auftrag“ bedeuten im Studio, in PR 20 und in der Agent Inbox je etwas anderes. Vorschlag: PR 20 nimmt „Erlaubnis“ und „Lauf“.
- **Farbe:** Amber für „zur Prüfung“ und „mehrdeutig“ und Blau für „Wartet“ und „Prüftab“ verletzen „Colour Is State“ (DESIGN.md).
- **Bilder:** Bildanhänge sind nicht im ersten Umfang von PR 20. Aufnahmen gehen also über die Auftragsdatei, nicht als Chat-Anhang.
- **Ort der Daten:** Session-IDs nativer Sessions sind an Anbieter und Konto gebunden. Sie gehören in lokale App-Daten, nicht in die eingecheckten Dateien unter `.minimap/studio/`.
- **Ordner bei Worktrees:** Arbeitet die Session in einem Worktree, schreibt sie in ein anderes `.minimap/studio/`, als das Studio beobachtet.

## Nächster Schritt

Grilling Runde 2 mit den Fragen N1–N15 aus [review-native-agents.md](review-native-agents.md#5-empfehlung-grilling-runde-2-vor-clickdummy-runde-2), ergänzt um die Fragen zu Layout und Farben aus dem UX-Review. Danach Clickdummy Runde 2 mit nativem Chat in der Seitenleiste und den Szenarien C12–C15.
