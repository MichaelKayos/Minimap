# Einheitliche App-Suche

Entscheidungen aus der Grilling-Session vom 2026-12-12, auf dem Stand `324d9e2c` (nach PR 20). Vorbild für Form und Verhalten ist die Suche der Codex-Desktop-App (Bildschirmfoto des Nutzers): Eingabefeld oben, Treffer in Gruppen, Filter-Reiter unten.

## Form

- **Q1 Overlay:** Ein zentriertes Overlay (Befehlspalette) über dem aktuellen Inhalt. Esc oder ein Klick daneben schließt es.
- **Q7 Trefferzeile:** Symbol, Titel mit hervorgehobenem Suchbegriff, rechts der Kontext (Ordner, Feature, Ticket), bei Aktionen das Kürzel. Keine Erklärtexte, keine erklärenden Tooltips.
- **Q6 Tastatur:** Vollständig ohne Maus. ↑/↓ wählen, Enter öffnet, Strg+Tab und Strg+Umschalt+Tab wechseln den Filter-Reiter, Tab bleibt normal.
- **Q4 Leerer Zustand:** Ohne Eingabe oben die Schnellaktionen, darunter die zuletzt verwendeten Elemente, je Kategorie fünf.
- **Q21 Reihenfolge unter „Alle“:** Feste Gruppen in dieser Reihenfolge: Sessions, Tickets, Dateien, Aktionen, Chats, Worktrees und Terminals. Höchstens fünf Treffer je Gruppe, die volle Liste im Filter-Reiter. Leere Gruppen entfallen. In einer Gruppe nach Trefferqualität und Aktualität.
- **Q25 Präfixe:** `>` schaltet auf „Aktionen“, `#` auf „Tickets“ (`#42` findet Ticket 42). Das Präfix wechselt den Reiter sichtbar.

## Öffnen

- **Lupe:** in der Titelzeile, direkt vor dem Knopf der rechten Seitenleiste (`TitleBar.vue`, `right-sidebar-toggle`).
- **Q13 Tasten:** Mod+K öffnet mit „Alle“, Mod+P mit „Dateien“, Mod+F mit „Sessions“. Auf Board, Feature Backlog und Inbox fokussiert Mod+F weiter den Filter der Seite.
- **Q20 Terminal:** Mod+K wird immer abgefangen, auch mit Fokus im Terminal (wie heute Strg+P und Strg+F). Strg+K der Shell bzw. von Claude Code geht damit verloren.
- **Q2 Kontext:** Aus einem Reiter der Seitenleiste geöffnet, ist dessen Filter vorgewählt (Files → Dateien, Work → Sessions). Sonst startet die Suche mit „Alle“; der Reiter merkt sich nichts zwischen zwei Öffnungen.
- **Q26 Startseite:** Lupe und Mod+K gibt es auch ohne offenen Ordner. Dort zeigt die Suche nur Aktionen und die zuletzt geöffneten Ordner.

## Kategorien und Quellen

- **Q12 Filter-Reiter:** Alle · Sessions · Aktionen · Tickets · Dateien · Chats · Text.
  - Tickets umfasst Features, Epics und Tickets.
  - Chats sind die Chats der Agent Inbox.
  - Personen gibt es in Minimap nicht; der Reiter entfällt.
  - Worktrees und Terminals erscheinen nur unter „Alle“.
- **Q3 Aktionen:** Die Suche ist auch Befehlspalette. Die Aktionen kommen aus dem Befehlsregister (`src/shared/commands.ts`), mit Titel und Kürzel; gesperrte Befehle (`enabled`) erscheinen nicht.
- **Q15 Umfang:** Nur der offene Ordner (die Umgebung). Andere Ordner nur über die Aktion „Ordner öffnen“.
- **Q16 Ausgeblendete Sessions:** Archivierte und vor mehr als sieben Tagen beendete Sessions werden gefunden, stehen hinter den aktiven und sind gekennzeichnet.
- **Q5 Treffer-Logik:** Unter „Alle“ und in den Reitern unscharf über Titel und Namen. Nur der Reiter „Text“ durchsucht Inhalte.
- **Q17 Quellen von „Text“:** Ticket- und Spec-Markdown, Nachrichten der Inbox-Chats und Dateiinhalte (ripgrep). Session-Transkripte folgen in einem eigenen, späteren Ticket.
- **Q23 Textsuche:** ripgrep beachtet `.gitignore`, überspringt `.git` und `node_modules`, schließt `.scratch/` ausdrücklich ein. Start ab zwei Zeichen mit kurzer Verzögerung; jede neue Eingabe bricht die laufende Suche ab.
- **Q22 Textzeile:** Datei bzw. Ticket oder Chat, Zeilennummer, Ausschnitt mit hervorgehobenem Begriff; je Datei gruppiert, gestreamt. Enter öffnet die Vorschau an der Zeile, bei Tickets und Chats das Element.
- **Q24 Zuletzt verwendet:** je Ordner in den App-Daten. Gezählt wird jedes Öffnen in der App, nicht nur über die Suche.

## Öffnen eines Treffers

- **Q19:** Enter tut, was heute ein Klick auf das Element tut: Session im Hauptbereich, Datei in der Vorschau, Ticket in den Ticket-Details, Feature im Board, Chat in der Inbox, Aktion wird ausgeführt. Mod+Enter öffnet Sessions, Dateien und Terminals daneben (neues Feld).

## Was wegfällt und was bleibt

- **Q2, Q14:** Die Suchfelder der Seitenleiste (Work, Worktrees) entfallen ersatzlos. Die Filter auf Board, Feature Backlog und Inbox bleiben: Sie grenzen eine Ansicht ein, das ist eine andere Aufgabe.
- **Q27 Session-Baum:** `/` im Reiter „Work“ öffnet die Suche mit „Sessions“. Die Buchstabensuche im Baum bleibt. „Worktrees“ bekommt keinen Ersatz.
- **Q18 Dateiauswahl:** `FileSearch.vue` bleibt als Dateiauswahl für Canvas und Ticket-Referenzen. Die globale Schnellsuche übernimmt die Suche.

## Aufbau

- **Q32 Quellen:** Jede Kategorie ist eine Quelle in der Oberfläche hinter einer gemeinsamen Schnittstelle (`SearchSource`: `id`, `search(query, signal)`, `open(hit, mode)`). Sessions, Tickets, Chats und Aktionen lesen aus den vorhandenen Stores, Dateien über den vorhandenen Worker, Text über einen neuen Vertragseintrag `search.text`. Eine neue Kategorie ist eine Datei.
- **Q31 ripgrep:** `@vscode/ripgrep`, Binary über `asarUnpack` im Paket für Windows, macOS und Linux. Entscheidung in [ADR 0021](../../../docs/adr/0021-textsuche-mit-ripgrep.md).
- **Q33 Overlay-Zustand:** Die Suche nutzt den Dialog-Store (`stores/dialogs.ts`) wie die anderen Dialoge und wartet auf nichts.

## Backlog

- **Q8:** Die Suche ist ein eigener Bereich (`.scratch/suche/`).
- **Q9–Q11:** Offene Tickets, die nur die Suche betreffen, ziehen mit ``**Früher:**``-Zeile hierher; gemischte werden geteilt. Geschlossene und solche in der Prüfspalte bleiben. Überflüssige werden `wontfix` mit „aufgegangen in suche/NN“.
  - `agent-inbox/16` geteilt: Vertagen bleibt, die Suche im Inhalt ist [suche/08](../issues/08-inbox-chats-im-inhalt-durchsuchen.md).
  - **2026-12-13:** Die Inbox hat seit `agent-inbox/16` einen eigenen Suchindex im Hauptprozess (Operatoren, Chips). Die Quelle „Chat-Text“ fragt ihn über `api.inbox.search` ab, statt die Nachrichten in der Oberfläche zu durchsuchen; der Reiter „Text“ findet damit dasselbe wie die Inbox: [suche/10](../issues/10-chat-text-ueber-den-index-der-inbox.md).
  - `testing/30` (E2E der Session-Suche) entfällt mit dem Suchfeld: `wontfix`, aufgegangen in [suche/07](../issues/07-suchfelder-der-seitenleiste-entfernen.md).
  - `testarchitektur/38`, `testing/44`, `testing/45` (Tests der Dateisuche) bleiben, weil die Dateiauswahl bleibt.
  - `sessions/42` bleibt in der Prüfspalte, mit Kommentar.
- **Q28:** Erst ein Klickdummy ([suche/01](../issues/01-klickdummy-suche.md)), vom Nutzer abgenommen, dann die Umsetzung.
- **Q29:** Tickets 01–09, siehe [issues/](../issues/); 10 kam am 2026-12-13 dazu.

## Klickdummy

- **K1 (2026-12-12):** Der [Klickdummy](../prototype/suche/clickdummy.html) ist ohne Änderungen abgenommen und gilt als Vorlage für Gestalt und Verhalten. Abweichung nur im Dummy: Alt+→/← wechselt zusätzlich den Reiter, weil der Browser Strg+Tab abfängt; in der App gilt Q6.
- **K2 (2026-12-13), Startseite:** Unter „Alle“ ohne Eingabe steht als Schnellaktion nur „Ordner öffnen …“, darunter „Zuletzt geöffnet“. Die anderen Befehle bleiben über „Aktionen“ und die Eingabe erreichbar.
- **K3 (2026-12-13), „Alle …“:** bleibt die letzte, per Tastatur erreichbare Zeile einer gekürzten Gruppe statt eines Knopfs im Kopf wie im Dummy.
- **K4 (2026-12-13), Mod+P/Mod+F in der offenen Suche:** wechseln in „Dateien“ bzw. „Sessions“ und leeren die Eingabe wie im Dummy (eine neue Suche). Strg+Tab und ein Klick auf den Reiter behalten sie.
