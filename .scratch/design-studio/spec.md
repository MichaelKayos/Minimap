---
title: "Design Studio"
description: "Weboberflächen in Minimap öffnen, Stellen markieren und kommentieren und das Feedback als prüfbaren Auftrag an eine Session übergeben."
epic: "agentic-development"
---

# Design Studio

Ein Browser im Minimap-Fenster einer Umgebung: Der Nutzer öffnet einen Clickdummy oder eine laufende Entwicklungsversion, markiert Elemente oder Bereiche, schreibt Rückmeldungen dazu und übergibt sie als Auftrag an eine Session. Liegt eine neue Fassung vor, findet er dieselben Stellen wieder, prüft das Ergebnis und erledigt die Rückmeldungen oder öffnet sie erneut. Auf gesonderte Freigabe darf der Agent in einem isolierten Prüftab eigene Prototypen bedienen und Belege zurückgeben.

Stand: Konzept v0.4 vom 2026-12-11 übernommen, Grilling vom 2026-12-11 abgeschlossen (Q1–Q22, [01](issues/01-grilling-design-studio.md)); nächster Schritt ist der Clickdummy ([02](issues/02-clickdummy-design-studio.md)). Der Bereich hieß bis zu Q1 `aigent-ready-integrated-browser`. Wo die Entscheidungen unten vom Konzept abweichen, gelten die Entscheidungen.

## Pläne

- [specs/design-studio.md](specs/design-studio.md): Konzept und Software-Design v0.4 (Produktziel und MVP, Anforderungen BR/AN/AG/RV/PM, UX-Screens UX-01–08, Szenarien C01–C10, Architektur, Reanchoring, Handoff und Gateway, Sicherheit, Persistenz, Qualitätsziele Q-01–08, Ticketentwürfe 01–20, ADR-Kandidaten B01–B05, Spikes SP-01–06).

## Recherche

- [research/README.md](research/README.md) (2026-12-11): Webrecherche zu Feedback-Werkzeugen und Agenten-Chat neben Vorschau, Review gegen das Konzept „Native Agenten-Sessions“ aus PR 20 (rechte Seitenleiste mit nativem Chat statt Terminal), UX-Review des Clickdummys. Offene Fragen N1–N15 für Grilling Runde 2.

## Prototyp

- [prototype/design-studio/clickdummy.html](prototype/design-studio/clickdummy.html) mit [README](prototype/design-studio/README.md): Clickdummy im App-Styling nach Q1–Q22 (Ticket [02](issues/02-clickdummy-design-studio.md)), Runde 1.
- [prototype/design-studio/clickdummy-v0.4.html](prototype/design-studio/clickdummy-v0.4.html): erster Offline-Clickdummy zum Konzept v0.4 (eigenes Styling, Demo-Menü „Szenario“), abgelöst.

## Ausgangslage (Code, 2026-12-11)

Das Konzept stützt sich auf den Head von [PR 20](https://github.com/MichaelKayos/Minimap/pull/20) (`fe279dcd`). Dieser Stand ist nicht in `main` und nicht im aktuellen Branch.

- **Vorhanden:** Electron 45.7.0, Valibot 1.6.0, Playwright 1.65.2; `compose`, App-Fenster mit Preload, IPC-Router und Sender-Prüfung, typisierter Vertrag (`src/shared/contract/`); HTML-Vorschau als abgeschotteter iframe (`.scratch/dateien/specs/html-vorschau.md`, `src/main/ipc/routes/preview.ts`); Session-Start mit Reservierung (`src/main/sessions/new-session.ts`), Sessionzugriff (`src/shared/sessions/session-access.ts`), Vorlagen (`src/main/setup/session-templates.ts`); Chokidar-Watcher, AppData- und Datei-Adapter.
- **Nur in PR 20 / `codex/agent-inbox`:** `AgentProvider`-Port (`src/main/ports/agent-provider.ts`), Inbox-Route mit Thread/Delivery und Nachrichtenart `handoff` (`src/main/ipc/routes/inbox.ts`, `src/shared/agent-inbox/chat-writes.ts`). Die Spec liegt unter [agent-inbox](../agent-inbox/spec.md).
- **Nicht vorhanden:** `WebContentsView`, `webContents.debugger`, eine Browser-Route oder ein Browser-Bereich im Main.

## Entscheidungen (Grilling 2026-12-11)

- **Q1 Zuschnitt und Name:** Dieser Bereich ist der Browser: Vorschau, Markieren, Rückmeldungen, Übergabe und Review. [live-prototyping-and-designing](../live-prototyping-and-designing/spec.md) behält das Erstellen und Iterieren von Clickdummies; das Studio öffnet sie nur. Der Bereich heißt „Design Studio“ (`.scratch/design-studio/`).
- **Q2 Platz im Rahmen:** Der Browser ist eine eigene Ansicht im Hauptbereich mit eigener Tableiste, kein Feldinhalt. Die zugehörige Session steht in der rechten Seitenleiste aus PR 20 (`src/renderer/src/stores/right-sidebar.ts`, Head `b1958ccd`), die genau eine Session oder Shell neben dem Arbeitsbereich hält. Der Bereich hängt damit an PR 20.
- **Q3 MVP-Schnitt:** MVP sind Stufe 1 (Projekt-HTML und registrierte lokale Dev-URL öffnen, markieren, kommentieren, speichern, als Auftrag übergeben) und Stufe 2 (Reanchoring, Review am Auftrag). Stufe 3, der Agenten-Prüftab mit Freigabe, bekommt Tickets hinter SP-04; externes HTTPS ein eigenes Ticket hinter SP-02. Der Clickdummy zeigt beide.
- **Q4 Engine:** `WebContentsView` je Browser-Tab, entgegen der iframe-Entscheidung der HTML-Vorschau (`../dateien/specs/html-vorschau.md`, Option C), weil Element-Auswahl, Aufnahmen und Dev-Server mit HMR fremde Origins und CDP brauchen. Die Dateivorschau bleibt iframe. SP-01 ist ein blockierendes Research-Ticket vor dem View-Adapter (Überlagerung durch Dialoge, Lage, Fokus; Rückfall: eingefrorene Aufnahme unter Dialogen). Dazu ein ADR.
- **Q5 Session je Prototyp:** Jeder Prototyp hat eine zugehörige Session; sie ist in der rechten Seitenleiste zu Hause. Aufträge aus dem Studio gehen an diese Session. Keine Abhängigkeit von der Zustellung der Agent Inbox.
- **Q6 Ablage:** Prototypen, Rückmeldungen und Aufträge sind Projektdateien unter `.minimap/studio/` (wie `.minimap/chats/` der Inbox), für Teams über Git lesbar und für den Agenten direkt lesbar. Aufnahmen und Belegbilder bleiben lokal in den App-Daten. Abweichung vom Konzept (lokaler Store plus Export, ADR-B05); SP-05 klärt Format, gleichzeitige Änderungen und Worktrees.
- **Q7 Prototyp** (Session-Bezug lokal, N14): Name, Quelle (HTML-Datei oder lokale Dev-URL) und zugehörige Session, abgelegt in `.minimap/studio/prototypes/<id>.json`. Clickdummies nach der Konvention `.scratch/<bereich>/prototype/<thema>/clickdummy.html` zeigt das Studio automatisch als „nicht eingerichtet“; beim ersten Öffnen wird daraus ein Prototyp. Dev-URLs trägt der Nutzer von Hand ein. Der Explorer bietet an HTML-Dateien „Im Studio öffnen“.
- **Q8 Session des Prototyps:** Ein Prototyp ohne Session bekommt eine vorhandene zugeordnet (vorbelegt: die mit dem Ticket oder Feature des Bereichs verknüpfte Session) oder startet eine neue über den vorhandenen Dialog „Neue Session“ mit vorbelegtem Startauftrag, optional mit der Vorlage „Clickdummy“. Kein eigener Erstell-Assistent (UX-08 entfällt): „Prototyp erstellen“ ist der Start ohne Quelle, die Quelle folgt über die Erkennung aus Q7. Die Session lässt sich über das Menü des Prototyps wechseln. Eine Session kann zu mehreren Prototypen gehören, ein Prototyp hat genau eine.
- **Q9 Tab und Seitenleiste** (Agenten-Chat siehe N13): Die rechte Seitenleiste folgt dem aktiven Browser-Tab und zeigt die Session seines Prototyps. Ist die Session gerade als Feld offen, wird sie nicht verschoben; die Seitenleiste zeigt Name und „Im Feld öffnen“. Belegt der Nutzer die Seitenleiste von Hand anders, bleibt das bis zum nächsten Tabwechsel.
- **Q10 Zustellung** (Terminal-Weg; Chat-Weg siehe N1, N2, N5): Das Auftragspaket liegt als `.minimap/studio/handoffs/<id>.md`. Minimap tippt einen kurzen Verweis in die Eingabe des Terminals der Session und sendet ihn mit Enter („Bearbeite den Auftrag .minimap/studio/handoffs/ho-01.md“), wie der Nutzer; kein zweiter Prozess, keine Hook, keine Konfiguration. Session *frei*: sofort. Session *läuft* oder *braucht dich*: Auftrag steht als „Wartet“ und geht raus, sobald sie *frei* ist (Statuswörter nach `GLOSSARY.md`); „Zurückhalten“ bricht ab. Session beendet oder anderswo: „Fortsetzen und senden“ setzt sie nach den `nextAccess`-Regeln in der Seitenleiste fort und sendet dann.
- **Q11 Spalte** (Reiter „Aufträge“ und Schublade ersetzt durch N2, N6): Rückmeldungen und Aufträge stehen in einer einklappbaren Spalte der Browser-Ansicht zwischen Seite und rechter Seitenleiste, Reiter „Rückmeldungen (n)“ und „Aufträge (n)“. Unter etwa 1100 px wird sie eine Schublade.
- **Q12 Begriffe:** Studio, Prototyp, Rückmeldung (statt Annotation/Feedback), Auftrag (statt Handoff/Paket), Beleg (statt Evidenz), Prüftab, Freigabe; im Glossar. Englische Oberfläche: Studio, Prototype, Note, Request, Evidence, Check tab, Grant.
- **Q13 Clickdummy-Daten:** Rahmen (Ordner, Bereiche, Sessions, rechte Seitenleiste) aus diesem Repo; im Browser das fiktive Kundenportal aus v0.4. Stress-Datensatz: 40 Rückmeldungen, 8 Tabs.
- **Q14 Dateiformat** (ohne Session-IDs, N14): Je Rückmeldung eine Datei `.minimap/studio/notes/<id>.md` mit Frontmatter (Prototyp, Route, Viewport, Ziele, Status, Revision) und dem Kommentar als Text; je Auftrag `handoffs/<id>.md` mit eingefrorener Kopie der gesendeten Revisionen; Prototypen als JSON (Q7). SP-05 prüft nur noch gleichzeitige Änderungen und Worktrees.
- **Q15 Ergebnis** (Dateiweg bis N4): Ohne Gateway schreibt der Agent sein Ergebnis in die Auftragsdatei unter `## Ergebnis`, je Rückmeldung Änderung, Dateien, Prüfung und offene Punkte (der Auftragstext bittet darum). Das Studio beobachtet die Datei: Mit Ergebnis wechselt die Rückmeldung auf „Zur Prüfung“, die Vorschau lädt neu. Erledigen und Wiederöffnen bleiben beim Nutzer. Angaben des Agenten heißen „Agentennotiz“; App-geprüfte Belege gibt es erst mit dem Prüftab.
- **Q16 Git:** `.minimap/studio/` wird eingecheckt; Aufnahmen liegen lokal (Q6). Minimap ändert `.gitignore` nicht und bietet nichts an.
- **Q17 Einstieg:** Reiter „Studio“ in der linken Seitenleiste: Prototypen der Umgebung mit Name, Quelle, Session, Zahl offener Rückmeldungen und „nicht eingerichtet“; Plus mit „Dev-URL hinzufügen“ und „Prototyp erstellen“. Klick öffnet den Prototyp als Tab der Browser-Ansicht. Weitere Einstiege: „Im Studio öffnen“ im Explorer und am Board an Tickets, deren Bereich einen Prototyp hat.
- **Q18 Neustart:** Offene Tabs (Prototyp, Route, Viewport) und ein offener Kommentar-Entwurf kommen je Umgebung aus den App-Daten zurück. Gastzustand (Cookies, Formulare), Auswahl und Freigaben nicht.
- **Q19 Prüftab-Weg:** Startet oder setzt das Studio eine Session fort, bekommt sie für diesen Start einen lokalen MCP-Server über `--mcp-config <datei>`; globale und Projekt-Konfiguration bleiben unberührt. Die Freigabe erteilt der Nutzer in Minimap. SP-04 ist das Gate: Ohne grünes SP-04 entfällt Stufe 3.
- **Q20 Konzeptdetails:** Was Q1–Q19 nicht ändern, gilt wie in v0.4: Viewport-Presets und eigene Größe, 1–8 Elementziele oder ein Bereich je Rückmeldung, höchstens 10 Revisionen je Auftrag, Kommentar 1–2.000 Zeichen, getrennte Zustände für Review, Ziel und Zustellung (G3), Startwerte der Reanchoring-Schwellen (kalibriert in SP-03), Sicherheitsregeln aus Abschnitt 9, Qualitätsziele Q-01–Q-08. Statt Erklärtexten (Fußzeile, Dialog) nur Beschriftungen und Statuswörter. Es entfallen UX-08 (Q8), Tableiste und Navigation eines eigenen Studio-Arbeitsbereichs (Q2) und der lokale Store mit Export (Q6/Q14). Die betroffenen Konzeptabschnitte tragen einen Hinweis „ersetzt durch Qn“.
- **Q21 Ticketschnitt:** Die Konzepttickets 01–20 sind neu geschnitten in 01–22 unter `issues/`; alle starten mit `needs-triage`, der Status steigt nach dem Clickdummy.
- **Q22 Clickdummy:** C01–C10 angepasst: C01 startet über den Reiter „Studio“ und „Prototyp erstellen“; C06/C07 zeigen das Tippen ins Terminal der Seitenleiste, „Wartet“ und „Zurückhalten“; neu C11 „Ergebnis aus der Auftragsdatei, Rückmeldung auf ‚Zur Prüfung‘“. Prüftab (C08) und HTTPS bleiben drin. Die rechte Seitenleiste ist eine Kopie aus PR 20, das Terminal darin simuliert.

## Entscheidungen Runde 2 (Recherche und nativer Agenten-Chat, 2026-12-11)

Grundlage: [research/README.md](research/README.md), Fragen aus [research/review-native-agents.md](research/review-native-agents.md) und [research/ux-review-clickdummy.md](research/ux-review-clickdummy.md); Konzept „Native Agenten-Sessions“ aus PR 20 (`.scratch/native-agent-sessions/`, Head `cd76dd7d`).

- **N1 Seitenleiste:** Die rechte Seitenleiste zeigt im Studio den nativen Agenten-Chat aus PR 20 als Ziel. Eine Terminal-Session bleibt zuordenbar und ist der Rückfall, solange Claude nativ (PR 20, Paket D) offen ist und die bevorzugte Session-Art `terminal` vorgibt. Zustellung in drei Tickets: Auftrag erstellen (17), Zustellung ins Terminal (17, wie Q10), Zustellung im Chat (23).
- **N2 Auftrag als Nachricht:** Im Chat ist der Auftrag eine Nachricht mit je einem Chip pro Rückmeldung, vor dem Senden einzeln entfernbar; die Anweisung steht im Composer. `handoffs/<id>.md` bleibt die Quelle; Aufnahmen gehen über die Auftragsdatei, nicht als Bildanhang (in PR 20 noch nicht enthalten). Der Dialog „Auftrag erstellen“ und der Reiter „Aufträge“ entfallen; bei einer Terminal-Session ersetzt eine Vorschau über der Liste den Dialog.
- **N3 Ergebnis am Ort:** Agentennotiz und „Erledigen“ stehen an der Rückmeldung neben der Seite. Der Chat zeigt nur den Lauf und sein Ende. „Erledigen“ ist kein Primärknopf.
- **N4 Strukturiertes Ergebnis:** Der Agent meldet sein Ergebnis über ein Minimap-eigenes MCP-Werkzeug `report_result` je Rückmeldung, mit Prüfung als Wort: „im Prüftab geprüft“, „nicht geprüft“. Bis Spike 06 je Anbieter grün ist, gilt der Dateiweg `## Ergebnis` (Q15). Ticket 24.
- **N5 Senden während eines Laufs:** Eine Studio-Warteschlange im Hauptprozess hält höchstens einen Auftrag je Session: „Wartet“, „Zurückhalten“; kein Steuern. Nach einem Neustart steht ein wartender Auftrag auf „Zurückgehalten“ und wird nie automatisch gesendet.
- **N6 Layout:** Im Studio ist die linke Seitenleiste eingeklappt (Reiter bleibt erreichbar). Bei 1280 px: Seite etwa 600, Rückmeldungen 300, Chat 380 px. Bei 1030 px: Seite und eine rechte Leiste (380 px) mit den Reitern „Chat“ und „Rückmeldungen (n)“; die Seite wird nie verdeckt. Ersetzt die Schublade aus Q11.
- **N7 Farben:** „Zur Prüfung“, „mehrdeutig“, „Wartet“ und der Tab „Prüftab“ nutzen Akzent- oder Neutralfarbe mit Wort. Amber und Blau bleiben dem Session-Status vorbehalten (`DESIGN.md`, Colour Is State).
- **N8 Begriffe gegenüber PR 20:** Das Studio behält „Freigabe“ und „Auftrag“. Vorschlag an PR 20: „Erlaubnis“ für Aktionen und Profil, „Lauf“ für den Benutzerauftrag; die rechte Seitenleiste in ihrer Mindestbreite wird Abnahmepunkt von Paket E.

Runde 2 des Grillings ([25](issues/25-grilling-runde-2.md)):

- **N9 Session-Art beim Start:** Neue Sessions aus dem Studio („Prototyp erstellen“, „Neue Session …“) folgen der bevorzugten Session-Art aus den Einstellungen; im Dialog für den einzelnen Start änderbar. Keine eigene Studio-Einstellung.
- **N10 „Zugestellt“:** Bei Agenten-Sessions der vom Anbieter angenommene Lauf, bei Terminal-Sessions „gesendet“ nach Enter. Verbindungsverlust vor der Annahme zeigt „Unklar“, ohne automatische Wiederholung.
- **N11 „Zur Prüfung“:** Nach jedem erfolgreichen Lauf gehen die Rückmeldungen des Auftrags auf „Zur Prüfung“, ohne Ergebnis mit „Keine Agentennotiz“. Ein Lauf, der *unterbrochen* oder *unbekannt* endet, lässt sie auf „Zugewiesen“ und zeigt den Ausgang.
- **N12 Profil:** Ein Auftrag braucht das Profil „Mit Freigabe“ (in PR 20 vorgeschlagen: „Mit Erlaubnis“). Bei „Nur lesen“ zeigt die Vorschau das Profil als Wort und „Senden“ ist aus. Minimap erteilt keine Vorab-Erlaubnis für die Auftragsdatei.
- **N13 Seitenleiste und Feld:** Ein Agenten-Chat darf zugleich in der Seitenleiste und in einem Feld stehen, mit einem Entwurf je Session. „Im Feld öffnen“ gibt es nur für Terminal-Sessions (Q9).
- **N14 Zuordnung lokal:** Die Zuordnung Prototyp → Session liegt lokal in den App-Daten je Umgebung. Prototyp-JSON und Auftragsdatei enthalten keine Session-, Lauf- oder Konto-IDs (ändert Q7, Q14).
- **N15 Fähigkeiten und Reihenfolge:** Die Fähigkeiten des Anbieters steuern die Aktionen: ohne Fortsetzen „Neue Session …“ statt „Fortsetzen und senden“, ohne MCP kein Prüftab für diesen Anbieter; Gründe als Wort. Gebaut wird zuerst der Terminal-Weg mit den übrigen Studio-Tickets, dann nativ mit Codex nach PR 20 B, E, F, dann Google (C), dann Claude (D).

Betroffen: Q7 und Q14 (Session-Bezug lokal, N14), Q9 (N13), Q10 (Terminal-Weg bleibt, Chat-Weg kommt hinzu), Q11 (Reiter „Aufträge“ und Schublade ersetzt durch N2/N6), Q15 (Dateiweg bis N4), Q22 (Clickdummy Runde 2).

## Tickets

[issues/](issues/)

## Clickdummy

Runde 2 am 2026-12-11 abgenommen ([Clickdummy](prototype/design-studio/clickdummy.html), [README](prototype/design-studio/README.md)). Er zeigt Q1–Q22 und N1–N15; bei 700 px liegt die rechte Leiste über der Seite.
