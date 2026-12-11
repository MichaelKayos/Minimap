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
- **Q7 Prototyp:** Name, Quelle (HTML-Datei oder lokale Dev-URL) und zugehörige Session, abgelegt in `.minimap/studio/prototypes/<id>.json`. Clickdummies nach der Konvention `.scratch/<bereich>/prototype/<thema>/clickdummy.html` zeigt das Studio automatisch als „nicht eingerichtet“; beim ersten Öffnen wird daraus ein Prototyp. Dev-URLs trägt der Nutzer von Hand ein. Der Explorer bietet an HTML-Dateien „Im Studio öffnen“.
- **Q8 Session des Prototyps:** Ein Prototyp ohne Session bekommt eine vorhandene zugeordnet (vorbelegt: die mit dem Ticket oder Feature des Bereichs verknüpfte Session) oder startet eine neue über den vorhandenen Dialog „Neue Session“ mit vorbelegtem Startauftrag, optional mit der Vorlage „Clickdummy“. Kein eigener Erstell-Assistent (UX-08 entfällt): „Prototyp erstellen“ ist der Start ohne Quelle, die Quelle folgt über die Erkennung aus Q7. Die Session lässt sich über das Menü des Prototyps wechseln. Eine Session kann zu mehreren Prototypen gehören, ein Prototyp hat genau eine.
- **Q9 Tab und Seitenleiste:** Die rechte Seitenleiste folgt dem aktiven Browser-Tab und zeigt die Session seines Prototyps. Ist die Session gerade als Feld offen, wird sie nicht verschoben; die Seitenleiste zeigt Name und „Im Feld öffnen“. Belegt der Nutzer die Seitenleiste von Hand anders, bleibt das bis zum nächsten Tabwechsel.
- **Q10 Zustellung:** Das Auftragspaket liegt als `.minimap/studio/handoffs/<id>.md`. Minimap tippt einen kurzen Verweis in die Eingabe des Terminals der Session und sendet ihn mit Enter („Bearbeite den Auftrag .minimap/studio/handoffs/ho-01.md“), wie der Nutzer; kein zweiter Prozess, keine Hook, keine Konfiguration. Session *frei*: sofort. Session *läuft* oder *braucht dich*: Auftrag steht als „Wartet“ und geht raus, sobald sie *frei* ist (Statuswörter nach `GLOSSARY.md`); „Zurückhalten“ bricht ab. Session beendet oder anderswo: „Fortsetzen und senden“ setzt sie nach den `nextAccess`-Regeln in der Seitenleiste fort und sendet dann.
- **Q11 Spalte:** Rückmeldungen und Aufträge stehen in einer einklappbaren Spalte der Browser-Ansicht zwischen Seite und rechter Seitenleiste, Reiter „Rückmeldungen (n)“ und „Aufträge (n)“. Unter etwa 1100 px wird sie eine Schublade.
- **Q12 Begriffe:** Studio, Prototyp, Rückmeldung (statt Annotation/Feedback), Auftrag (statt Handoff/Paket), Beleg (statt Evidenz), Prüftab, Freigabe; im Glossar. Englische Oberfläche: Studio, Prototype, Note, Request, Evidence, Check tab, Grant.
- **Q13 Clickdummy-Daten:** Rahmen (Ordner, Bereiche, Sessions, rechte Seitenleiste) aus diesem Repo; im Browser das fiktive Kundenportal aus v0.4. Stress-Datensatz: 40 Rückmeldungen, 8 Tabs.
- **Q14 Dateiformat:** Je Rückmeldung eine Datei `.minimap/studio/notes/<id>.md` mit Frontmatter (Prototyp, Route, Viewport, Ziele, Status, Revision) und dem Kommentar als Text; je Auftrag `handoffs/<id>.md` mit eingefrorener Kopie der gesendeten Revisionen; Prototypen als JSON (Q7). SP-05 prüft nur noch gleichzeitige Änderungen und Worktrees.
- **Q15 Ergebnis:** Ohne Gateway schreibt der Agent sein Ergebnis in die Auftragsdatei unter `## Ergebnis`, je Rückmeldung Änderung, Dateien, Prüfung und offene Punkte (der Auftragstext bittet darum). Das Studio beobachtet die Datei: Mit Ergebnis wechselt die Rückmeldung auf „Zur Prüfung“, die Vorschau lädt neu. Erledigen und Wiederöffnen bleiben beim Nutzer. Angaben des Agenten heißen „Agentennotiz“; App-geprüfte Belege gibt es erst mit dem Prüftab.
- **Q16 Git:** `.minimap/studio/` wird eingecheckt; Aufnahmen liegen lokal (Q6). Minimap ändert `.gitignore` nicht und bietet nichts an.
- **Q17 Einstieg:** Reiter „Studio“ in der linken Seitenleiste: Prototypen der Umgebung mit Name, Quelle, Session, Zahl offener Rückmeldungen und „nicht eingerichtet“; Plus mit „Dev-URL hinzufügen“ und „Prototyp erstellen“. Klick öffnet den Prototyp als Tab der Browser-Ansicht. Weitere Einstiege: „Im Studio öffnen“ im Explorer und am Board an Tickets, deren Bereich einen Prototyp hat.
- **Q18 Neustart:** Offene Tabs (Prototyp, Route, Viewport) und ein offener Kommentar-Entwurf kommen je Umgebung aus den App-Daten zurück. Gastzustand (Cookies, Formulare), Auswahl und Freigaben nicht.
- **Q19 Prüftab-Weg:** Startet oder setzt das Studio eine Session fort, bekommt sie für diesen Start einen lokalen MCP-Server über `--mcp-config <datei>`; globale und Projekt-Konfiguration bleiben unberührt. Die Freigabe erteilt der Nutzer in Minimap. SP-04 ist das Gate: Ohne grünes SP-04 entfällt Stufe 3.
- **Q20 Konzeptdetails:** Was Q1–Q19 nicht ändern, gilt wie in v0.4: Viewport-Presets und eigene Größe, 1–8 Elementziele oder ein Bereich je Rückmeldung, höchstens 10 Revisionen je Auftrag, Kommentar 1–2.000 Zeichen, getrennte Zustände für Review, Ziel und Zustellung (G3), Startwerte der Reanchoring-Schwellen (kalibriert in SP-03), Sicherheitsregeln aus Abschnitt 9, Qualitätsziele Q-01–Q-08. Statt Erklärtexten (Fußzeile, Dialog) nur Beschriftungen und Statuswörter. Es entfallen UX-08 (Q8), Tableiste und Navigation eines eigenen Studio-Arbeitsbereichs (Q2) und der lokale Store mit Export (Q6/Q14). Die betroffenen Konzeptabschnitte tragen einen Hinweis „ersetzt durch Qn“.
- **Q21 Ticketschnitt:** Die Konzepttickets 01–20 sind neu geschnitten in 01–22 unter `issues/`; alle starten mit `needs-triage`, der Status steigt nach dem Clickdummy.
- **Q22 Clickdummy:** C01–C10 angepasst: C01 startet über den Reiter „Studio“ und „Prototyp erstellen“; C06/C07 zeigen das Tippen ins Terminal der Seitenleiste, „Wartet“ und „Zurückhalten“; neu C11 „Ergebnis aus der Auftragsdatei, Rückmeldung auf ‚Zur Prüfung‘“. Prüftab (C08) und HTTPS bleiben drin. Die rechte Seitenleiste ist eine Kopie aus PR 20, das Terminal darin simuliert.

## Tickets

[issues/](issues/)
