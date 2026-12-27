# Einstellungen neu

Die Seite Einstellungen (app-rahmen/75, 76) wird neu aufgebaut. Anlass ist die Impeccable-Critique vom 2026-12-18 ([Bericht](../research/einstellungen-neu/critique-2026-12-18.md), 18/40). Die Seite hat drei Speichermodelle, einen langen Scroll ohne Navigation bei eingeklappter Seitenleiste und Einstellungen an vier Orten. Vorbild ist das Muster der Inbox-Einstellungen (`InboxSettings.vue`): ein Abschnitt zur Zeit, linierte Zeilen, Bedienelement rechts.

- Clickdummy: [`prototype/einstellungen-neu/`](../prototype/einstellungen-neu/README.md), Ticket [83](../issues/83-clickdummy-einstellungen-neu.md).
- Vorgänger: [Ribbon und Seitenleiste](seitenleiste.md), Entscheidungen 15 bis 28.

## Entscheidungen

1. **Gruppen nach Thema, Inbox als eigene Gruppe** (2026-12-18, Produktverantwortlicher): Die Seite bleibt nach Thema gegliedert. Die Inbox wird eine eigene Gruppe mit ihren Abschnitten als Unterpunkten. Der Einstellungsreiter der Inbox führt dorthin. Ersetzt den Verweis auf die Inbox in Entscheidung 24 von [seitenleiste](seitenleiste.md).
2. **Geltung als Wort an der Zeile** (2026-12-18, Produktverantwortlicher): Ob eine Einstellung für alle Ordner oder nur für den geöffneten gilt, steht als festes Wort an ihrer Zeile („Alle Ordner“, „Dieser Ordner“), nicht als Satz. Ersetzt die Trennung durch Überschriften in Entscheidung 25.
3. **Ein Abschnitt zur Zeit** (2026-12-18, Produktverantwortlicher): Der Hauptbereich zeigt genau einen Abschnitt. Die Gliederung in der Seitenleiste ist die Navigation, zweistufig für die Unterpunkte der Inbox. Ist die Seitenleiste eingeklappt oder das Fenster schmal, ersetzt ein Auswahlfeld oben die Gliederung. Ersetzt die Beobachtung beim Rollen aus Entscheidung 26.
4. **Überall sofort speichern** (2026-12-18, Produktverantwortlicher): Jede Einstellung gilt sofort, auch bei den Anbietern; der Knopf „Speichern“ und der Entwurf entfallen. Wer einen Anbieter abschaltet, bestätigt in der Zeile. Ersetzt Entscheidung 28 zum Entwurf und „gespeichert wie im Dialog“ aus Entscheidung 19.
5. **Autopilot und Workflow als Abschnitte** (2026-12-18, Produktverantwortlicher): Die Einstellungen des Autopiloten und „Workflow konfigurieren“ stehen als eigene Abschnitte auf der Seite statt als Verweise auf Dialoge. Ersetzt den Rest von Entscheidung 24.
6. **Inbox aufräumen** (2026-12-18, Produktverantwortlicher): In den Abschnitten der Inbox entfallen Pausieren und Notstopp (sie gehören zum Zustand der Inbox, nicht zu ihren Einstellungen), doppelte Abschnitte, die Breitenregler (Zustand, Entscheidung 15) und Bernstein für „Unbekannt“. Die Oberfläche sagt „Ordner“ statt „Umgebung“.
7. **Suche und Strg/Cmd+,** (2026-12-18, Produktverantwortlicher): Über der Gliederung steht ein Filterfeld; es findet Einstellungen nach ihrer Beschriftung und springt zu Abschnitt und Zeile. Strg+, (macOS Cmd+,) öffnet die Seite. Ausnahme von Entscheidung 16, weil das Kürzel die Konvention der Systeme ist.
8. **Keine Hinweissätze** (2026-12-18, Produktverantwortlicher): Die Seite zeigt Beschriftungen, Zustandswörter und Aktionen. Erklärende Sätze unter Feldern entfallen.

9. **Anbieter geteilt** (2026-12-18, Produktverantwortlicher): Die Gruppe Anbieter hat zwei Unterpunkte: „Vorgaben“ (Standard-Anbieter, Tastenkürzel, Installationen, Regeln für diesen Ordner) und „Verbindungen und Diagnose“ (Anmeldung, CLI-Status, Programmpfad, Chat-Verbindungen, Diagnose).
10. **Ribbon in Allgemein** (2026-12-18, Produktverantwortlicher): Reihenfolge und Sichtbarkeit der Bereiche stehen als Unterabschnitt „Ribbon“ in Allgemein, je Bereich mit Knöpfen nach oben und unten und einem Haken. Das Ziehen im Ribbon selbst bleibt.
11. **Workflow-Editor auf der Seite** (2026-12-18, Produktverantwortlicher): Basisordner, Spalten und ihre Status werden im Abschnitt Workflow in Zeilen bearbeitet und sofort gespeichert. Der Dialog „Workflow konfigurieren“ entfällt; seine Einstiege führen zum Abschnitt.
12. **Pausieren und Notstopp in der Kopfzeile der Inbox** (2026-12-18, Produktverantwortlicher): Beide stehen als Aktionen in der Kopfzeile der Inbox. Ist die Inbox pausiert, steht dort das Statuswort.

13. **Inbox in vier Abschnitten** (2026-12-18, Produktverantwortlicher, Critique Runde 2 F10): Nachrichten (mit Benachrichtigungen), Ausführung, Kommunikation, Verbindungen und Diagnose. Projekt einrichten und Migration sind Aktionen und ziehen in die Inbox selbst. Ersetzt die sieben Unterpunkte aus Entscheidung 1.
14. **Globale Vorlagen der Inbox in Allgemein** (2026-12-18, Produktverantwortlicher, F9): „Austausch und globale Vorlagen“ steht als Unterüberschrift in Allgemein mit „Alle Ordner“.
15. **Desktop-Benachrichtigungen der Inbox als Ausnahme** (2026-12-18, Produktverantwortlicher, F25): Sie bleiben, abschaltbar unter Inbox › Nachrichten; PRODUCT.md nennt sie als bewusste Ausnahme von „keine Benachrichtigungen“.
16. **Geltung an der Unterüberschrift** (2026-12-18, Critique Runde 2 F9): In gemischten Abschnitten steht „Alle Ordner“ oder „Dieser Ordner“ an jeder Unterüberschrift, an einer Zeile nur, wo zwei gleich beschriftete Zeilen sich nur in der Geltung unterscheiden. Präzisiert Entscheidung 2.
17. **MCP-Server als eigene Gruppe** (2026-12-18, beim Bau; mcp-server/07 bis 09 kam nach dem Clickdummy auf `main`): Die Gruppe „MCP-Server“ steht ohne Unterpunkte nach Erweiterungen und zeigt ihre bestehende Komponente.
18. **Verlassen bei offener Frage nach den Vorgaben** (2026-12-19, Produktverantwortlicher, Review von app-rahmen/90): Verlässt man „Workflow › Vorlagen“, solange die Frage vor der ersten Datei offen ist, wird nur diese Vorlage gespeichert („Nein, nur diese Vorlage“). Hat man „Abbrechen“ geklickt und verlässt den Abschnitt, wird nichts gespeichert, und keine Vorgaben werden angelegt. Ersetzt die vorgeschlagene Antwort „Ja, mit anlegen“ beim Verlassen.

## Offen

