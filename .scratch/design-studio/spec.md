---
title: "Design Studio"
studio: "studio:assignTarget"
description: "Weboberflächen in Minimap öffnen, Stellen markieren und kommentieren und das Feedback als prüfbaren Auftrag an eine Session übergeben."
epic: "agentic-development"
---

# Design Studio

Ein Browser im Minimap-Fenster einer Umgebung: Der Nutzer öffnet einen Clickdummy oder eine laufende Entwicklungsversion, markiert Elemente oder Bereiche, schreibt Rückmeldungen dazu und übergibt sie als Auftrag an eine Session. Liegt eine neue Fassung vor, findet er dieselben Stellen wieder, prüft das Ergebnis und erledigt die Rückmeldungen oder öffnet sie erneut. Auf gesonderte Freigabe darf der Agent in einem isolierten Prüftab eigene Prototypen bedienen und Belege zurückgeben.

Stand: Konzept v0.4 vom 2026-12-11 übernommen, Grilling vom 2026-12-11 abgeschlossen (Q1–Q22, [01](issues/01-grilling-design-studio.md)), Clickdummy und Grilling Runde 2 abgenommen (N1–N15), Spikes 03–07 am 2026-12-12 ausgewertet (S1–S11); die Bau-Tickets sind triagiert. Der Bereich hieß bis zu Q1 `aigent-ready-integrated-browser`. Wo die Entscheidungen unten vom Konzept abweichen, gelten die Entscheidungen.

## Produktstudio – erste Umsetzung

**P1 · 15.12.2026 · Ideation zuerst.** Der erste User Flow des [Produktstudios](../../docs/produktstudio.md) führt von einer freien Feature-Idee über einen spielbaren Clickdummy und konkretes Feedback zur zweiten spielbaren Version. Die Feature-Recherche kann parallel laufen. Actor-Bibliothek, Whiteboard und formale Flow-Modellierung sind keine Voraussetzungen. [Ticket 28](issues/28-idee-bis-zur-zweiten-version.md) · [Clickdummy](prototype/produktstudio/README.md)

**P2 · Umsetzung von P1.** Ein Studio-Einstieg genügt. Die Person gibt Idee und optionale Recherche gemeinsam frei. Getrennte, nur lesende Modellaufrufe liefern einen eigenständigen HTML-Entwurf und eine erste Untersuchung der Annahmen mit konkreten Gegenproben. Der Hauptprozess legt jede gelungene Version im Projekt getrennt ab. Nur die isolierte Studio-Ansicht spielt sie ab. Das Feedback bezieht sich auf den gewählten Stand. Ein Fehler oder Abbruch lässt dessen Datei und das eingegebene Feedback stehen.

## Agents, Actors, and Personas

[Das eigene Feature im Epic Agentic Development](../agents-actors-and-personas/spec.md) führt die Entscheidungen A1–A13 und I1–I35, die Pläne für Research und Interview sowie die bisherigen Tickets 29–38 unter ihren Nummern weiter. Der [direkte Einstieg über Ticket 28](issues/28-idee-bis-zur-zweiten-version.md) und der [gemeinsame Clickdummy](prototype/produktstudio-gesamt/README.md) bleiben hier.

## Pläne

- [specs/design-studio.md](specs/design-studio.md): Konzept und Software-Design v0.4 (Produktziel und MVP, Anforderungen BR/AN/AG/RV/PM, UX-Screens UX-01–08, Szenarien C01–C10, Architektur, Reanchoring, Handoff und Gateway, Sicherheit, Persistenz, Qualitätsziele Q-01–08, Ticketentwürfe 01–20, ADR-Kandidaten B01–B05, Spikes SP-01–06).

## Recherche

- [research/README.md](research/README.md) (2026-12-11): Webrecherche zu Feedback-Werkzeugen und Agenten-Chat neben Vorschau, Review gegen das Konzept „Native Agenten-Sessions“ aus PR 20 (rechte Seitenleiste mit nativem Chat statt Terminal), UX-Review des Clickdummys. Offene Fragen N1–N15 für Grilling Runde 2.
- Spikes 03–07 (2026-12-12) unter [research/spikes/](research/spikes/), Übersicht in [research/README.md](research/README.md#spikes); Entscheidungen S1–S11 unten.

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
- **Q3 MVP-Schnitt** (HTTPS geparkt → S1; Stufe 3 je Anbieter → S4): MVP sind Stufe 1 (Projekt-HTML und registrierte lokale Dev-URL öffnen, markieren, kommentieren, speichern, als Auftrag übergeben) und Stufe 2 (Reanchoring, Review am Auftrag). Stufe 3, der Agenten-Prüftab mit Freigabe, bekommt Tickets hinter SP-04; externes HTTPS ein eigenes Ticket hinter SP-02. Der Clickdummy zeigt beide.
- **Q4 Engine** (→ S6, [ADR 0020](../../docs/adr/0020-design-studio-zeigt-seiten-in-einer-webcontentsview-mit-cdp.md)): `WebContentsView` je Browser-Tab, entgegen der iframe-Entscheidung der HTML-Vorschau (`../dateien/specs/html-vorschau.md`, Option C), weil Element-Auswahl, Aufnahmen und Dev-Server mit HMR fremde Origins und CDP brauchen. Die Dateivorschau bleibt iframe. SP-01 ist ein blockierendes Research-Ticket vor dem View-Adapter (Überlagerung durch Dialoge, Lage, Fokus; Rückfall: eingefrorene Aufnahme unter Dialogen). Dazu ein ADR.
- **Q5 Session je Prototyp:** Jeder Prototyp hat eine zugehörige Session; sie ist in der rechten Seitenleiste zu Hause. Aufträge aus dem Studio gehen an diese Session. Keine Abhängigkeit von der Zustellung der Agent Inbox.
- **Q6 Ablage** (→ S2, S7, S8): Prototypen, Rückmeldungen und Aufträge sind Projektdateien unter `.minimap/studio/` (wie `.minimap/chats/` der Inbox), für Teams über Git lesbar und für den Agenten direkt lesbar. Aufnahmen und Belegbilder bleiben lokal in den App-Daten. Abweichung vom Konzept (lokaler Store plus Export, ADR-B05); SP-05 klärt Format, gleichzeitige Änderungen und Worktrees.
- **Q7 Prototyp** (Session-Bezug lokal, N14; Dateiname `pr-<id>.json` → S7): Name, Quelle (HTML-Datei oder lokale Dev-URL) und zugehörige Session, abgelegt in `.minimap/studio/prototypes/<id>.json`. Clickdummies nach der Konvention `.scratch/<bereich>/prototype/<thema>/clickdummy.html` zeigt das Studio automatisch als „nicht eingerichtet“; beim ersten Öffnen wird daraus ein Prototyp. Dev-URLs trägt der Nutzer von Hand ein. Der Explorer bietet an HTML-Dateien „Im Studio öffnen“.
- **Q8 Session des Prototyps:** Ein Prototyp ohne Session bekommt eine vorhandene zugeordnet (vorbelegt: die mit dem Ticket oder Feature des Bereichs verknüpfte Session) oder startet eine neue über den vorhandenen Dialog „Neue Session“ mit vorbelegtem Startauftrag, optional mit der Vorlage „Clickdummy“. Kein eigener Erstell-Assistent (UX-08 entfällt): „Prototyp erstellen“ ist der Start ohne Quelle, die Quelle folgt über die Erkennung aus Q7. Die Session lässt sich über das Menü des Prototyps wechseln. Eine Session kann zu mehreren Prototypen gehören, ein Prototyp hat genau eine.
- **Q9 Tab und Seitenleiste** (Agenten-Chat siehe N13): Die rechte Seitenleiste folgt dem aktiven Browser-Tab und zeigt die Session seines Prototyps. Ist die Session gerade als Feld offen, wird sie nicht verschoben; die Seitenleiste zeigt Name und „Im Feld öffnen“. Belegt der Nutzer die Seitenleiste von Hand anders, bleibt das bis zum nächsten Tabwechsel.
- **Q10 Zustellung** (Terminal-Weg; Chat-Weg siehe N1, N2, N5; Dateiname und Ort des Auftrags → S7, S8): Das Auftragspaket liegt als `.minimap/studio/handoffs/<id>.md`. Minimap tippt einen kurzen Verweis in die Eingabe des Terminals der Session und sendet ihn mit Enter („Bearbeite den Auftrag .minimap/studio/handoffs/ho-01.md“), wie der Nutzer; kein zweiter Prozess, keine Hook, keine Konfiguration. Session *frei*: sofort. Session *läuft* oder *braucht dich*: Auftrag steht als „Wartet“ und geht raus, sobald sie *frei* ist (Statuswörter nach `GLOSSARY.md`); „Zurückhalten“ bricht ab. Session beendet oder anderswo: „Fortsetzen und senden“ setzt sie nach den `nextAccess`-Regeln in der Seitenleiste fort und sendet dann.
- **Q11 Spalte** (Reiter „Aufträge“ und Schublade ersetzt durch N2, N6): Rückmeldungen und Aufträge stehen in einer einklappbaren Spalte der Browser-Ansicht zwischen Seite und rechter Seitenleiste, Reiter „Rückmeldungen (n)“ und „Aufträge (n)“. Unter etwa 1100 px wird sie eine Schublade.
- **Q12 Begriffe:** Studio, Prototyp, Rückmeldung (statt Annotation/Feedback), Auftrag (statt Handoff/Paket), Beleg (statt Evidenz), Prüftab, Freigabe; im Glossar. Englische Oberfläche: Studio, Prototype, Note, Request, Evidence, Check tab, Grant.
- **Q13 Clickdummy-Daten:** Rahmen (Ordner, Bereiche, Sessions, rechte Seitenleiste) aus diesem Repo; im Browser das fiktive Kundenportal aus v0.4. Stress-Datensatz: 40 Rückmeldungen, 8 Tabs.
- **Q14 Dateiformat** (ohne Session-IDs, N14; Vergleich über den Inhalt → S2; ohne Zustellstand → S5; Layout und IDs → S7): Je Rückmeldung eine Datei `.minimap/studio/notes/<id>.md` mit Frontmatter (Prototyp, Route, Viewport, Ziele, Status, Revision) und dem Kommentar als Text; je Auftrag `handoffs/<id>.md` mit eingefrorener Kopie der gesendeten Revisionen; Prototypen als JSON (Q7). SP-05 prüft nur noch gleichzeitige Änderungen und Worktrees.
- **Q15 Ergebnis** (Dateiweg bis N4; nur ein Schreiber je Auftragsdatei → S8, S10): Ohne Gateway schreibt der Agent sein Ergebnis in die Auftragsdatei unter `## Ergebnis`, je Rückmeldung Änderung, Dateien, Prüfung und offene Punkte (der Auftragstext bittet darum). Das Studio beobachtet die Datei: Mit Ergebnis wechselt die Rückmeldung auf „Zur Prüfung“, die Vorschau lädt neu. Erledigen und Wiederöffnen bleiben beim Nutzer. Angaben des Agenten heißen „Agentennotiz“; App-geprüfte Belege gibt es erst mit dem Prüftab.
- **Q16 Git:** `.minimap/studio/` wird eingecheckt; Aufnahmen liegen lokal (Q6). Minimap ändert `.gitignore` nicht und bietet nichts an.
- **Q17 Einstieg:** Reiter „Studio“ in der linken Seitenleiste: Prototypen der Umgebung mit Name, Quelle, Session, Zahl offener Rückmeldungen und „nicht eingerichtet“; Plus mit „Dev-URL hinzufügen“ und „Prototyp erstellen“. Klick öffnet den Prototyp als Tab der Browser-Ansicht. Weitere Einstiege: „Im Studio öffnen“ im Explorer und am Board an Tickets, deren Bereich einen Prototyp hat.
- **Q18 Neustart:** Offene Tabs (Prototyp, Route, Viewport) und ein offener Kommentar-Entwurf kommen je Umgebung aus den App-Daten zurück. Gastzustand (Cookies, Formulare), Auswahl und Freigaben nicht.
- **Q19 Prüftab-Weg** (Terminal-Weg nur beim ersten Start → S4; Bindung → S10): Startet oder setzt das Studio eine Session fort, bekommt sie für diesen Start einen lokalen MCP-Server über `--mcp-config <datei>`; globale und Projekt-Konfiguration bleiben unberührt. Die Freigabe erteilt der Nutzer in Minimap. SP-04 ist das Gate: Ohne grünes SP-04 entfällt Stufe 3.
- **Q20 Konzeptdetails** (Reanchoring-Schwellen → S3, S11): Was Q1–Q19 nicht ändern, gilt wie in v0.4: Viewport-Presets und eigene Größe, 1–8 Elementziele oder ein Bereich je Rückmeldung, höchstens 10 Revisionen je Auftrag, Kommentar 1–2.000 Zeichen, getrennte Zustände für Review, Ziel und Zustellung (G3), Startwerte der Reanchoring-Schwellen (kalibriert in SP-03), Sicherheitsregeln aus Abschnitt 9, Qualitätsziele Q-01–Q-08. Statt Erklärtexten (Fußzeile, Dialog) nur Beschriftungen und Statuswörter. Es entfallen UX-08 (Q8), Tableiste und Navigation eines eigenen Studio-Arbeitsbereichs (Q2) und der lokale Store mit Export (Q6/Q14). Die betroffenen Konzeptabschnitte tragen einen Hinweis „ersetzt durch Qn“.
- **Q21 Ticketschnitt:** Die Konzepttickets 01–20 sind neu geschnitten in 01–22 unter `issues/`; alle starten mit `needs-triage`, der Status steigt nach dem Clickdummy.
- **Q22 Clickdummy** (HTTPS → S1; Zustellstand in Dateien → S5): C01–C10 angepasst: C01 startet über den Reiter „Studio“ und „Prototyp erstellen“; C06/C07 zeigen das Tippen ins Terminal der Seitenleiste, „Wartet“ und „Zurückhalten“; neu C11 „Ergebnis aus der Auftragsdatei, Rückmeldung auf ‚Zur Prüfung‘“. Prüftab (C08) und HTTPS bleiben drin. Die rechte Seitenleiste ist eine Kopie aus PR 20, das Terminal darin simuliert.

## Entscheidungen Runde 2 (Recherche und nativer Agenten-Chat, 2026-12-11)

Grundlage: [research/README.md](research/README.md), Fragen aus [research/review-native-agents.md](research/review-native-agents.md) und [research/ux-review-clickdummy.md](research/ux-review-clickdummy.md); Konzept „Native Agenten-Sessions“ aus PR 20 (`.scratch/native-agent-sessions/`, Head `cd76dd7d`).

- **N1 Seitenleiste:** Die rechte Seitenleiste zeigt im Studio den nativen Agenten-Chat aus PR 20 als Ziel. Eine Terminal-Session bleibt zuordenbar und ist der Rückfall, solange Claude nativ (PR 20, Paket D) offen ist und die bevorzugte Session-Art `terminal` vorgibt. Zustellung in drei Tickets: Auftrag erstellen (17), Zustellung ins Terminal (17, wie Q10), Zustellung im Chat (23).
- **N2 Auftrag als Nachricht:** Im Chat ist der Auftrag eine Nachricht mit je einem Chip pro Rückmeldung, vor dem Senden einzeln entfernbar; die Anweisung steht im Composer. `handoffs/<id>.md` bleibt die Quelle; Aufnahmen gehen über die Auftragsdatei, nicht als Bildanhang (in PR 20 noch nicht enthalten). Der Dialog „Auftrag erstellen“ und der Reiter „Aufträge“ entfallen; bei einer Terminal-Session ersetzt eine Vorschau über der Liste den Dialog.
- **N3 Ergebnis am Ort:** Agentennotiz und „Erledigen“ stehen an der Rückmeldung neben der Seite. Der Chat zeigt nur den Lauf und sein Ende. „Erledigen“ ist kein Primärknopf.
- **N4 Strukturiertes Ergebnis** (→ S4, S10): Der Agent meldet sein Ergebnis über ein Minimap-eigenes MCP-Werkzeug `report_result` je Rückmeldung, mit Prüfung als Wort: „im Prüftab geprüft“, „nicht geprüft“. Bis Spike 06 je Anbieter grün ist, gilt der Dateiweg `## Ergebnis` (Q15). Ticket 24.
- **N5 Senden während eines Laufs** (Journal lokal → S5): Eine Studio-Warteschlange im Hauptprozess hält höchstens einen Auftrag je Session: „Wartet“, „Zurückhalten“; kein Steuern. Nach einem Neustart steht ein wartender Auftrag auf „Zurückgehalten“ und wird nie automatisch gesendet.
- **N6 Layout:** Im Studio ist die linke Seitenleiste eingeklappt (Reiter bleibt erreichbar). Bei 1280 px: Seite etwa 600, Rückmeldungen 300, Chat 380 px. Bei 1030 px: Seite und eine rechte Leiste (380 px) mit den Reitern „Chat“ und „Rückmeldungen (n)“; die Seite wird nie verdeckt. Ersetzt die Schublade aus Q11.
- **N7 Farben:** „Zur Prüfung“, „mehrdeutig“, „Wartet“ und der Tab „Prüftab“ nutzen Akzent- oder Neutralfarbe mit Wort. Amber und Blau bleiben dem Session-Status vorbehalten (`DESIGN.md`, Colour Is State).
- **N8 Begriffe gegenüber PR 20:** Das Studio behält „Freigabe“ und „Auftrag“. Vorschlag an PR 20: „Erlaubnis“ für Aktionen und Profil, „Lauf“ für den Benutzerauftrag; die rechte Seitenleiste in ihrer Mindestbreite wird Abnahmepunkt von Paket E.

Runde 2 des Grillings ([25](issues/25-grilling-runde-2.md)):

- **N9 Session-Art beim Start:** Neue Sessions aus dem Studio („Prototyp erstellen“, „Neue Session …“) folgen der bevorzugten Session-Art aus den Einstellungen; im Dialog für den einzelnen Start änderbar. Keine eigene Studio-Einstellung.
- **N10 „Zugestellt“:** Bei Agenten-Sessions der vom Anbieter angenommene Lauf, bei Terminal-Sessions „gesendet“ nach Enter. Verbindungsverlust vor der Annahme zeigt „Unklar“, ohne automatische Wiederholung.
- **N11 „Zur Prüfung“** („Zugewiesen“ aus dem Journal → S5): Nach jedem erfolgreichen Lauf gehen die Rückmeldungen des Auftrags auf „Zur Prüfung“, ohne Ergebnis mit „Keine Agentennotiz“. Ein Lauf, der *unterbrochen* oder *unbekannt* endet, lässt sie auf „Zugewiesen“ und zeigt den Ausgang.
- **N12 Profil:** Ein Auftrag braucht das Profil „Mit Freigabe“ (in PR 20 vorgeschlagen: „Mit Erlaubnis“). Bei „Nur lesen“ zeigt die Vorschau das Profil als Wort und „Senden“ ist aus. Minimap erteilt keine Vorab-Erlaubnis für die Auftragsdatei.
- **N13 Seitenleiste und Feld:** Ein Agenten-Chat darf zugleich in der Seitenleiste und in einem Feld stehen, mit einem Entwurf je Session. „Im Feld öffnen“ gibt es nur für Terminal-Sessions (Q9).
- **N14 Zuordnung lokal** (korrigiert → S5): Die Zuordnung Prototyp → Session liegt lokal in den App-Daten je Umgebung. Prototyp-JSON und Auftragsdatei enthalten keine Session-, Lauf- oder Konto-IDs (ändert Q7, Q14).
- **N15 Fähigkeiten und Reihenfolge** (Antigravity ohne MCP → S4): Die Fähigkeiten des Anbieters steuern die Aktionen: ohne Fortsetzen „Neue Session …“ statt „Fortsetzen und senden“, ohne MCP kein Prüftab für diesen Anbieter; Gründe als Wort. Gebaut wird zuerst der Terminal-Weg mit den übrigen Studio-Tickets, dann nativ mit Codex nach PR 20 B, E, F, dann Google (C), dann Claude (D).

Betroffen: Q7 und Q14 (Session-Bezug lokal, N14), Q9 (N13), Q10 (Terminal-Weg bleibt, Chat-Weg kommt hinzu), Q11 (Reiter „Aufträge“ und Schublade ersetzt durch N2/N6), Q15 (Dateiweg bis N4), Q22 (Clickdummy Runde 2).

## Entscheidungen Runde 3 (Spikes, 2026-12-12)

Grundlage: die Berichte der Spikes 03–07 unter [research/spikes/](research/spikes/) und [ADR 0020](../../docs/adr/0020-design-studio-zeigt-seiten-in-einer-webcontentsview-mit-cdp.md). Gemessen ist nur unter Windows 11; macOS, Linux und das gepackte Paket misst Ticket [22](issues/22-sicherheits-und-plattform-gate.md) nach.

Vom Nutzer entschieden:

- **S1 HTTPS:** Externes HTTPS bleibt aus. Ticket [21](issues/21-externes-https.md) ist geparkt, bis ein Egress-Proxy im Hauptprozess (selbst auflösen, jede Adresse prüfen, zur geprüften Adresse verbinden) einen eigenen Spike oder ein eigenes Ticket bekommt und auch unter macOS und Linux besteht. Projekt-HTML und lokale Dev-URL werden gebaut, mit den Bedingungen aus Spike 04 (S9). ([04](research/spikes/04-quellen-isolation.md))
- **S2 Ablage schreiben:** Das Studio schreibt mit dem heutigen `update` des Datei-Ports und `expect` auf den Inhalts-Hash (SHA-256, `version`); nur der Hauptprozess schreibt. Der Entwurf übersteht jede Ablehnung; Konfliktanzeige wie C10, dazu „Inzwischen gelöscht“. Die Lücke beim externen Editor (Fenster von 2–4 ms, etwa 1 : 7.500 je Schreibvorgang) ist vorerst angenommen; `claimReplace` für alle Aufrufer des Ports ist [kern-und-ports/09](../kern-und-ports/issues/09-claim-replace-im-datei-port.md). ([07](research/spikes/07-ablage-studio.md))
- **S3 Anker:** Schwellen automatisch ≥ 90, Abstand zum Zweiten ≥ 30, Vorschlag ≥ 45, Gewichte wie Konzept §7 (80 / 25 / 20 / 15 / 5), dazu zwei Pflichtregeln: Namenswiderspruch (der Schlüssel zählt nur 40, nie automatisch) und −40 für einen Kandidaten mit anderem Schlüssel. Ein Element ohne Projektschlüssel (`data-testid`) wird nie automatisch wiedergefunden, nur vorgeschlagen. ([05](research/spikes/05-anker-korpus.md))
- **S4 Stufe 3 und `report_result`** (aus Spike 06, ohne Rückfrage): gebaut für Claude (Terminal und nativ) und Codex. Antigravity entfällt bis zu einer Live-Prüfung mit `agy acp`; bis dahin Dateiweg (Q15). Terminal-Sessions bekommen die MCP-Konfiguration bei ihrem ersten Start unter einem festen Pfad je Session in den App-Daten; vor jedem Wecken tauscht Minimap nur das Token, Fortsetzen geht ohne Flags (mit Flags entstünde eine Kopie). `report_result` gibt es damit nur für Terminal-Sessions, die das Studio gestartet hat. ([06](research/spikes/06-mcp-config.md))
- **S5 Zustellstand lokal** (Korrektur zu N14 aus Spike 07): Zustellstände wie „Wartet“, „Zurückgehalten“, „verworfen“ und der Review-Zustand „Zugewiesen“ sind lokale App-Daten (Zustelljournal je Auftrag), nie in eingecheckten Auftrags- oder Rückmeldungsdateien. `review` in der Datei kennt nur `open`, `in-review`, `resolved`. Der Clickdummy weicht hier ab. ([07](research/spikes/07-ablage-studio.md))

Ergebnisse ohne eigene Rückfrage, die den Bau ändern:

- **S6 Engine:** `WebContentsView` je Tab mit CDP nach ADR 0020; Port `BrowserHost` mit geschlossenen Gründen und Dokumentgeneration (`documentEpoch`) wie im Adaptervertrag aus Spike 03. Eigene HTML-Flächen der App über der Seite zeigen eine eingefrorene Aufnahme; Abbau in fester Reihenfolge, das Fenster nimmt seine Gäste nicht mit. ([03](research/spikes/03-webcontentsview-cdp.md))
- **S7 Ablage-Layout:** eine Datei je Datensatz: `prototypes/pr-<id>.json`, `notes/an-<id>.md`, `handoffs/ho-<id>.md`; IDs aus Zeit und Zufall (10 + 8 Zeichen Crockford-Base32), nie Zähler; Anzeigenummern beim Lesen abgeleitet. Die Revision ist nur Bezeichnung. Neuere `schema_version` wird nur gelesen. Beispiele unter `fixtures/design-studio/studio/`. ([07](research/spikes/07-ablage-studio.md))
- **S8 Worktrees:** Es zählt nur die `.minimap/studio/` des Ordners, den das Fenster zeigt; Kopien in Worktrees liest das Studio nicht. Ein Auftrag entsteht genau einmal im Arbeitsordner der empfangenden Session und wird über seine ID gefunden; danach schreibt nur einer hinein (Agent auf dem Dateiweg oder Hauptprozess über `report_result`). ([07](research/spikes/07-ablage-studio.md))
- **S9 Quellpolicy:** eine flüchtige Gast-Session je registrierter Quelle (Prüftab eigene), mit Rechte-, Geräte-, Download- und Pop-up-Haken an dieser Partition, Netz- und Navigationshaken, Ausnahme vom Schutz `guardEveryPage`, einem Proxy im Hauptprozess, der alles abweist (Dev-URL: nur ihre Herkunft direkt), und WebRTC-Richtlinie `disable_non_proxied_udp`. ([04](research/spikes/04-quellen-isolation.md))
- **S10 Bindung des Studio-Werkzeugs:** Identität (Token je Start, einmal über eine lokale Pipe eingelöst, die Verbindung ist die Autorität) getrennt von der Prüftab-Freigabe (Umfang, höchstens 15 Minuten, erneuerbar). `report_result` braucht nur die Identität; der MCP-Prozess schreibt nie selbst, sondern meldet an den Hauptprozess. Gründe aus geschlossener Menge. ([06](research/spikes/06-mcp-config.md), [07](research/spikes/07-ablage-studio.md))
- **S11 Anker-Regeln aus dem Korpus:** zusätzlich zu S3 werden doppelte und artfremde Schlüssel nie automatisch; zwei automatische Treffer auf demselben Element werden beide mehrdeutig; der −40-Abzug gilt nur bei intaktem Schema (≥ 50 % der aufgenommenen Schlüssel vorhanden). Der Anker speichert die Schlüsselliste der Seite (höchstens 200) und die Schlüssel der Vorfahren; geschlossene Shadow Roots und Canvas ergeben `unsupported`. ([05](research/spikes/05-anker-korpus.md))
- **S12 Dateiquelle im Worktree:** Eine Dateiquelle wird gegen den Arbeitsordner der zugeordneten Session aufgelöst, damit die Vorschau die Änderungen des Agenten zeigt; ohne Session gegen den Ordner des Fensters. Die Ablage bleibt nach S8 im Ordner des Fensters.
- **S13 Verborgenes Ziel:** Ein Ziel, das noch existiert, aber im aktuellen Viewport nicht sichtbar ist (`display: none`), gilt als gefunden; die Zielzeile zeigt „verborgen“, ein Marker erscheint erst, wenn das Element sichtbar ist.
- **S14 Tabs:** höchstens 8 Browser-Tabs je Fenster (wie im abgenommenen Clickdummy); ein neunter ergibt `limit`.
- **S15 Zwischenablage:** Die Lücke `document.execCommand('copy')` (nur Schreiben, nur nach Nutzergeste) wird für Projekt-HTML und Dev-URL hingenommen und im Gate (Ticket 22) als bekannte Lücke geführt.
- **S16 Debugger ab dem ersten Laden:** Der Adapter hängt den Debugger beim ersten Laden an, weil die Abfangregeln aus Ticket 11 (Dateiauswahl, JS-Dialoge) ihn von Anfang an brauchen; der Weg der skalierten Vorschau (Ticket 12) wird beim Bau gewählt und begründet.

Betroffen: Q3 und Q22 (S1, S4), Q4 (S6), Q6, Q7, Q10 und Q14 (S2, S5, S7, S8; `ho-01.md` in Q10 ist nur noch ein Beispiel), Q15 (S8, S10), Q19 (S4, S10), Q20 (S3, S11), N4 und N15 (S4), N5, N11 und N14 (S5), Q8/Q17 Dateiquelle (S12), Q20 Tabzahl und Schwellen (S13, S14).

## Tickets

[issues/](issues/)

## Clickdummy

Runde 2 am 2026-12-11 abgenommen ([Clickdummy](prototype/design-studio/clickdummy.html), [README](prototype/design-studio/README.md)). Er zeigt Q1–Q22 und N1–N15; bei 700 px liegt die rechte Leiste über der Seite.


[Ticket 61](../agents-actors-and-personas/issues/61-research-zum-flow.md) erprobt die Übergabe vom laufenden Interview über die Research zum spielbaren User Flow im gemeinsamen Clickdummy. [Ticket 62](../agents-actors-and-personas/issues/62-elementfeedback.md) führt diesen Weg mit Kommentaren direkt am Prototyp, gemeinsamem Änderungsvorschlag und Freigabe der nächsten Version fort.


[Ticket 63](../agents-actors-and-personas/issues/63-index-und-verwaltung.md) beschreibt den Schnellzugriff und die [gemeinsamen Index- und CRUD-Komponenten](../agents-actors-and-personas/specs/index-und-verwaltung.md).


[Ticket 64](../agents-actors-and-personas/issues/64-feature-arbeitsflaeche.md) verbindet Research, User Flows und Prototypen mit einem getrennten Feature-Chat. [Feature öffnen](prototype/produktstudio-gesamt/clickdummy.html?bestand=gross#feature=F-04)


[Ticket 65](../agents-actors-and-personas/issues/65-user-flow-ansichten.md) ergänzt den Weg über [Whiteboard und interaktive User Flows](prototype/produktstudio-gesamt/README.md#whiteboard-und-user-flows).
