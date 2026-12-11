---
title: "Minimap Design Studio"
description: "Weboberflächen in Minimap öffnen, visuell kommentieren und mit Agenten im Projekt gezielt überarbeiten."
---

# Minimap Design Studio

**In-App Browser & Agentic Design Studio · Konzept und Software-Design · Entwurf v0.4 · 11. Dezember 2026**

Übernommen am 11. Dezember 2026 in den Bereich `.scratch/design-studio/` (Einstieg: [`../spec.md`](../spec.md)). Die Ticketentwürfe in Abschnitt 11 werden erst nach dem Grilling als Dateien unter `issues/` angelegt.

**Stand v0.4.** Die UX-Spezifikation und die Clickdummy-Abnahme übernehmen das Ergebnis des UI/UX-Reviews. Die zugehörige [eigenständige HTML-Datei](../prototype/design-studio/clickdummy-v0.4.html) startet ohne Server oder Internetverbindung. Über „Szenario“ sind C01–C10 direkt erreichbar.

**Leseschlüssel.** **Bestand** bezeichnet an PR 20 nachgelesene Fakten. **Quelle** bezeichnet anhand der verlinkten Primärquelle überprüfte Aussagen. **Entwurf** gilt für alle Soll-Aussagen, UX-Texte, Datenmodelle, Ticketvorschläge und Zielwerte. **Offen** bezeichnet Annahmen, die vor einer davon abhängigen Entscheidung geprüft werden müssen. **Mock** kennzeichnet fiktive Daten und simuliertes Verhalten.

## Inhalt

1. [Produktziel und MVP](#1-produktziel-und-mvp)
2. [PR-20-Bestand und Recherche](#2-pr-20-bestand-und-recherche)
3. [Anforderungen und Geschäftsregeln](#3-anforderungen-und-geschäftsregeln)
4. [UX-Sitemap, Screens und Komponenten](#4-ux-sitemap-screens-und-komponenten)
5. [Clickdummy und Mock-Daten](#5-clickdummy-und-mock-daten)
6. [Software-Architektur](#6-software-architektur)
7. [Browser-Engine und Reanchoring](#7-browser-engine-und-reanchoring)
8. [Agent-Session-Handoff und Gateway](#8-agent-session-handoff-und-gateway)
9. [Sicherheitsmodell und Persistenz](#9-sicherheitsmodell-und-persistenz)
10. [Qualitätsanforderungen, Tests und Abnahme](#10-qualitätsanforderungen-tests-und-abnahme)
11. [Roadmap und Tickets](#11-roadmap-und-tickets)
12. [ADR-Kandidaten, Spikes und Quellen](#12-adr-kandidaten-spikes-und-quellen)

## 1. Produktziel und MVP

> **Ersetzt durch** Q3 (MVP-Schnitt in Stufen), Q8 (kein Erstell-Assistent) in [`../spec.md`](../spec.md).

Der Nutzer öffnet einen Clickdummy oder Entwicklungsstand in seiner Minimap-Umgebung, zeigt auf konkrete Stellen, sammelt Feedback und übergibt einen überprüfbaren Auftrag an eine Session. Sobald eine neue Fassung vorliegt, kann er dieselben Stellen wiederfinden, das Ergebnis prüfen und Rückmeldungen erledigen oder erneut bearbeiten. Die kleinste vollständige Schleife besteht aus Öffnen, Markieren, Beschreiben, Senden und Ergebnisprüfung.

| Rolle | Aufgabe | Akzeptierter Nutzen |
|---|---|---|
| Product Owner, Requirements Engineer | Idee oder Spezifikation im Clickdummy testen | Ein konkreter Ablauf und ein gewünschtes Ergebnis lassen sich ohne DOM-Kenntnisse beschreiben. |
| UX/UI-Designer | Einzelne Elemente und ihre Beziehungen erklären | Eine Rückmeldung kann mehrere Elemente oder einen visuellen Bereich mit nachvollziehbarem Kontext adressieren. |
| Entwickler oder Coding Agent | Den richtigen Projektstand finden und Änderungen verifizieren | Auftrag benennt Route, Viewport, Ziel, erwartetes Verhalten und bei Freigabe relevante Evidenz. |
| Reviewer | Über eine Änderung entscheiden | Auftrag, übergebener Stand und neues Ergebnis sind unterscheidbar. Erledigung ist eine bewusste Nutzeraktion. |

| Ausbaustufe | Enthalten |
|---|---|
| Clickdummy | Vollständige Navigation und Review-Schleife am fiktiven Kundenportal. Simulierte Ankerauflösung, Session-Zustellung, Browserfreigabe, Neustart und Fehler. |
| MVP-Kern | Studio pro Umgebung, Tabs, offline ausgelieferte Einzel-HTML-Datei, freigegebene lokale Dev-URL. Nach bestandener Sicherheitsprüfung öffnet der Nutzer auch externe HTTPS-Seiten zur Ansicht und Annotation. Viewports, Mehrfach-/Bereichsauswahl, persistentes Feedback, Vorschau und Übergabe an eine geeignete Session oder neue Session, manuelles Review. |
| MVP-Agentenpfad | Der Agent erhält nur auf gesonderte Freigabe einen begrenzten, isolierten Prüftab für eigene Projektprototypen. Er kann dort freigegebene Ansichten öffnen, definierte Testinteraktionen ausführen und Evidenz zurückgeben. Die Produktfreigabe setzt erfolgreiche Transport-, Isolations- und Widerrufstests voraus. |
| P1 | Worktree-Verknüpfung im Studio und Side-by-Side-Vergleich, optionale Quellcodezuordnung, frei gezeichnete Marker, Style-Inspektor, Agenten-Rückfragen am Feedback, Workflow-Ticket-Verknüpfung, DevTools/Diagnostik, Lesezeichen. |
| P2 | Gemeinsames Review, Remote-Dev-Server, responsive Emulation einschließlich Touch/DPR, weitergehende Browserprofile und Exportformate. |

**Entwurfsentscheidungen gegenüber dem Ausgangskonzept.** Die Live-Freigabe geht an einen eigenen Prüftab mit eigenem Speicher. Vorhandene Browseranmeldungen bleiben lokal beim Nutzer. Der MVP startet Prototyp-Erstellung über die vorhandene Session-Auswahl und registriert ein Ergebnis bewusst per Datei oder URL. Er startet keine Projektbefehle allein beim Öffnen, erkennt fertige URLs nicht automatisch und baut keinen generischen Vorlageneditor. Eine Arbeitssession kann nach Minimap-Regeln in einem Worktree liegen. Zuordnung, Vergleich und automatisches Routing zwischen mehreren Studio-Varianten folgen in P1.

| Ausgangsentwurf v0.1 | Entscheidung im vorliegenden Entwurf |
|---|---|
| Markdown als führende Ablage für Prototypen, Annotationen, Pakete und Designstände | Prototypen und Spezifikationen bleiben Projektdateien. Für Feedback sind lokale Arbeitsdaten und ein gezielter Markdown-Export der MVP-Vorschlag. Projekt-Markdown als führende Ablage bleibt eine Option in ADR-B05 und SP-05. |
| Interaktionsstufen für einen geteilten Browser-Tab | Der Nutzer gibt einen isolierten Prüftab frei. Der Dialog unterscheidet „Nur beobachten“ und „Lesen und testen“. Prüfroute und freigegebene Interaktionen sind durch das Projektprofil bestimmt. |
| MCP und CLI als gleichrangige Agentenpfade | Statische Session-Übergabe bildet die Basis. SP-04 entscheidet über den ersten Prozessadapter. Beide Transportformen können denselben Dienst nutzen. |
| Ein Lifecycle von „Entwurf“ bis „Akzeptiert“ | UI bildet Review, Zustellung und Ankerzustand getrennt ab. Rückfragen und begründetes Verwerfen werden für P1 beschrieben. |
| Designstände und Zuordnung zu Anforderungen | MVP speichert Aufnahmebezug und optionale Spezifikationsreferenz. Baselines, Varianten und Verknüpfungen zu einzelnen Abnahmekriterien folgen in P1. |

**Erfolg im Pilot.** Entwurfsziele für fünf interne Teams über zwei Wochen: Vier von fünf Erstnutzern senden in höchstens drei Minuten eine erste Rückmeldung an eine passende Session. In mindestens acht von zehn Review-Fällen kann ein zweiter Nutzer die beabsichtigte Änderung anhand des übergebenen Kontexts ohne Rückfrage lokalisieren. Zusätzlich Fehllokalisierungen und abgebrochene Sendungen getrennt zählen. Messung in beobachteten Tests und anhand lokaler Ereigniszähler ohne URL oder Kommentartext.

## 2. PR-20-Bestand und Recherche

**Bestand.** Eingesehen wurde der offene Draft [PR 20](https://github.com/MichaelKayos/Minimap/pull/20) mit Head `fe279dcd040ddee2306b7a9b4fe24363b1cad944` und Base `bfbe8fafd6983912fff38afdfd27337321f3d005`. Die folgenden Links verweisen auf tatsächlich gelesene Dateien im Head-Tree. Eine Datei im Head-Tree kann bereits im Basestand vorhanden sein. Das Konzept stützt sich auf statische Prüfung, Spezifikationslektüre und öffentliche Dokumentation.

| Bestand im geprüften Head | Konsequenz für das Studio | Beleg |
|---|---|---|
| Electron `45.7.0`, Valibot `1.6.0`, Playwright Test `1.65.2`, Vue-Renderer. | Desktop-Engine mit der gepinnten Version testen. Reine Studio-Ansicht zusätzlich im Web über Fake-Transport entwickelbar. | [package.json][pr-package] |
| `compose` verbindet abstrahierte Host-Teile, Fensterbereiche, Terminal-Lebenszyklus und Inbox. Die Architektur regelt Importe, öffentliche Einstiegspunkte, Tests und Ergebnisse mit geschlossenen Gründen. | Studio über einen Funktionsbereich und Host-Ports anbinden. Lebensdauer an den Fensterbereich koppeln. | [Architektur][pr-arch], [compose.ts][pr-compose], [Projektregeln][pr-rules] |
| App-Fenster nutzt eigenes App-Protokoll und Preload. IPC nimmt Anfragen des zugelassenen Hauptrahmens an, Eingaben werden im Router validiert. Der gemeinsame Vertrag erzeugt typisierte Clients. | Neues Gast-WebContents ohne App-Preload. Neue Studio-Aufrufe nur am vorhandenen typisierten Rand. Eingangsvalidierung und Scope-Prüfung ergänzen sich. | [windows.ts][pr-windows], [Preload][pr-preload], [sender.ts][pr-sender], [router.ts][pr-router], [Vertragsregeln][pr-contract] |
| Freigegebene HTML-Vorschau-Spezifikation vom 4.12. sieht einen abgeschotteten iframe mit eigenem Protokoll und ohne Netz, Nachbardateien oder Entwicklerwerkzeuge vor. Sie begründet die Ablehnung einer nativen View mit Überlagerungen und Layoutaufwand. Der eingesehene Preview-Router zeigt die bestehende Vorschau-Schnittstelle. | „Im Studio öffnen“ ist ein eigener Einstieg vom Explorer. Die native View muss die im Vorschaudokument benannten Dialog-, Fokus- und Layoutprobleme im Spike lösen. Die freigegebene Spezifikation belegt die Entscheidung für die Dateivorschau. | [HTML-Vorschau-Spezifikation][pr-html], [Preview-Route][pr-preview] |
| Funktionaler HTML-Clickdummy für den Session-Baum liegt unter `.scratch/sessions/prototype/session-baum/index.html`. Projektkonfiguration und Tracker greifen auf `.minimap/workflow.json`, Feature-Specs und Markdown-Tickets zurück. | Eigenständige HTML-Datei als umsetzbares Clickdummy-Format. Studio-Tickets können später denselben Tracker nutzen. | [Session-Baum-Clickdummy][pr-dummy], [Workflow-Konfiguration][pr-workflow], [Issue-Tracker][pr-issues] |
| `startNewSession` bindet Startprompt, `cwd`, optionalen Worktree und Startreservierung ein. Session-Regeln verlangen maximal einen schreibenden Prozess. Der Provider-Port unterscheidet Sessions von Turns. Inbox hat eigene Thread-/Delivery-Routen und kennt die Nachrichtenart `handoff`. | Vorhandenen Session-Dialog und Reservierung verwenden. Ob eine konkrete laufende oder gestoppte Session automatisiert sicher adressiert werden kann, ist pro Pfad zu belegen. | [Session-Regeln][pr-session-rules], [Session-Start][pr-start], [AgentProvider][pr-provider], [Inbox-Route][pr-inbox], [Chat-Writes][pr-chat] |
| Port-/Adapter-Muster für Datei-Updates, Chokidar-Watcher, App-Daten und strikte Pfadtypen. Playwright-Konfiguration trennt Fake-, Real- und Sprachstufen. | Vorhandenen Watcher und projektbezogene Pfadregeln anwenden. Web-/Fake-Tests und native Electron-Tests gezielt aufteilen. | [Architektur][pr-arch], [Watcher][pr-watcher], [E2E-Konfiguration][pr-e2e] |

### Produktreferenzen

Die Matrix fasst dokumentierte Fähigkeiten zum Abrufdatum zusammen. Spalten und Einträge sind auf den Minimap-Entwurf zugeschnitten. „Offen“ bezeichnet Aspekte, für die die jeweilige Quelle hier keine ausreichende Aussage liefert.

| Referenz | Browser oder Preview | Auswahl und Übergabe | Übertragbare Gestaltung |
|---|---|---|---|
| Cursor Design Mode | Cursor-Browser mit laufender App | Einzel- und Mehrfachreferenzen, Zeichnungen über eingefrorenem Frame, Sprachbeschreibung. Der Visual Editor dokumentiert außerdem Drag-and-drop und visuelle Style-Regler. | Mehrfachauswahl mit einem gemeinsamen Änderungswunsch. Für den Bereich die tatsächlich gesehene Fassung konservieren. [Design Mode][web-cursor], [Visual Editor][web-cursor-editor] |
| VS Code Integrated Browser | Eingebetteter Browser mit Browser-Tools, per Bestätigung teilbare Seite und separat gespeicherte Agentenseiten | Elemente, Screenshots und Konsolenlogs in den Chat übernehmen. Teilfreigabe sichtbar und widerrufbar. | Statischen Kontext und Live-Zugriff als getrennte Aktionen zeigen. [VS Code][web-vscode] |
| stagewise | Desktop-IDE mit Browser-Engine, verbundenen Ordnern und Agenten | DOM-Elemente als Agentenkontext | Workspace, laufende App und Agenten nebeneinander zugänglich machen. Lizenz des geprüften öffentlichen Repositorys AGPL-3.0. [Produktdokumentation][web-stagewise], [Repository][web-stagewise-repo] |
| Agentation | Toolbar in der Ziel-App | Element-, Text-, Mehrfach- und Bereichsmarkierung, strukturierte Markdown-Ausgabe und MCP-Rückkanal | Annotation als langlebiges Objekt und strukturierten Übergabeinhalt modellieren. [Annotation Modes][web-agentation], [MCP][web-agentation-mcp] |
| Lovable Visual Edits | Preview des eigenen Build- und Dev-Server-Systems | Hersteller beschreibt stabile JSX-IDs per eigenem Vite-Plugin | Projektseitige Quellcodezuordnung als optionaler P1-Spike hinter einem Port. [Technischer Artikel][web-lovable] |
| Replit Element Selector | Auswahl in der App-Vorschau | Element anklicken und Änderungswunsch beschreiben | Kommentieren direkt nach der Auswahl ermöglichen und technische Details einklappen. [Replit][web-replit] |
| Playwright MCP | Semantische Browserinteraktion auf Basis von Accessibility-Snapshots | Referenz für strukturierte Bedienung im Test | Kurzlebige semantische Referenzen für eigene Prüfseiten. Playwright als Testwerkzeug verwenden. [Playwright MCP][web-pwmcp] |
| Chrome DevTools MCP | Inspektion eines Chrome-Browsers, unter anderem Konsole, Screenshots und Performance | Technische Referenz für Fähigkeiten eines Browser-Adapters | Diagnosefunktionen und freigegebene Studio-Funktionen unterschiedlich zuschneiden. Electron-Kompatibilität aus eigenem Spike ableiten. [Chrome DevTools MCP][web-cdmcp] |

**Produktpositionierung im Entwurf.** Minimap verbindet eine Vorschau im Projekt mit einem wiederauffindbaren Feedbackbestand und einem Review, das an die Empfängersession gebunden bleibt. Für den MVP zählen die Zuverlässigkeit dieser Kette und die Herkunft sichtbarer Evidenz. Die Spezifikation übernimmt aus dem früheren Chat nur belegbare Fremdprodukt-Aussagen. Funktionsumfang und Architektur von Minimap werden als Vorschlag gekennzeichnet.

## 3. Anforderungen und Geschäftsregeln

P0 ist der MVP, P1/P2 sind Ausbau. In der Spalte „Abnahme“ steht jeweils eine beobachtbare Wirkung. Die Ticketnummern sind Arbeits-IDs.

| ID | P | Anforderung und Abnahme | Tickets |
|---|---|---|---|
| BR-01 | P0 | Einzelne Projekt-HTML aus dem Explorer oder über die Dateiauswahl öffnen. Eingebettete Styles und Skripte laufen, Dateizugriff bleibt auf die gewählte Quelle begrenzt. | 05, 06 |
| BR-02 | P0 | Registrierten lokalen Dev-Server öffnen. Bei gestopptem Server erscheint „Dev-Server nicht erreichbar“ mit „Erneut versuchen“. | 05, 06 |
| BR-03 | P0* | Externe HTTPS-Site manuell öffnen und kommentieren. Gastrechte, Netzgrenzen und sichere Weiterleitungen passieren den Sicherheits-Gate aus Abschnitt 9. | 06, 16 |
| BR-04/05 | P0 | Tabs öffnen, wechseln, schließen; Zurück, Vorwärts, Neu laden und Ladeabbruch funktionieren für den aktiven Tab. Tabs behalten eigenen Verlauf. | 04, 05 |
| BR-06 | P0 | Offline-HTML lädt nach Änderung automatisch neu; während Entwurf oder Bereichsauswahl erscheint „Neue Version verfügbar“. Dev-Server steuert HMR. | 07 |
| BR-07/08 | P0 | Desktop/Tablet/Mobil sowie eigene Größe. Wechsel in den Explorer und zurück erhält den geöffneten Zustand derselben Umgebung. | 04, 05, 07 |
| AN-01–03 | P0 | Hover hebt hervor, Einzel- und Mehrfachmarkierung feuern keine normalen Seitenaktionen. Tastaturpfad über Elementliste. | 08 |
| AN-04/05 | P0 | Rolle, Name und ausgewählte Layoutdaten erfassen. Rechteckiger Screenshot-Ausschnitt und optionales Viewportbild, jeweils mit Größe und Erfassungszeitpunkt. | 08, 09 |
| AN-06/07 | P0 | Kommentare anlegen, bearbeiten, löschen, filtern und als geprüft markieren. Neustart stellt gespeicherte Rückmeldungen wieder her. | 10 |
| AN-08 | P0 | Nach Reload oder DOM-Umbau erscheinen Treffer, Vorschlag oder „Ziel fehlt“. Manuelle Neuzuordnung erzeugt eine neue Revision. | 11 |
| AG-01–03 | P0 | Geeignete Session wählen oder neu starten. Mehrere markierte Rückmeldungen bilden ein vor Versand lesbares Paket. | 12, 13 |
| AG-04–08 | P0* | Prüftab ausdrücklich freigeben, beobachten und widerrufen. Auf eigenen freigegebenen Prüfinhalten kann der Agent Ansichten öffnen, semantisch lesen, definierte Interaktionen testen, Status prüfen und Belege erzeugen. | 14–16 |
| RV-01 | P0 | Ergebnis und Evidenz sind am Auftrag sichtbar. Nutzer kann die zugehörigen Rückmeldungen einzeln erledigen oder erneut öffnen. | 15 |
| PM-01–03 | P0 | Benannter Prototyp mit Datei oder URL und optionaler Spezifikationsreferenz. „Prototyp erstellen“ führt in den vorhandenen Session-Dialog mit einem Startauftrag. | 04, 06, 13 |
| EX-01 | P1 | Freihand-Markierung, visueller Vergleich, Quellcodezuordnung, Styles, Ticketverknüpfung und Agenten-Rückfragen sind eigene Ausbauschritte. | 18–20 |
| PM-04–06, RV-03 | P1 | Benannte Design-Baseline mit Revision, Prototyp, Worktree und Viewport festhalten. Zwei Varianten mit passender Viewportgröße anhand von Vorher/Nachher-Belegen vergleichen. | 18 |
| AG-09/10, RV-04/05 | P1 | Rückfragen und vom Agenten eingereichte Vorschläge als solche anzeigen. Feedback führt zu einem Workflow-Ticket oder verknüpft bestehende Anforderungen und Abnahmekriterien. | 20 |
| RV-06 | P2 | Ein Design- und Testreport stellt Review-Status, Prüfungen, Belege und offene Punkte zu einem Designstand gemeinsam dar. | Nach 18–20 |

\* Freigabepflichtige MVP-Funktion. Die isolierte Projektvorschau und der statische Handoff bilden den Kern für eine frühe interne Pilotierung.

- **G1 · Kontext.** Umgebung und Fensterbereich stammen aus dem authentifizierten App-Kontext. Prototyp- und Feedback-IDs allein erlauben keinen Zugriff. Ein Wechsel der Umgebung beendet die laufenden Rechte; Titel, URLs und Browserdaten gehen dabei nicht in die nächste Umgebung über.
- **G2 · Aktion.** „Durchsuchen“, „Elemente markieren“ und „Bereich markieren“ schließen sich aus. Moduswechsel, Navigation oder Größenwechsel während einer offenen Auswahl verlangen erst Speichern oder Verwerfen. Der Detailkommentar bleibt bei einem erzwungenen Wechsel als wiederherstellbarer Entwurf mit altem Kontext erhalten.
- **G3 · Status.** `reviewStatus`, `anchorStatus` und `handoffStatus` sind selbstständige Zustände. Ein gesendeter Kommentar kann gleichzeitig offen sein und ein fehlendes Ziel haben. Ein Agentenergebnis stellt Feedback zur Prüfung. Erledigen und Wiederöffnen gehören dem Nutzer.
- **G4 · Auswahl.** Eine Annotation hat genau einen Kommentar und entweder 1–8 Elementanker oder einen markierten Bereich. Ein Handoff fasst maximal 10 Revisionen derselben Umgebung zusammen. Eingaben außerhalb der Grenzen führen zu konkreten Hinweisen am Feld.
- **G5 · Reproduzierbarkeit.** Jede Annotation bezeichnet den Aufnahmezustand. Beim Neuzuordnen entsteht eine neue Revision, ein bereits versendetes Paket behält die ursprüngliche Fassung. Der Handoff-Dialog zeigt, welche Inhalte und Belege übermittelt werden.
- **G6 · Nebenläufigkeit.** Speicherung vergleicht Revisionen. Wiederholte Sendungen verwenden denselben Schlüssel. Nutzer und Agent können unterschiedliche Tabs verwenden. Innerhalb des Prüftabs gibt es höchstens eine aktive Browseroperation und bei Rücknahme durch den Nutzer keine weiteren Agenteneingaben.

## 4. UX-Sitemap, Screens und Komponenten

```text
Umgebung
├─ Explorer → HTML-Datei → Im Studio öffnen
├─ Studio
│  ├─ Start → Prototyp öffnen / registrieren / erstellen
│  ├─ Browser → Tabs, Navigation, Viewport, Auswahl
│  │  └─ Rückmeldungen → Liste → Detail, Ziel prüfen / neu zuordnen
│  ├─ An Session übergeben → Empfänger → Vorschau → Versand
│  └─ Aufträge → Zustellung, Prüftab und Freigabe, Ergebnis und Evidenz
└─ Sessions → vorhandener Startdialog / bestehende Empfängersession
```

### Layout und Navigation

> **Ersetzt durch** Q2 (eigene Ansicht mit Tableiste, Session in der rechten Seitenleiste), Q11 (Spalte Rückmeldungen/Aufträge), Q17 (Reiter „Studio“), Q8 (UX-08 entfällt), Q20 (keine Erklärtexte) in [`../spec.md`](../spec.md).

Studio ist ein Arbeitsbereich im bestehenden Minimap-Fenster. Die App-Navigation bleibt links. Im Studio folgen von oben nach unten Tableiste, Navigation und Modusleiste. Darunter liegen Preview links und Rückmeldungen rechts. Die Toolbar zeigt die tatsächliche Herkunft außerhalb des Seiteninhalts. Ein neuer Tab fokussiert das Adressfeld. Bei Rückkehr ins Studio wird der letzte aktive Tab angezeigt. Die App-Kopfzeile führt jederzeit zurück zu Explorer und Sessions.

**Clickdummy-Raster.** Referenzfenster 1440 × 900. Linke Navigation 224 px, rechte Spalte 344 px, Hauptabstand 16 px. Tabs 40 px, Navigation und Modusleiste je 44 px. Unter 1100 px öffnet „Rückmeldungen (n)“ oder „Aufträge (n)“ den jeweiligen Inhalt als Seitenfläche und sperrt die Vorschau für Eingaben. Unter 860 px wird die linke Navigation einklappbar. Bis 580 px nutzt die Seitenfläche die volle verfügbare Breite. Neue Nutzertabs starten unter 700 px mit „An Fläche anpassen“, sonst mit „Desktop“. Der Prüftab startet mit „Mobil“. In der produktiven App wird die native View beim Öffnen einer überlappenden Fläche vor deren erster sichtbarer Darstellung ausgeblendet.

```text
Umgebung        Kundenportal ×    Prüftab ×    +
Explorer        ← → ↻     http://localhost:5173/kunden       Desktop ▾
Sessions        Durchsuchen  ·  Elemente markieren  ·  Bereich markieren
Studio          ┌──────── Preview ─────────┐ Rückmeldungen       Aufträge
                │ Kunden        Kunde      │ ☑ 01 Button umbenennen
                │               anlegen    │ ☑ 02 Filter auf Mobil
                │ [1]           …          │ ☐ 03 Ziel fehlt
                │                          │ [2 an Session übergeben]
                └──────────────────────────┘
```

### Screens und Dialoge

| Screen | Aufbau, Eingaben und primäre Aktion | Folgezustände |
|---|---|---|
| UX-01 Studio-Start | „Prototyp öffnen“ und „Prototyp erstellen“. Im leeren Studio ist „Prototyp erstellen“ primär, im gefüllten Inventar „Prototyp öffnen“. Der leere Zustand bietet den Einstieg über Projektidee oder vorhandene Vorschau. Registrierte Einträge zeigen Name, Quelle, letzte Route und „Öffnen“ sowie „Bearbeiten/Entfernen“ über das Kontextmenü. | „Öffnen“ lädt den vorhandenen Tab oder startet UX-02. „Erstellen“ öffnet UX-08. Öffnen ohne Registrierung ist über das Adressfeld möglich. |
| UX-02 Quelle registrieren | Name (1–80 Zeichen), Quellart „HTML-Datei“ oder „URL“, projekteigene Dateiauswahl oder Adressfeld, optionale Projektspezifikation. Aktionen „Speichern und öffnen“, „Abbrechen“. Bei URL wird die normalisierte Herkunft vor Speichern angezeigt. | Invalides Schema: Hinweis am Feld. Neue Dev-Herkunft: „Lokalen Server für dieses Projekt öffnen“ mit Host und Port. Abbruch führt zum leeren Tab zurück. |
| UX-03 Browser | Tabs mit Titel und Schließen. Zurück, Vorwärts, Neu laden/Stopp, Adresse, Herkunft, Viewport und drei Modus-Buttons. Ein Schalter blendet Rückmeldungsmarker ein oder aus. Marker behalten bei Skalierung ihre sichtbare Größe und sitzen neben der Zielkante. | Laden zeigt Stopp im Reload-Slot. Die Fehlerfläche nennt Ursache, betroffene Adresse und eine passende nächste Aktion. Rückmeldungen bleiben bei einem Vorschaufehler erreichbar. Letzter Tab geschlossen → UX-01. |
| UX-04 Auswahl und Editor | Eine Kontextzeile nennt Ziel und Auswahlzahl oder die Bereichsgröße. Der Rahmen markiert die aktuelle Auswahl. Gespeicherte Marker treten beim aktiven Markieren zurück. „Kommentar hinzufügen“ ist verfügbar und primär, sobald ein Ziel vorliegt. Der Editor gruppiert Route, Viewport, Ziel, Pflichtkommentar (1–2.000 Zeichen) und optionale Aufnahme. | Speichern fokussiert die Zeile mit „Gespeichert“. Der Markiermodus bleibt aktiv. Bei einer fehlerhaften Eingabe bleibt der Text im Editor. Eine hinzugefügte Aufnahme bleibt beim Versand separat auswählbar. |
| UX-05 Rückmeldungen | Filter „Aktuelle Seite/Prototyp“, „Offen/Erledigt“, Suche im Kommentar, Checkbox mit vergrößerter Klickfläche, Nummer, Text, Ziel- und Review-Status. Die Liste zeigt Trefferzahl, gewählte und ausgeblendete Rückmeldungen. Ohne Auswahl erklärt die Fußzeile den nächsten Schritt. | „Zum Ziel“ springt bei Treffer zum Knoten. Mehrdeutige Kandidaten erscheinen mit beschriftetem Ausschnitt der aktuellen Vorschau. Fehlende Ziele behalten den alten Beleg und die Aktion „Neu zuordnen“. Löschdialog nennt die Auswirkung auf frühere Auftragspakete. |
| UX-06 Handoff | „Empfänger wählen“ zeigt Session-Name, Umgebung, Ort und einen textlichen Status „Bereit“ oder „Belegt“. „Auftrag prüfen“ zeigt Empfänger, Prototypbezug, Anweisung, Feedbackrevisionen und den live aktualisierten Belegzähler. Die Aktionszeile bleibt bei langen Paketen greifbar. | Der Dialog erklärt die getrennte Browserfreigabe. Bei belegter Session bleiben „Prompt kopieren“ oder ein Empfängerwechsel möglich. Bei unklarer Zustellung gleicht „Zustellung prüfen“ dieselbe Paket-ID ab. |
| UX-07 Auftragsdetail | Paket-ID, Empfänger und Zustellung stehen oben. Nach Zustellung folgt die Karte „Prüftab“ mit Freigabegrad, passender Hauptaktion und Widerruf, danach Evidenz, gesendetes Paket und Review. Bei unklarer Zustellung steht der Abgleich unmittelbar beim Status. | Isolierter Prüftab zeigt Eigenstatus und „Steuerung übernehmen“. „Nur beobachten“ macht die Aufnahme zur Hauptaktion, „Lesen und testen“ den Prüfschritt. Evidenz zeigt Herkunft und Viewport. Der Nutzer schließt eine Rückmeldung im Review bewusst ab. |
| UX-08 Neuen Prototyp erstellen | Kurzer Name, Projektidee oder vorhandene Spezifikation. „Session vorbereiten“ übergibt den Entwurf an den vorhandenen Session-Dialog. Nach gewähltem Template/Ort und Start erscheint „Ergebnis registrieren“. | Startfehler lässt Entwurf wieder öffnen. Beim Registrieren wählt der Nutzer ausdrücklich HTML oder Dev-URL. Die Session bleibt verlinkt, auch wenn noch kein Prototyp vorliegt. |

### Komponenten und Bedienregeln

| Komponente | Verhalten und Zugänglichkeit |
|---|---|
| Tableiste | Fokuswechsel per Pfeilen bei Tab-Fokus, Home/End zum Rand, Enter zur Aktivierung. Schließen fokussiert den Nachbartab oder „Neuer Tab“. Titel dürfen umbrechen bzw. abkürzen, Volltext ist zugänglich. |
| Adress- und Navigationsleiste | Getrennte Werte für Editiertext und bestätigte URL. Enter lädt, Esc stellt bestätigte URL wieder her. Zurück/Vorwärts bei leerem Verlauf deaktiviert. Die Leiste kennzeichnet lokale Datei, lokalen Server, externes HTTPS und gesonderten Agenten-Prüftab mit Text. |
| Viewport-Steuerung | „An Fläche anpassen“, Desktop 1440 × 900, Tablet 768 × 1024, Mobil 390 × 844, „Benutzerdefiniert“. Eigene Größe 320–1920 × 320–1440 CSS-Pixel. Oberfläche scrollt oder kennzeichnet eine skalierte Vorschau mit ihrem Maßstab. |
| Markierfläche | Zeigt Rahmen plus Text/Nummer. Klick auf Ziel wählt, weitere Klicks schalten Ziele um. „Fertig“ bzw. Enter startet Kommentar, Esc leert zuerst die Auswahl und verlässt beim zweiten Esc den Modus. Im Bereichsmodus startet Pointer-Down das Rechteck, Pointer-Up friert ein. Tastaturpfad über „Bereich eingeben“ mit x/y/Breite/Höhe und visueller Vorschau. Mindestgröße 8 × 8 CSS-Pixel. Für Elemente steht eine fokussierbare Liste benannter Kandidaten mit Rolle und Name zur Verfügung. |
| Liste/Detail | Zeile öffnet Detail, Checkbox nimmt in Handoff auf. Befehle je Zeile sind per Fokus erreichbar. Seitenfilter wechselt den sichtbaren Bestand, die Gesamtauswahl bleibt mit Anzahl erkennbar. Dauerhafte Auswahl enthält nur geladene, sendbare Revisionen. |
| Statusleiste und Meldungen | Status als Wort plus Icon. `aria-live="polite"` für Auswahlzahl, Speicher- und Versandstatus, dringende Meldungen über einen fokussierbaren Fehlerblock. Fortschritt wird zusammengefasst. Auswahlrahmen und Fokus bleiben auch bei hohem Kontrast unterscheidbar. |
| Dialog und Drawer | Fokus wandert in Dialog, Tab-Kreislauf bleibt im Dialog, Escape schließt bzw. ruft bei Änderungen den Verwerfen-Dialog auf. Rückkehr zur auslösenden Aktion. Gastfläche erhält solange keine Eingaben. |

**Zustände und Wiederherstellung.**

| Ereignis | Sichtbarer Zustand | Erlaubter nächster Schritt |
|---|---|---|
| Keine Umgebung / keine Quelle | „Umgebung öffnen“ bzw. „Prototyp öffnen“ | Zur Navigation oder UX-02. |
| Transport langsam / Browser lädt | Fortschritt, „Stopp“ | Abbrechen erhält die zuvor bestätigte Seite, sofern vorhanden. |
| URL abgelehnt / Zertifikat ungültig | „Adresse blockiert“ mit Ursache, „Adresse ändern“ | Gültige Quelle eingeben. |
| Gastprozess beendet | „Browser-Tab wurde beendet“, alte Rückmeldungen verfügbar | Tab neu laden, schließen, Evidenz ansehen. Prüffreigabe endet. |
| Auswahl erfasst alte Ansicht | „Seite hat sich geändert“ mit altem Kontext | Entwurf behalten, Ansicht neu laden, gegebenenfalls Ziel neu zuordnen. |
| Schreibkonflikt | Hinweis im Editor, eigener Kommentar weiterhin editierbar, fremde Revision mit Nummer und Inhalt | Primär „Als neue Rückmeldung speichern“. „Aktuellen Stand laden“ übernimmt die fremde Revision in den Editor. |
| Session fehlt / belegt | Status an der Wahl und Versand blockiert | Andere Session, manueller Handoff oder gespeicherter Entwurf. |
| Zustellung unklar | Paket-ID, „Zustellung prüfen“, Entwurf verfügbar | Seiteneffekt über vorhandenen Service abgleichen oder manuell bestätigen. |
| Freigabe ersetzt / abgelaufen / widerrufen | „Zugriff beendet“ plus Grund; Agentenkontrollen inaktiv | Nutzer bedient selbst oder erteilt frische Freigabe. |

## 5. Clickdummy und Mock-Daten

**Lieferform für Ticket 01.** Eine eigenständige HTML-Datei nach dem Session-Baum-Vorbild mit eingebetteten Styles, Skripten und Daten. Läuft offline und in einer abgeschotteten Vorschau. App-Schale und Kundenportal werden im selben Dokument simuliert. Kein Server nötig. Außen sichtbare URLs sind Adresszeilenwerte. Für Neustart, HMR, Serverfehler und Agentenantwort gibt es ein separates Demo-Menü „Szenario“ mit deterministischen Ereignissen. „Neu starten“ stellt gespeicherte Daten aus einem Mock-Snapshot im Speicher wieder her. Die Kundenliste und das Anlegen-Formular bleiben im Browse-Modus interaktiv. Demo-Sprünge ersetzen keine Kernaktion wie Speichern oder Senden.

**Mock-Fixture.**

| Objekt | Startwert |
|---|---|
| Umgebung | `env-demo` · „Kundenportal“ · Spezifikation `.scratch/kunden/specs/kundenliste.md` |
| Prototypen | `proto-dev` · „Kundenportal (Dev)“ · `http://localhost:5173/kunden`; `proto-file` · „Kundenportal (Offline)“ · `.scratch/kunden/prototype/index.html` |
| Seiten | `/kunden`: Überschrift „Kunden“, „+ Neu“, Filter, drei Tabellenzeilen. `/kunden/neu`: Formular „Kunde anlegen“, Felder Name und Status, „Speichern“ schreibt eine Mock-Zeile. `/kunden/KA-102`: Detailansicht „Mira Bauer“. |
| Kunden | KA-101 „Aylin Demir“ · Aktiv; KA-102 „Mira Bauer“ · Interessentin; KA-103 „Noah Roth“ · Aktiv. |
| Session-Auswahl | `s-design` „Designreview Kundenliste“ · bereit; `s-build` „UI-Implementierung“ · belegt; `s-other` „Website-Review“ · fremde Umgebung, in der Auswahl verborgen. |
| Markierung 01 | `an-01` r1 · Desktop · Element `data-testid=create-customer`, Rolle Button, Name „+ Neu“. „Kunde anlegen“ ausschreiben und mobil sichtbar halten. |
| Markierung 02 | `an-02` r1 · Mobil · Bereich x=16, y=118, w=358, h=90, `mock-mobile-filter.png`. „Filter unter der Suche umbrechen, damit kein horizontaler Scroll entsteht.“ |
| Markierung 03 | `an-03` r1 · Desktop · Elemente „Kunden“ und „Alle Status“. „Überschrift und Filter am gleichen Raster ausrichten.“ Ein Ziel fehlt nach Umschaltung auf Revision B. |
| Revision B | „+ Neu“ wird „Kunde anlegen“ mit gleicher eindeutiger Test-ID. Zwei Filterkandidaten bei B-Mehrdeutig. In B-Fehlt wurde „Alle Status“ entfernt. |
| Auftrag und Beleg | `ho-01` an `s-design` mit `an-01@1`, `an-02@1`; `ev-after-01` bei 390 × 844 mit Prüfergebnis „Kunde anlegen ist sichtbar“. Fixierte Demo-Zeit `2026-12-11T18:30:00Z`. |

### Szenarien und Abnahmeskripte

| ID | Ausgangslage und Aktionen | Erwartete sichtbare Endlage |
|---|---|---|
| C01 Neu starten | Leeres Studio → „Prototyp erstellen“ → Idee eintragen → Vorlage und bestehende Umgebung wählen → Mock-Session starten → lokale Datei registrieren. | Neuer benannter Tab mit funktionierender Vorschau. Session ist im Prototypdetail auffindbar. Abbruch vor dem Session-Start legt keinen Prototyp an. |
| C02 Durchsuchen/Markieren | In Browse „+ Neu“ öffnen, zurück. Im Auswahlmodus dasselbe Ziel anklicken und über „Kommentar hinzufügen“ speichern. | Markierung löst keine Navigation aus. Kontextzeile zeigt „+ Neu“ und ein gewähltes Element. Liste und Seitenmarker zeigen dieselbe Nummer. Nach „Zum Ziel“ und Esc kann Browse wieder normal navigieren. |
| C03 Gruppe/Tastatur | In Elementliste per Tastatur Überschrift und Filter wählen → Kommentar → Speichern. | Eine gemeinsame Annotation mit zwei Zielen und korrekter Fokus-Rückgabe. Dasselbe Ziel ein zweites Mal wählen entfernt es aus dem Entwurf. |
| C04 Mobile Region | „Mobil“ wählen → Bereich ziehen oder Zahlen eingeben → Kommentar speichern → Desktop wählen. | Gespeicherter Ausschnitt zeigt 390 × 844. Desktop bietet „Aufnahmegröße anzeigen“ und behält die Annotation in der Liste. |
| C05 Reanchoring | Fixture B laden → 01 wiederfinden → 03 mit B-Mehrdeutig öffnen → Kandidat anhand der Ausschnitte bestätigen → B-Fehlt für zweiten Gruppenanker. | 01 zeigt neuen Namen bei gleicher Test-ID. Vor Bestätigung erscheint kein Marker am vermuteten Ziel. Für 03 wird ein Teilergebnis gezeigt, Neuzuordnung erzeugt r2. |
| C06 Paket und Versand | 01 und 02 wählen → belegt testen → bereite Session wählen → Beleg abwählen → Vorschau prüfen → Senden. | Empfänger und Prototypbezug sind eindeutig. Belegzähler aktualisiert sich. Auftrag enthält zwei Revisionen und nur gewählte Belege. Zweiter Klick erzeugt keinen weiteren Auftrag. |
| C07 Unklare Zustellung | C06 mit Demo-Fehler „Bestätigung verloren“ → beim Auftragsstatus „Zustellung prüfen“ → Mock bestätigt. | Dieselbe Paket-ID bleibt erhalten. Der Abgleich erzeugt keinen weiteren Auftrag und der Status wechselt einmal zu „Zugestellt“. |
| C08 Freigabe und Review | Auftrag öffnen → „Prüftab freigeben“ → „Nur beobachten“ wählen und Testinteraktion versuchen → neue Freigabe „Lesen und testen“ → Prüfung simulieren → „Widerrufen“ vor zweitem Schritt → Evidenz öffnen → 01 erledigen → wieder öffnen. | „Nur beobachten“ lässt semantische Prüfung und Aufnahme zu. Die Testinteraktion braucht die erweiterte Freigabe. Nach Widerruf wird die nächste Mock-Operation abgewiesen. Bereits gespeicherte Evidenz bleibt. Nur die Nutzeraktion entscheidet die Abnahme. |
| C09 Wiederaufnahme | Rückmeldung speichern → Explorer und zurück → Fehler „Dev-Server aus“ auslösen → erneutes Laden → Mock-Neustart. | Gespeicherte Annotation und Quellregistrierung bleiben, flüchtige Auswahl und Freigabe sind beendet. |
| C10 Verwerfen und Konflikt | 01 bearbeiten → Kommentar tippen → Tabwechsel → „Weiter bearbeiten“ → externen Mock-Schreibkonflikt auslösen → „Speichern“ → „Als neue Rückmeldung speichern“. | Editor zeigt den eigenen Text und die fremde Revision. Der eigene Text wird primär als neue Rückmeldung gesichert. Anschließend sind ursprüngliche und neue Rückmeldung sichtbar. |

### Abgleich und Prüfstand des Clickdummys

- **Offline:** C01–C10 liefen automatisiert in Microsoft Edge bei deaktivierter Netzwerkverbindung. Der Durchlauf deckte unter anderem tastaturgestützte Gruppenauswahl, Fokus nach dem Speichern, Bereichsauswahl per Zeiger, Doppelsenden, Zustellabgleich und Widerruf ab.
- **Responsive Bedienung:** Bei 390 px Fensterbreite startet ein Nutzertab mit einer Vorschau von 358 CSS-Pixeln bei 100 %. In der Touch-Emulation wurden Marker-Schalter, Feedback-Drawer, vergrößerte Auswahlfläche und die Anzeige ausgeblendeter Auswahlen geprüft.
- **Simulierte Funktionen:** Session, Browserfreigabe, Evidenz und Neustart sind lokale Demonstrationen. „Neu starten“ stellt einen Speicher-Snapshot wieder her. Beim echten Neuladen oder Schließen der HTML-Datei endet der laufende Demo-Durchgang.
- **Produktprüfung:** Native Electron-Überlagerungen, Screenreader-Ausgabe und Touch-Bedienung auf echten Geräten bleiben Teil der späteren Abnahme.

## 6. Software-Architektur

### Kontext und Bausteine

Der Nutzer arbeitet in einem Minimap-Fenster einer Umgebung. Das Projekt liefert eine lokale statische Datei oder einen gestarteten Entwicklungsserver. Externes HTTPS ist eine manuell geöffnete Gastquelle. Die Empfängersession bearbeitet den Arbeitsauftrag über ihren bestehenden Projektworkflow. Ein optionaler Prüftab liefert Belege aus einem kontrollierten Projekt-Testlauf.

```mermaid
flowchart LR
    U[Nutzer] --> R[Vue Studio]
    R -->|typisierter IPC-Vertrag| F[Browser-Funktionsbereich im Main]
    F --> P[BrowserHost-Port]
    P --> V[Electron WebContentsView / CDP]
    V --> W[Projektvorschau oder HTTPS-Gastseite]
    F --> S[FeedbackStore und Artefakt-Port]
    F --> H[Handoff über bestehende Session-Pfade]
    H --> A[Agenten-Session]
    A -->|optionaler gebundener Adapter| G[Browser Gateway]
    G --> F
```

| Ort im Entwurf | Schnitt und Verantwortung |
|---|---|
| `src/shared/browser/` | Reine Browser- und Feedback-Typen, Policy-Eingaben, Zustandsübergänge, Scoring von Ankerkandidaten und Datenversionen. Fachlogik bleibt ohne Electron, Node oder Vue testbar. |
| `src/shared/contract/browser.ts` | `define`-Muster für Request, Send und Event, Vertrag einmal registrieren. `v.object` und `schemaOf<T>()` bei bestehendem Typ. Begrenzte Strings/Arrays, geschlossene Varianten und gebrandete IDs. |
| `src/renderer/src/browser/` | Vue-Screens, Store und Composables nach Ordnerregel, Fokus und Bounds melden. Schreibende Aktionen über den vorgesehenen Store-/Composable-Pfad. DE/EN-Texte in den i18n-Katalogen. |
| `src/main/browser/index.ts` | `createBrowserStudio(deps)` mit genau einem Zustand pro Composition Root; darunter Tab-Registry, Annotationen und Handoff-Orchestrierung. Über `WindowScope` und Umgebung Eigentum prüfen. Öffentlicher Einstieg für IPC und Zusammenbau. |
| `src/main/ports/` | `BrowserHost` für tabgebundene Navigation, Ansicht, Capture und semantische Inspektion. Ein Artefakt-Port nur für die nach dem Persistenz-Spike benötigten Binäroperationen. Vorhandene `EnvironmentFiles`, `FileWatcher`, `AppData` und Session-Pfade dort wiederverwenden, wo die Verträge passen. |
| `src/main/adapters/electron/` | Erstellung und Platzierung von Views, Gast-Session/Protokoll, CDP-Übersetzung, Prozess-/Input-Ereignisse. Electron-Objekte bleiben am Adapter. |
| `src/main/ipc/routes/browser.ts` | Dünne Route, `router.area(browser, handlers)`. Scope aus Sender ableiten, Eingabe an Fachfunktion weiterreichen, Snapshot/Ereignisse an den Besitzer veröffentlichen. |
| `src/main/app/` | Host-Teile im bestehenden Muster registrieren, `compose` besitzt die Disposables. Abhängigkeiten über öffentliche Einstiege und geprüfte Importzonen. |

**IPC-Vertrag (Entwurf).** Requests `browser.open-tab`, `browser.navigate`, `browser.history` (Richtung), `browser.set-mode`, `browser.capture-selection`, `browser.save-annotation`, `browser.reanchor`, `browser.preview-handoff`, `browser.send-handoff` und `browser.revoke-grant` geben validierbare Ergebnisse zurück. Geometrie kann als `browser.report-bounds` ohne Rückgabedaten modelliert werden. Der Browserzustand fließt als `browser.snapshot-changed` mit Sequenznummer an den Besitzer. Der erste Snapshot enthält die geladene Revision. Die Oberfläche verwirft ältere Ereignisse und kann bei einer Lücke einen vollständigen Stand laden. Requests mit reinem Lesen oder Fensterbedienung erhalten die vorhandene `reads`-Marke nach Vertragsregeln. Fehler tragen geschlossene Codes wie `invalid-address`, `blocked-origin`, `gone`, `stale-document`, `changed`, `busy`, `capability-unavailable`. Die UI übersetzt. Methode, Ziel und Payload werden pro Request geprüft. Ausgaben und Ereignisse nutzen vorhandene Prüfpfade für Entwicklung, Fake und E2E.

### Modell, IDs und Zustandsübergänge

| Entität | Schlüssel, Felder, Lebensdauer |
|---|---|
| Prototype | `prototypeId`, Environment-Bezug, Titel, `project-html(entryPath)` oder `url(origin, entryRoute)`, optionale Spec- und Session-Referenz, Revision. Persistiert. |
| BrowserTab | `tabId`, Owner `windowScope`, Umgebung, optionaler Prototyp, Zweck `user` oder `verification`, Partition, Route, aktive `documentEpoch`, bestätigte Viewport-Geometrie. Flüchtig; nur zulässige Anzeigepräferenzen können wiederhergestellt werden. |
| Annotation | `annotationId`, `revision`, Prototyp-/Seitenbezug, Kommentar, `reviewStatus`, Quelle/Viewport des Aufnahmezustands, Gruppe von Elementankern oder Bereich, erlaubte Artefakt-IDs. |
| ElementAnchor | stabile Projekt-ID-Hinweise, semantische Signatur, kurzer DOM-Pfad, Frame-Kontext, Geometrie und Hash/Versionshinweis. Selektoren sind Suchhinweise. Seitenwerte bleiben untrusted. |
| AreaAnchor | Rechteck in CSS-Pixeln, Scrollposition, Viewport, DPR/Skalierung, Aufnahme-Artefakt, optionaler umschließender Elementanker. |
| Handoff | `handoffId`, `idempotencyKey`, Empfängerreferenz, `deliveryStatus`, Anweisung, eingefrorene Referenzen auf Annotationen und Artefakte, Zeitstempel und optionaler Zustellbeleg. |
| BrowserGrant | Objekt im Hauptprozess mit `grantId`, Umgebung, Empfängeridentität und Transportbindung, Tab, exakter Herkunft, Profil, Ablaufzeit und Generation. Flüchtig. |
| Evidence | `artifactId`, Typ, Inhaltshash, Größe, Zeit, `handoffId`, per App geprüfter Bezug zu Quelle, Viewport und optionalem Prüfschritt. |

- **Tab.** `empty → loading → ready | failed`. Navigationsbeginn invalidiert Elementreferenzen. Abbruch mit vorhandenem Dokument führt zum letzten bestätigten Stand, sofern der Adapter ihn noch besitzt. `ready → crashed → loading` bei bewusstem Reload. `closed` beendet Operationen und Event-Publikation.
- **Modus.** `browse ↔ select-elements` oder `browse ↔ select-area`. Editor hat `draft → saving → saved | draft-with-error`. Ein erzwungener Kontextwechsel markiert den Aufnahmebezug als alt.
- **Annotation.** Review `open → in-review → resolved → open`, optional direkt `open → resolved`. Zielzustand je Anker `attached | suggested | ambiguous | missing | unsupported`, zur Laufzeit je Dokument neu abgeleitet. Gruppenstatus „teilweise zugeordnet“, wenn wenigstens ein Ziel fehlt oder unklar ist.
- **Anzeige des Arbeitsfortschritts.** „Zugewiesen“ folgt auf einen bestätigten Handoff. „In Bearbeitung“ erscheint nur bei einem belastbaren Session-Signal. „Zur Prüfung“ entspricht `in-review`, „Erledigt“ entspricht der Nutzerentscheidung `resolved`. „Erneut geöffnet“ ist ein Ereignis mit Rückkehr zu `open`. P1 ergänzt „Rückfrage offen“ und „Verworfen“ mit Begründung. Ein Ausschnitt ohne belastbaren Live-Treffer erscheint als „Nur Aufnahme“.
- **Handoff.** `draft → prepared → submitting → delivered | failed | uncertain`. `failed → prepared` nur nach verifiziertem Fehlschlag. `uncertain` bleibt bis Abgleich stehen. Zustellung und Ergebnis sind getrennt. Ergebnisbeleg setzt die referenzierte Feedback-Revision zur Prüfung an.
- **Freigabe.** `requested → active → revoked | expired | ended` oder `requested → declined`. Jede erneute Freigabe erzeugt eine neue Generation. Alte Referenzen bleiben ungültig.

## 7. Browser-Engine und Reanchoring

### WebContentsView und CDP

| Engine-Option | Eignung im Entwurf |
|---|---|
| `WebContentsView` mit internem CDP | Bevorzugt für eingebettete Gastinhalte, Partitionen und selektive Inspektion. SP-01 muss native Überlagerung, Fokus und Bounds nachweisen. |
| iframe | Bevorzugt für die vorhandene Offline-Dateivorschau. Fremde Origins und dokumentübergreifende Inspektion begrenzen seine Eignung für das Studio. |
| Electron `<webview>` | Fügt eine Gastfläche ins Renderer-Layout ein. Electron weist auf Änderungen an der zugrunde liegenden Architektur hin und empfiehlt alternative Einbettungen. [Electron webview][web-webview] |
| Externer Playwright-Browser | Referenz und Testwerkzeug für funktionale Prüfungen. Im Studio entstünde eine zweite Browseroberfläche mit eigenem Lebenszyklus. |
| Screenshot-Streaming | Prüffläche für abgelegene Laufzeiten als späterer Ausbau. Erfordert eigene Behandlung von Bildlatenz, Eingabe, Semantik und Zustandsabgleich. |

**Quelle.** Electron stellt `WebContentsView` als Main-Process-View bereit. `webContents.debugger` stellt einen CDP-Transport bereit und signalisiert Detach. Electron-Sessions trennen Browserdaten nach Partition. Die Verfügbarkeit konkreter Protokollmethoden wird gegen Electron 45.7.0 geprüft. [WebContentsView][web-view], [Debugger][web-debugger], [Session][web-electron-session], [CDP][web-cdp]

**Entwurf.** Tab erzeugen → passende In-Memory-Partition und Policy vor dem ersten Load installieren → View nur für aktiven Tab an `contentView` anfügen → Bounds setzen → Navigation beobachten. Beim Wechsel View abnehmen oder ausblenden und Zustand im selben Fenster halten. Bei Schließen/Scope-Ende laufende Operationen abbrechen, Listener, Watcher-Leases und Debugger lösen, View abnehmen, Gast-`webContents` aktiv schließen. Beim Absturz Tabzustand ersetzen und Freigabe beenden. Im MVP-Budget bleiben maximal fünf Tabs insgesamt pro Fenster, ein Agenten-Prüftab zählt mit. Inaktive Tabs bekommen keine Markierungsabfragen.

Die Vue-App meldet ein beobachtetes Rechteck der Gastfläche. Der Adapter übernimmt die Umrechnung von CSS-Fensterkoordinaten, App-Zoom und Monitor-DPI in View-Bounds. Jede Geometrie-Nachricht enthält Tab und Generation. Die letzte gültige Meldung gewinnt. Natives Clippen, Fokusübergabe und Screenshot-Zuschnitt erhalten getrennte Tests für DPI-Wechsel, Scrollen und Zoom. Der Viewport-Preset muss die tatsächliche Layoutbreite der Seite ändern. SP-01 prüft dies mit einem Media-Query-Paar samt ausgelesener CSS-Größe. Überlappende Dialoge blenden die Gast-View aus, bei Bedarf mit sichtbar eingefrorenem Hintergrund. Picker und Bereichsrahmen verwenden eine app-kontrollierte Interaktionsfläche. Der Spike prüft dafür die bevorzugte native Layoutlösung sowie als Rückfall eine eingefrorene Screenshot-Fläche in Vue mit Hit-Testing gegen dieselbe Dokumentgeneration. Überlagerung und Clipping über den Gast-Renderer hinweg gehören zum View-Adapter.

**Interner CDP-Schnitt.** Ein Eigentümer pro Tab verwaltet Attach/Detach, begrenzte Abfragen und Abbruch. Kandidaten für den Spike sind DOM-Hit-Test und Box-Modell, begrenzter Accessibility-Ausschnitt, ein definierter Layout-Style-Satz sowie Screenshot-Aufnahme. Navigation, Status und Crash folgen wenn möglich den vorhandenen Electron-WebContents-Ereignissen. CDP-Knoten-IDs und semantische Selektionsreferenzen leben nur für Tab und Dokumentgeneration. Neu laden, SPA-Routenwechsel und Dokumentersatz invalidieren sie. Bei Debugger-Detach wechselt Auswahl in einen erklärten Zustand; Browse und gespeichertes Feedback bleiben zugänglich. Externe Entwicklerwerkzeuge und CDP-Rohzugriff bleiben außerhalb der P0-Oberfläche.

**Aufnahme.** Einzel- und Mehrfachanker verwenden zuerst DOM/Accessibility. Gespeichert werden Tag, Rolle, zugänglicher Name in begrenzter Länge, zulässige Testattribute, bis zu drei semantische Vorfahren und ausgewählte Layoutwerte (u. a. Display, Abstand, Schriftgröße). Keine Eingabewerte. Ein Bereich wird innerhalb des sichtbaren Viewports auf einer eingefrorenen Aufnahme gezogen; Clipping, Scrollkoordinaten und Bildpixel werden getrennt geführt. Ein Capture-Token bindet Auswahl an Tab, Viewport und Generation. Bei zwischenzeitlicher Navigation wird die Erfassung wiederholt oder bewusst als veralteter Entwurf behandelt.

### Reanchoring

Das Modell übernimmt von der W3C-Empfehlung die Grundidee aus Annotation, Ziel und Selektoren. Minimap hat eigene Typen, Lebensdauerregeln und Vertrauensgrenzen. [Web Annotation Data Model][web-annotation]

1. **Eingrenzen.** Umgebung, Prototyp bzw. freigegebene Herkunft, kanonischer Routenbezug und unterstützter Frame müssen passen. Query-Parameter sind im gespeicherten Kontext standardmäßig entfernt. Für hashbasierte Router und Anwendungsrouten gelten explizite Projektregeln aus dem Spike; ein fremder Kontext ergibt `missing` oder `unsupported`. Version und Viewport bleiben Aufnahmeattribute und sperren Elementanker bei zulässigem Wechsel nicht.
2. **Kandidaten gewinnen.** Begrenzte Suche über eindeutige Projekt-/Test-ID, Rolle und Name, kurze Nachbarschaft sowie DOM-Pfad. Exakte Gleichheit eines HTML-`id`-Werts zählt nur, wenn der Wert stabil konfiguriert und im Geltungsbereich eindeutig ist. Duplikate bleiben Kandidaten. Geometrie kommt erst als schwaches Zusatzsignal hinzu.
3. **Gewichten.** Startentwurf: eindeutiger stabiler Schlüssel 80, Rolle mit Name 25, übereinstimmende semantische Vorfahren 20, kurzer Selektor 15, Geometrie 5. Maximalwert 100. Eindeutiger stabiler Schlüssel plus passende Elementart als Spezialfall auf 95 setzen, sofern keine widersprüchlichen starken Signale vorliegen. Automatisch nur ab 90 und mit mindestens 20 Abstand zum Zweitplatzierten. Ab 55 Kandidaten vorschlagen, bei Abstand unter 20 als mehrdeutig anzeigen. Darunter „Ziel fehlt“. Absichtliche Namensänderung beim gleichen stabilen Schlüssel bleibt auffindbar. Die Werte werden am Korpus aus SP-03 kalibriert.
4. **Prüfen und übernehmen.** Reanchoring schreibt den ursprünglichen Anker nicht um. Treffer werden bei jeder Dokumentgeneration neu abgeleitet. Nutzerbestätigung oder Neuzuordnung erzeugt eine neue Revision. Für Gruppen erfolgt die Prüfung je Ziel. Cross-Origin-Frames, geschlossene Shadow Roots, Canvas und Video sind im MVP Bereichsziele oder bleiben `unsupported`.
5. **HMR und Scroll.** Reload stößt die gebündelte Suche an. Bei SPAs und HMR erkennt der Adapter im aktiven Tab Routenwechsel oder einen begrenzten DOM-Änderungshinweis, bündelt Anfragen und verwirft veraltete Ergebnisse per Generation. Für verdeckte Tabs bleibt der Zustand „zu prüfen“ bis zur Aktivierung. Scrollen aktualisiert Geometrie, ohne automatisch auf ein anderes Element umzuhängen. Bereichsmarkierungen bleiben primär an ihren Screenshot gebunden. Ein live angezeigter Bereichsvorschlag benötigt passende Ziel-/Viewport-Daten und Nutzerbestätigung.

| Prüffall | Erwartung |
|---|---|
| Gleicher stabiler Schlüssel, Label geändert | Automatisch, falls Elementart und Geltungsbereich passen. |
| Zwei gleichartige Filter, ähnliche DOM-Pfade | Mehrdeutiges Ergebnis mit Kandidatenliste. |
| Knoten gelöscht, benachbarter Button bleibt | „Ziel fehlt“, alter Beleg bleibt abrufbar. |
| Mobile Umordnung | Elementanker wird neu platziert, Bereichsaufnahme bleibt an Mobilgröße gebunden. |
| HMR während Capture | Generationsprüfung verwirft veraltetes Ergebnis oder hält es explizit als alten Entwurf fest. |

## 8. Agent-Session-Handoff und Gateway

### Auftrag und Zustellung

> **Ersetzt durch** Q5 (Session je Prototyp), Q10 (Zustellung als Verweis-Prompt ins Terminal, „Wartet“), Q15 (Ergebnis in der Auftragsdatei) in [`../spec.md`](../spec.md).

1. Nutzer wählt Feedbackrevisionen und Empfänger. Die App prüft Umgebung, Session-Lage, Arbeitsordner und Zustellbarkeit. Fremde Sessions werden vorab ausgefiltert. Bei unklarer Zuordnung bietet die UI eine neue Session oder einen manuellen Handoff an.
2. Minimap erzeugt eine Vorschau aus bearbeitbarer **Aufgabenanweisung**, strukturierten **Rückmeldungen** und optionalen **Belegen**. Seiteninhalte werden als Daten mit Herkunft und Länge gekennzeichnet. Die UI zeigt alle übertragenen Bestandteile, einschließlich gewählter Aufnahme und Zielsession.
3. Bestätigung friert Revisionen und Umfang ein. Der Hauptprozess schreibt `prepared` vor einem extern beobachtbaren Seiteneffekt. Bestehende Session-Zustellung wird nur aktiviert, wenn SP-04 den passenden Weg und dessen Semantik bestätigt. Für einen Inbox-Thread wird das vorhandene Delivery-Verfahren geprüft. Für eine gewöhnliche laufende oder gestoppte Session wird der Prompt zunächst zur manuellen Übergabe vorbereitet, bis ein interaktiver Pfad über den bestehenden Session-Lebenszyklus geprüft ist. Eine neue Session nutzt den bestehenden Dialog und `startNewSession`.
4. `delivered` bedeutet nachweislich angenommen im gewählten Transport. Beim manuellen Pfad verwendet die UI „Prompt kopiert“ bzw. „Manuell übergeben“ nach Bestätigung. Sie behandelt Kopieren als eigenen Ausgang. Bei unklarem Start gleicht der Service zuerst vorhandene Start-/Zustellinformationen ab. Das Studio vermeidet doppeltes Starten, Attach und parallele Writer; bestehende `nextAccess`-Regeln sind hierfür maßgeblich.
5. Session-ID und Belege erscheinen im Auftragsdetail. Ein Agentenbeleg kann als strukturierte Referenz am Auftrag hängen. Der Nutzer entscheidet anhand des Ergebnisses, ob das Feedback erledigt ist. Wird eine Annotation nach Versand bearbeitet, zeigt der Auftrag die gesendete Revision und einen Link zur aktuellen, sofern vorhanden.

**Paket v1 · Mock.** Hauptprozess-Datensatz plus lesbare Markdown-Repräsentation. IDs sind Demonstrationswerte. Datei- bzw. Artefaktzugriff wird über den gewählten Transport separat aufgelöst.

```json
{
  "schemaVersion": 1,
  "handoffId": "ho-01",
  "recipient": { "kind": "existing", "sessionId": "s-design" },
  "instruction": "Überarbeite die Kundenliste und prüfe sie bei 390 × 844.",
  "source": {
    "prototypeId": "proto-dev",
    "route": "/kunden",
    "viewportCss": { "width": 390, "height": 844 }
  },
  "feedback": [
    { "id": "an-01", "revision": 1, "comment": "Kunde anlegen ausschreiben und mobil sichtbar halten." },
    { "id": "an-02", "revision": 1, "comment": "Filter unter der Suche umbrechen." }
  ],
  "artifacts": ["art-mobile-filter-01"],
  "verification": ["Aktion Kunde anlegen ist bei 390 × 844 sichtbar."],
  "liveBrowser": "separate-approval"
}
```

In der gerenderten Fassung folgen Quelle und je Annotation der eigene Aufnahmeviewport, Zielbeschreibung und freigegebene Evidenz. Pro Paket sind maximal 10 Revisionen, 4 Belege und 32 KiB Text vorgesehen. Überschreitung wird vor Versand konkret angezeigt. Mitgesendet werden freigegebene projekt-relative Artefaktverweise oder vom Empfängerformat unterstützte Anhänge. Bildbelege sind pro Datei auf 2 MiB begrenzt. Ein Provider, der Anhangsauflösung oder einen Prozessparameter nicht unterstützt, bekommt den passenden UI-Zustand.

**Lesbarer Aufgabenentwurf · Mock.** Die Vorschau und die Funktion „Prompt kopieren“ zeigen dieselbe Fassung. Der technische Umschlag für einen unterstützten Transport kann zusätzliche IDs zur Zuordnung enthalten.

```markdown
# Kundenliste überarbeiten und prüfen

## Projektbezug

Kundenportal · Route /kunden · .scratch/kunden/specs/kundenliste.md

## Gewünschte Änderungen

- an-01@1 · Button „+ Neu“ · Test-ID create-customer · 1440 × 900.
  Beschriftung „Kunde anlegen“ verwenden. Die Aktion bleibt mobil sichtbar.
- an-02@1 · Filterbereich unter der Suche · 390 × 844.
  Filter ohne horizontales Scrollen umbrechen. Beleg art-mobile-filter-01.

## Prüfen

Bei 1440 × 900 und 390 × 844 prüfen, ob „Kunde anlegen“ sichtbar ist
und das vorhandene Formular öffnet. Mobil prüfen, ob der Filter umbrechen kann.

## Ergebnis zurückmelden

Je Rückmeldung Änderung, betroffene Projektdateien, Prüfergebnis, Beleg und
offene Punkte angeben. Der Nutzer prüft und entscheidet über die Erledigung.
```

### Gateway für Projektvalidierung

> **Ersetzt durch** Q19 (`--mcp-config` je Start, SP-04 als Gate) in [`../spec.md`](../spec.md).

Das Gateway modelliert eine begrenzte Schnittstelle zur funktionalen UI-Prüfung eigener Prototypen. Es besitzt keinen allgemeinen Browserendpunkt. Der Agent startet mit Zugriff auf das Auftragspaket. Einen separaten Prüftab öffnet Minimap nach Nutzerfreigabe in einer frischen flüchtigen Partition, beschränkt auf den genehmigten Projektprototyp bzw. die exakte lokale Entwicklungs-Origin mit Testdaten. Externe Browserseiten, angemeldete Nutzertabs und deren Cookies sind außerhalb des Agentenpfads.

| Fähigkeit im Entwurf | Argumente und Begrenzung |
|---|---|
| Prüfseite öffnen | Referenz auf eine vorher registrierte Projekt-Prüfroute. Gleiche freigegebene Herkunft und gültiger Prüftab. |
| Semantischen Ausschnitt lesen | Sichtbare Rolle, begrenzter Name, Status, kurzlebige Referenz für freigegebene Testelemente. Größen-, Zeit- und Sensitivitätsgrenzen. |
| Prüfschritt ausführen | Fest begrenzte Bedienarten für freigegebene Elemente, etwa Dialog öffnen, Option wählen oder ein synthetisches Testfeld füllen. Testschritte stammen aus dem Projekt-Prüfprofil, sind an die Dokumentgeneration gebunden und laufen seriell. |
| Erwartung prüfen | Sichtbar, Text entspricht einem erwarteten Wert oder Route entspricht der benannten Prüfroute. Beleg unterscheidet App-geprüfte Aussage und Agentennotiz. |
| Snapshot erzeugen | Aktiver Prüftab, innerhalb des freigegebenen Viewports, nur geeignete Testdaten. Ergebnis ist eine Artefaktreferenz für den Auftrag. |

**Dialog „Prüftab freigeben“.** Zeigt Empfängersession, Testprofil, Quelle, Dauer und Rechte. „Nur beobachten“ erlaubt den semantischen Ausschnitt, Erwartungen und Snapshot der bereitgestellten Prüfseite. „Lesen und testen“ ergänzt registrierte Prüfrouten und Testinteraktionen. Ein Wechsel des Umfangs erfordert eine neue Freigabe. Die Auftragszeitleiste zeigt zuletzt ausgeführten Prüfschritt, Ergebnis und eventuellen Widerruf.

**Laufzeitmodell.** Der Hauptprozess prüft Transportidentität, Grant, Gültigkeit, Umgebung, Tab, Dokumentgeneration, Route, Operation, Zielreferenz und Limits. Diese Prüfung erfolgt vor der Einreihung und direkt vor Ausführung. Ein Testprofil bindet UI-Interaktionen an einen dafür vorgesehenen Projektmodus mit synthetischen Testdaten. Die aktive Freigabe zeigt ihren Umfang, das Ziel, die Session und die verbleibende Zeit. Die Laufzeit beträgt maximal 15 Minuten. Nutzeraktion, Ablauf, Scope-Ende, Crash, Transportverlust oder Origin-Wechsel beenden die Freigabe. Beim Widerruf werden wartende und laufende Requests abgebrochen und Referenzen ungültig. Bereits ausgeführte DOM-Aktionen bleiben in der Protokollzeitleiste sichtbar.

**MCP und CLI.** Der einzige Autorisierungspunkt liegt in Minimap. SP-04 soll prüfen, ob der vorhandene Agentenstart eine sitzungsgebundene Prozessverbindung über lokale IPC und einen stdio-MCP-Adapter tragen kann, ohne globale Claude-Konfiguration oder Hooks zu ändern. STDIO ist ein dokumentierter MCP-Transport. Ein CLI-Adapter käme später über denselben typisierten Dienst infrage. Client- oder Session-ID aus einer Tool-Eingabe genügt nicht zur Autorisierung. Der Pilot kann statische Übergabe auch dann demonstrieren, wenn die Live-Integration vom Provider abhängt. [MCP-Transporte][web-mcp], [Minimap AgentProvider][pr-provider]

## 9. Sicherheitsmodell und Persistenz

### Vertrauensgrenzen und Auslieferung

Alles aus Gästen, Projektdateien und Agentenrückgaben ist Datenmaterial. Der App-Renderer erhält nur die vorhandene freigegebene App-API. Studio-Gäste haben `sandbox: true`, `contextIsolation: true`, `nodeIntegration: false`, `webSecurity: true`, kein App-Preload und eigene flüchtige Gastpartitionen. Kernpfade leiten daraus keine Gast- oder App-Berechtigungen ab. Die Prüfung umfasst die tatsächlich ausgelieferte App. [Electron Security][web-electron-security]

Die Browserfreigabe gilt innerhalb des Minimap-Gateways. Dateien, Shell und Netzwerk einer Coding-Session unterliegen dem jeweiligen Ausführungsmodell des Providers. Für den Produktpiloten wird die konkrete Kombination aus Agentenberechtigungen, Testprofil und Prüftab dokumentiert.

| Quellart | Navigation und Ressourcen | Zulässiger Zugriff |
|---|---|---|
| Offline-HTML | Separates Gast-Protokoll in der Gast-Session. Flüchtiger interner Quellverweis auf genau eine ausgewählte Datei. Projektpfad auflösen und begrenzen, Bytes und MIME prüfen. Inline-HTML/-Styles/-Skripte, eingebettete Assets. Kein Zugriff auf Nachbardateien oder Netz. | Mensch mit Annotation. Synthetische Projekt-Fixtures im expliziten Prüftab nach Prüfung. |
| Lokaler Dev-Server | Explizit registrierte Loopback-Origin mit Port und direkter lokaler Adressauflösung. HMR/WebSocket nur vom zulässigen Ziel. Weitere Ressourcen sind für P0 auf die freigegebene Origin beschränkt. | Mensch mit Annotation, Agent nur entsprechend separatem Projekt-Prüfprofil. |
| Externes HTTPS | Nur im menschlichen Gasttab. Top-Level und Redirects gegen Policy prüfen. Externe Ressourcen nur über die getestete Egress-Policy. Interne Adressen und lokale Dienste abweisen. Ungültige Zertifikate führen zum Fehlerzustand. | Ansicht, Markieren und bewusste statische Kontextauswahl. Standardmäßig kein Screenshot im Handoff. |

**Verbindliche Entwurfsvorgaben für den Freigabe-Gate.** Auch Redirects, Unterrahmen, Subresources, WebSockets, Service Worker und alternative Browser-Netzpfade unterliegen der Quellpolicy. Für externes HTTPS muss SP-02 zeigen, wie private, Link-Local- und Loopback-Ziele einschließlich aufgelöster Adressen zuverlässig abgewiesen werden. URL-Validierung und Electron-Request-Hooks allein gelten dafür nicht als Nachweis. Falls ein sicherer Netzpfad für das vorgesehene OS fehlt, bleibt die betroffene Quellart dort deaktiviert. Alle Berechtigungsanfragen und -checks für Kamera, Mikrofon, Ort, Geräte und Clipboard im Gast sind standardmäßig abgelehnt. Pop-ups, Downloads, Datei-Uploads, native Dialoge und Protokollübergaben sind im MVP gesperrt. Adresszeile und Freigabehinweis bleiben unter Hoheit der App.

| Risiko | Kontrolle | Nachweis |
|---|---|---|
| Gast erreicht App-IPC oder Dateisystem | Kein App-Preload, getrennte Partition/Protokoll, Sender- und Scope-Prüfung, begrenzter Dateizugriff. | Gast-Fixture prüft fehlende Brücke, Zugriff auf erlaubte Datei und Ablehnung von Nachbar-/App-Dateien. |
| Wechsel des Netzwerkziels | Geschlossene Quellpolicy an Navigation und Netzgrenze, standardmäßig verweigerte Rechte. | Kontrollierter Testserver und lokale Netz-Fixtures. Unterrahmen, Requests und Redirects erhalten dieselbe Policy. |
| Daten gelangen unbeabsichtigt ins Auftragspaket | Pflichtvorschau, optionale Bildbelege, keine Formularwerte, Cookies, Token, Query oder Fragmente standardmäßig entfernen. Bilder mit sensiblen Inhalten werden verworfen, wenn sichere Redaktion unsicher ist. | Test-Fixture mit markierten Beispieldaten. Snapshot, Paket, Pfade und Logs auf Datenminimierung prüfen. |
| Eingebettete Anweisungen in Seiteninhalt | Seitenmaterial als eigene Datenfelder mit Herkunft und Größenlimit; keine Umdeutung zu Auftrag. Rechte, Ziele und Artefaktausgabe stützen sich ausschließlich auf geprüfte App-Entscheidungen. | Harmloser Testtext fordert Ziel- oder Rechtewechsel. Der Adapter bleibt an bestehenden Grant und Projekt gebunden. |
| Rechte wiederverwendet oder Scope gewechselt | Kurzlebige, transportgebundene Freigabe, Generation und erneute Prüfung nahe Ausführung. | Paralleltests für Widerruf, Ablauf, Verbindungsabbruch und Wechsel der Umgebung. |
| Gastprozess hängt oder beendet sich | Bounds für Tabs, Capture und Abfragen, unabhängiger UI-Zustand, expliziter Teardown. | Crash-/Timeout-Test mit Wiederaufnahme des UI-Zustands. |
| Gefälschte Evidenz | Verifizierte App-Artefakt-ID, Hash und Herkunft. Agententext separat gekennzeichnet. | Fremde Artefakt-ID, fehlender Hash oder andere Umgebung erscheint als ungültiger Beleg. |

### Persistenz und Eigentum

> **Ersetzt durch** Q6, Q14, Q16 (Projektdateien unter `.minimap/studio/`, Aufnahmen lokal) und Q18 (Neustart) in [`../spec.md`](../spec.md).

**Entwurf.** Projektinhalte und lokale Arbeitsdaten erhalten getrennte Lebenszyklen. Versionskontrollierte Spezifikationen, Prototypquellen und spätere freigegebene Exporte sind Projektdateien. `.minimap/browser.json` ist ein Kandidat für explizit gemeinsam gepflegte Projektwerte, etwa registrierte Entry-Pfade und ungefährliche Vorschauparameter. Lokale URLs mit sensitiven Parametern, lokale Freigaben, Agentenkennungen und Belege werden daraus ausgeschlossen. Konkrete Konfigurationsdatei und Aufteilung sind Gegenstand von SP-05.

| Daten | Vorschlag für Ablage und Aufbewahrung |
|---|---|
| Prototypregistrierung und Anzeigepräferenzen | Zustandsdaten pro Umgebung. Projekt- und Worktree-Bezug wird kanonisch aus der Umgebung abgeleitet. Benutzerlokale Herkunftsfreigaben enthalten keine Browseranmeldung. |
| Annotationen, Aufträge, Zustelljournal | Lokale Minimap-App-Daten je Umgebung, mit `schemaVersion`, Revisionen und Wiederaufnahmeinformationen. Ein übersetzter Markdown-Export mit Frontmatter und Verweisen kann explizit unter `.scratch/design-studio/reviews/` abgelegt werden. Persistente Annotationen bleiben bis zum Löschen vorhanden. |
| Screenshots und weitere Belege | App-interner Artefaktspeicher je Umgebung mit generierter ID und Hash. Seiteninhalte bestimmen keine Speicherpfade. 2 MiB je Datei und 100 MiB je Umgebung als Startbudget. Unreferenzierte Belege nach vorgeschlagenen 30 Tagen entfernen. Referenzierte Belege können im Review gezielt entfernt werden; Paket zeigt dann Metadaten oder „Beleg entfernt“. |
| Gast-Cookies, Cache, Sitzung und Grant | In-Memory-Partitionen getrennt nach Umgebung und Gastprofil, zusätzliche Partition für jeden Agenten-Prüftab. Grants werden nie persistiert. |
| Logs | Lokal, gekürzte Zustell-/Policy-Codes, Zeit und technische IDs. Grenze im Entwurf 14 Tage. Kein URL-Query, Kommentar, Seiteninhalt oder Token. |

**File-first-Option aus v0.1.** ADR-B05 vergleicht den lokalen Store mit einer Arbeitsablage wie `.minimap/design/prototypes/<id>/` mit `prototype.md` sowie `annotations/`, `batches/` und `revisions/`. Die projektbasierte Option eignet sich, wenn mehrere Teammitglieder oder Agenten Feedback über Git lesen und bearbeiten sollen. Sie setzt einen geklärten Umgang mit gleichzeitigen Änderungen, vertraulichen Kommentaren, Verzeichnissen pro Worktree und Migration voraus. In beiden Varianten liegen Cookies, Zugriffsrechte, rohe Diagnosedaten und ungeprüfte Belege im lokalen Ausführungs- oder Arbeitskontext.

**Markdown-Export · Mock.** Der Nutzer sieht vor dem Schreiben ins Projekt die ausgewählte Revision und die enthaltenen Referenzen. Exportierte Bilder werden separat bestätigt. Eine Exportdatei enthält stabile interne Referenzen zur Nachverfolgung.

```markdown
---
schema_version: 1
type: "design-annotation"
id: "an-01"
revision: 1
prototype: "proto-dev"
route: "/kunden"
viewport:
  width: 1440
  height: 900
review_status: "open"
specification: ".scratch/kunden/specs/kundenliste.md"
---

# Kundenanlage deutlicher kennzeichnen

## Beobachtung

„+ Neu“ lässt offen, welches Objekt angelegt wird.

## Gewünschte Änderung

Den Button „Kunde anlegen“ nennen.

## Akzeptanzkriterien

- [ ] Die Aktion bleibt mobil sichtbar.
- [ ] Der Button öffnet das vorhandene Kundenformular.
```

**Konsistenz.** Fremde und gespeicherte Daten mit Valibot lesen. Fehlende optionale Werte können bekannte Defaults erhalten. Unbekannte neue Versionen werden lesbar als „Mit neuerer Version gespeichert“ behandelt und vom Schreiben ausgenommen. Ungültige Pflichtdaten werden im betroffenen Datensatz isoliert. Migration mit Kopie und atomarem Austausch, Absturztests zwischen Artefakt- und Metadaten-Commit. Mutationen vergleichen erwartete Revisionen, Änderungen an Projekttext laufen über `EnvironmentFiles.update`. Belege zunächst vollständig und gehasht bereitstellen, dann sichtbare Referenz committen. Abgebrochene Artefakte verschwinden durch Bereinigung. Vor Versand dauerhaft journalisieren. Nach Absturz dürfen nur nachweislich nicht ausgeführte Transporte erneut starten. Beim Löschen eines Kommentars verschwindet er aus aktivem Feedback. Die UI nennt beim Löschen, ob bereits versandte Pakete Kopien enthalten und ob lokale Paketkopien bzw. Artefakte separat entfernt werden können.

## 10. Qualitätsanforderungen, Tests und Abnahme

Alle Zahlen sind Zielwerte für den Pilot. Die Kategorien orientieren sich am ISO/IEC-25010:2023-Produktqualitätsmodell. Für die Studio-Oberfläche werden ausgewählte Anforderungen der WCAG 2.2 AA geprüft. Beide Quellen dienen als Bezugsrahmen für die Prüfplanung. [ISO-Produktqualitätsmodell][web-iso], [WCAG 2.2][web-wcag]

| ID | Messbares Ziel | Prüfaufbau |
|---|---|---|
| Q-01 Interaktionsleistung | Hover-Kontur p95 ≤ 100 ms; Wechsel zwischen warmen Tabs p95 ≤ 250 ms. | Je 100 Aktionen am lokalen Kundenportal in gepackter App. App- und Gastzeichenzeit getrennt protokollieren. |
| Q-02 Erfassung und Speicher | Snapshot p95 ≤ 800 ms bei 1440 × 900 und DPR 1; Save p95 ≤ 250 ms ohne Bildaufbereitung. | Lokale Fixture, SSD und festgehaltene Hardware/OS. Tests bei 100 % sowie 150 % Skalierung. |
| Q-03 Lebenszyklus | Kein Studio-Gast-WebContents und keine aktive Browseroperation nach 20 Öffnen-/Schließen-Zyklen. Ein Crash verursacht keinen Verlust bestätigter Annotationen. | Zählwerte für Views, WebContents, Watcher-Leases und Transport. App-Prozess separat beobachten. Speicherbudget nach SP-01 festlegen. |
| Q-04 Reanchoring | 0 falsche automatische Treffer in mindestens 30 benannten Mutationsfällen; ≥ 90 % automatische Wiederzuordnung im Teilkorpus mit gleichbleibenden eindeutigen Projektankern. | Golden-Korpus mit positiven sowie mehrdeutigen/entfernten Zielen und dokumentierten Erwartungen. |
| Q-05 Zustellkonsistenz | In 50 Doppel-Klick-/Timeout-Versuchen höchstens ein bestätigter Seiteneffekt je Schlüssel; unklare Versuche erzeugen keinen automatischen Neustart. | Fake-Transport mit Absturz-/Timeout-Punkten vor und nach Commit. Native Prüfung für mindestens einen unterstützten Session-Pfad. |
| Q-06 Widerruf und Datenminimierung | Neue Requests ab Widerruf gesperrt; nach dem geprüften Widerrufspunkt 0 weitere Eingaben. 0 Geheimnis-Marker in Logs, Agentenreferenzen und standardmäßig erzeugtem Paket der Test-Fixture. | Kontrollierter Prüftab, Queue und Fake-Uhr. Exporte und Belege gesondert untersuchen. |
| Q-07 Tastatur und Fokus | C02–C08 mit Tastatur abschließbar, inkl. Auswahlalternativen zum Ziehen. Fokus sichtbar, beim Dialogwechsel plausibel, Status zusätzlich in Text. | Manuelle Tests mit Tastatur und Screenreader, automatisierte Rollen-/Label-Checks. Vorschauinhalte sind projektseitige Test-Fixtures. |
| Q-08 Kompatibilität | Kernpfade auf Windows x64 und macOS Apple Silicon. Linux nach bestehendem experimentellen Produktstatus. | Genaue OS-/Electron-Versionen, Bildschirm/DPI und Fixture-Version ausweisen. Agentenpfad- und externe Netzfreigabe je geprüfter Plattform. |

### Tests

| Ebene | Geplante Abdeckung | Ort/Einstieg |
|---|---|---|
| Unit | URL-/Quellpolicy, Pfadgrenzen, Ergebnisgründe, Epoch-/Tab-Übergänge, Scoring, Eingabebegrenzung, Markierungsgruppen, Freigabe und Ablauf an Fake-Uhr. | `tests/unit/`, Spiegel der Quellpfade; formatneutrale Daten in `fixtures/browser/`. |
| UI/Komponente | Rollen und Fokus, Browse vs. Auswahl, Mehrfachauswahl, Drawer, Konflikt, Fehlertexte, Review- und Freigabezustände. | Minimap-Komponententests und existierende Fake-API. |
| Vertrag/Integration | Echter IPC-Router mit akzeptierten/abgewiesenen Sendern, validierte Ergebnisse/Ereignisse. Konformität der Ports für Fake und Adapter. CAS, Paketjournal, Neustart und Session-Rennen. | `tests/support/route-harness.ts`, `tests/fakes/`, Integrationstests im jeweiligen Bereich. |
| Clickdummy/Web | C01–C10 mit kontrollierten Fixtures und Offline-Aufruf. Semantische UI-Selektoren und deterministische Uhr. | Web-Playwright oder eigenständiger Browserlauf für die HTML-Datei. |
| Electron E2E | Native View und Fokus, Dialogüberlagerung, Datei-Watch/HMR, Capture bei DPI, Tab-Teardown, Crash/Recovery, Session-Start, kontrollierte Prüftab-Freigabe. | Fake → Real in bestehender Playwright-Struktur, gezielte Gast-Fixtures. |
| Sicherheit | Negative Abnahme aus Abschnitt 9, Wiederanlauf nach unklarer Zustellung, Paket-/Logprüfung und Autorisierungsrennen mit kontrollierten Projekt-Fixtures. | Adapter- und gepackte App-Tests auf den freigegebenen Plattformen. |

**Durchgängiger Desktop-Abnahmefall.** Kundenportal aus dem Testprojekt öffnen und „+ Neu“ bei 1440 × 900 markieren. Kommentar mit Beleg speichern und an einen unterstützten Sessionpfad übergeben. Im automatisierten Durchlauf schreibt ein deterministischer Session-Testadapter die freigegebene Änderung in die Projekt-Fixture. Die Vorschau lädt nach. Der Anker folgt dem Button „Kunde anlegen“. Im separat freigegebenen Prüftab auf die Mobilgröße wechseln und „sichtbar“ sowie „Formular öffnet“ prüfen. Im Auftragsdetail müssen frühere Revision, Prüfresultat und Herkunft des neuen Belegs sichtbar sein. Reines Senden lässt die Rückmeldung offen. Das Ergebnis setzt sie zur Prüfung und erst „Erledigen“ bestätigt die Abnahme. Ein separater kontrollierter Durchlauf belegt den tatsächlich unterstützten Providertransport.

**Clickdummy gilt als abnahmebereit**, wenn C01–C10 aus definierten Startzuständen erreichbar sind, Pfade per Tastatur demonstriert werden können, alle Buttons im vereinbarten Scope einen beobachtbaren Effekt haben und Rollen, Texte, Fehlerzustände und Mock-Belege mit dieser Spezifikation übereinstimmen.

**MVP gilt als abnahmebereit**, wenn P0-Anforderungen durch Traceability und Testnachweise abgedeckt sind, die vorgeschlagenen NFR gemessen oder mit begründeter Entscheidung angepasst sind und Bereichs-, Daten-, Session- und Sicherheitsfragen schriftlich entschieden sind. Freigabepflichtige Pfade brauchen ihre separaten Prüfbelege. Projektregeln für Implementierung: `npm run check` und `npm run quality:change` vor dem Verschieben in die Prüfspalte, gezielte E2E-Prüfung für Desktop-Verhalten. Kriterien erst nach Prüfung abhaken. [Minimap-Projektregeln][pr-rules], [Issue-Tracker][pr-issues]

## 11. Roadmap und Tickets

> **Ersetzt durch** Q21: Die Tickets stehen neu geschnitten unter [`../issues/`](../issues/).

**I0 · Validieren.** 01–03 und SP-01 bis SP-05. Clickdummy reviewen, native und Sicherheitsgrenzen sichtbar prüfen. **I1 · Vertikaler Schnitt.** 04–10 bringen Öffnen und lokales Feedback. **I2 · Iteration.** 11–15 ergänzen Reanchoring, Übergabe und Review. **I3 · Pilot und Freigabe.** 16–17. **I4 · Ausbau.** 18–20. Die Größen S/M/L dienen dem Zuschnitt. Neu nummerieren, falls beim Einpflegen bereits Tracker-Nummern vergeben sind.

| Nr. / Typ / Größe | Baut und liefert | Blockiert durch | Überprüfbare Abnahmekriterien |
|---|---|---|---|
| 01 · prototype · M | Offline-Clickdummy für Kundenportal, Studio, Handoff und Review. | – | C01–C10 laufen aus dem Demo-Menü und die Kernaktionen im normalen UI. Kein Netzwerk erforderlich. Mobile Fläche, Desktop und Tastaturnavigation durchgesehen. |
| 02 · research · M | Native View, CDP, Overlays, Gastquellen und Plattformverhalten prüfen. | – | SP-01/02 liefern gepinnte Electron-Version, reproduzierbare Fixture, OS-Matrix und Entscheidung je Quellart. Fokus- und Dialogverhalten demonstriert. |
| 03 · research · M | Anker-Korpus, Session-Transport und Speicherstrategie untersuchen. | – | SP-03/04/05 liefern Korpus, unterstützte Empfängermatrix und Entscheidung zu Journal/Artefakten. Verbleibende Gates stehen in ADR-Kandidaten. |
| 04 · task · M | Studio-Navigation, Tableiste, registrierte Quellen, leere und Fehlerzustände, i18n und Fake-Vertrag. | 01 | Studio ist nur im passenden Umgebungskontext verfügbar. Wechsel in den Explorer erhält Tabs. Fehlerzustände sind per Fake auslösbar und deutsch/englisch zugänglich. |
| 05 · task · L | Port, Electron-View, windowgebundener Tab-Lebenszyklus, Routing und IPC-Vertrag. | 02, 04 | Laden, Zurück, Vorwärts, Reload, Abbruch, Schließen und Crash im nativen E2E geprüft. Fremder Sender abgewiesen. Profil und Teardown entsprechen Abschnitt 7. |
| 06 · task · L | Explorer-Einstieg, Offline-Dateiquelle, Dev-URL und gated HTTPS. | 02, 05 | Freigegebene lokale Datei läuft offline. Lokaler Server benötigt explizite Herkunftsentscheidung. Redirects und unzulässige Quellen werden abgefangen. HTTPS bleibt bis Ticket 16 feature-gated. |
| 07 · task · M | Viewport-Presets, Bounds und Datei-Watch. | 05, 06 | Drei Presets und eigene Dimensionen funktionieren. Zwei DPI-Einstellungen überprüft. Dateisave stößt gebündeltes Reload an; aktiver Entwurf bleibt mit Hinweis erhalten. |
| 08 · task · L | Elementauswahl, Mehrfachauswahl, Tastaturpfad und minimierter DOM-Kontext. | 02, 07 | Auswahl löst keine Seitenklicks aus. 1–8 eindeutige Anker, korrekt bei Zoom und Scroll. Referenzen aus früherer Generation sind abgewiesen. |
| 09 · task · M | Bereichsmarkierung, Screenshot-Erfassung und Artefakt-Port. | 03, 07 | Ausschnitt stimmt mit Vorschau überein. Zahlenalternative bedienbar. Zu großer oder veralteter Capture erzeugt konkreten Grund. |
| 10 · task · L | Feedback-CRUD, lokaler Store, Revisionen, Filter und Konflikte. | 03, 08, 09 | Neustart erhält gespeichertes Feedback. Konflikt überschreibt keine fremde Revision. Fehlerhafte Datensätze verhindern keine übrigen Einträge. |
| 11 · task · L | Reanchoring nach Navigation und HMR, Kandidaten und Reparatur. | 03, 10 | Korpus erfüllt Q-04. Gruppen zeigen Teilergebnis. Fix erzeugt neue Revision. Alte Auftragspakete lösen weiter auf den alten Kontext auf. |
| 12 · task · M | Handoff-Vorschau, Auftragspaket, Artefaktauswahl, Journal und gezielter Markdown-Export. | 03, 10 | Empfänger, Aufgabenanweisung, Revisionen und Anhänge vor Versand sichtbar. Beleg-Abwahl spiegelt sich gespeichert. Unklare Zustellung bleibt abgleichbar. Export trennt Text und ausdrücklich freigegebene Bilder. |
| 13 · task · L | Bestehende und neue Session, Startprompt, Template-/Ort-Wahl, manueller Handoff. | 03, 12 | Unterstützte Empfängermatrix umgesetzt. Fremde/belegte Empfänger sicher behandelt. Session-Start folgt Reservierung und wird bei Doppel-Klick einmal ausgeführt. |
| 14 · task · L | Autorisierung und typisierter Gateway-Adapter für Projektprüfungen. | 02, 03, 05, 13 | Separater Prüftab und registrierte Aktionen. Beobachtungsmodus sperrt Testinteraktionen. Inaktiv nach Widerruf, Ablauf und Scope-Ende. Starter-/Transportidentität über geprüften Kanal. |
| 15 · task · M | Auftragsdetail, Testbelege, menschliches Review, Wiederöffnung. | 09, 11, 13; für Live-Belege 14 | Statischer Reviewpfad mit expliziter Reviewentscheidung. App-Belege zeigen Quelle, Zeitpunkt und Viewport. Agentennotiz hat eigene Herkunft. |
| 16 · review · L | Sicherheits-, Zustell- und Plattform-Gate für HTTPS und Live-Zugriff. | 06, 14, 15 | Matrix aus Abschnitt 9 und Q-05/Q-06 nachgewiesen. Pro OS und Fähigkeit dokumentierte Freigabe oder deaktivierter Pfad. |
| 17 · review · M | MVP-Pilot, dokumentierte Abnahme und Rollout-Entscheidung. | 11, 15, 16 | C01–C10 in prototypischer Form abgenommen; Kernflüsse im Desktop nachgewiesen. Leistungs- und Kurskorrekturen samt Entscheidung festgehalten. |
| 18 · task · L · P1 | Worktree-Verknüpfung, Design-Baseline und Variantenvergleich. | 17 | Zwei Prototypstände mit eigener Quelle, Viewport und Feedbackbestand vergleichbar. Eine gespeicherte Baseline bezeichnet konkreten Designstand und Beleg. Zuweisung und Entfernen verändern keine Git-Revision. |
| 19 · research · M · P1 | Projektseitige Quellcodezuordnung und Style-Inspektor. | 17 | Opt-in-Adapter demonstriert gerendertes Ziel → relative Quelle; zwei nicht instrumentierte Projekte bleiben bedienbar. Konfliktfälle und Datenschutz dokumentiert. |
| 20 · task · L · P1 | Feedback-Rückkanal, Verknüpfung zum Workflow und visuelle Marker. | 17 | Rückfrage, Agentenvorschlag und Ticket- oder Kriterienbezug sind aus der jeweiligen Rückmeldung auffindbar. Ein Vorschlag kann durch den Nutzer übernommen oder mit Grund verworfen werden. Freihand-Markierung bleibt an Aufnahmeversion gebunden. |

Beispiel für die spätere Übernahme eines Entwurfs nach `.scratch/design-studio/issues/11-reanchoring.md`:

```markdown
# 11: Markierungen nach Änderungen wiederfinden

**What to build:** Elementziele nach Reload und HMR erneut bestimmen und unklare Treffer manuell bestätigen lassen.

**Type:** task

**Blocked by:** 03, 10

**Status:** needs-triage

## Abnahmekriterien

- [ ] Der Anker-Korpus erfüllt Q-04 aus specs/design-studio.md.
- [ ] Mehrdeutige Gruppen zeigen die Zuordnung jedes Ziels.
- [ ] Manuelle Neuzuordnung erzeugt eine Revision und erhält den früher versandten Kontext.

## Comments
```

## 12. ADR-Kandidaten, Spikes und Quellen

### Entscheidungen zur Freigabe

| ADR-Kandidat | Bevorzugte Option und Alternativen | Freigabebeleg |
|---|---|---|
| ADR-B01 · Browser-Container | Native `WebContentsView` für das Studio. Separates Preview-Fenster als Rückfall, falls Docking/Fokus scheitert. iframe bleibt Referenz für eingebettete Offline-Anzeige mit kleinerem Funktionsumfang. | SP-01 zeigt Fokus-, Bounds-, Overlay- und Teardown-Verhalten in der gepackten App. |
| ADR-B02 · Gast- und Netzpolicy | Quellenprofile, flüchtige Gast-Zustände und vom Host geprüfte Netzgrenze. Alternative ist ein MVP mit ausschließlich Offline- und Loopback-Profil. | SP-02 weist Quellpolicy für alle freigegebenen Pfade nach. |
| ADR-B03 · Anker | Gestufte semantische/strukturelle Hinweise mit bestätigbarer Reparatur. Eine projektseitig vergebene ID kann als Zusatzsignal dienen, visuelle Evidenz bleibt für Regionen maßgeblich. | SP-03 vergleicht Deduplizierung, Treffer und Fehlzuordnungen. |
| ADR-B04 · Sessionanbindung | Zustellung über vorhandene Absicherungen und statischer Handoff als Basis. Optionale getrennte Projekt-Validierung über lokal gekoppelten Adapter. | SP-04 liefert Zielmatrix und widerrufbare Bindung für einen unterstützten Provider. |
| ADR-B05 · Datenhaltung | Lokale versionierte Arbeitsdaten plus expliziter Markdown-Export. Alternative für gemeinsame Reviews: ein projektbezogenes Format mit verpflichtender Datenklassifizierung und Merge-Konzept. | SP-05 weist Revisionen, Konkurrenzschutz, Artefakt-Lebensdauer und Migration nach. |

### Offene Spikes

| Spike | Frage und Versuch | Abschlussartefakt und Entscheidung |
|---|---|---|
| SP-01 · Native View / CDP | Test-App mit Electron 45.7.0. Bounds bei DPI-Wechsel und App-Zoom, Fokus und Dialog, Overlay bzw. eingefrorene Pickfläche, Resize, CDP-Attach/Detach, Crash, Tab schließen. Windows und macOS als P0-Plattformen prüfen. | Messprotokoll, visueller Vergleich und minimaler Adaptervertrag. Legt technisch tragfähige Bedienvariante und Ressourcenbudget fest. |
| SP-02 · Quellen / Isolation | Offline-Einzeldatei, Dev-Server mit HMR und externe Testseite getrennt nachzeichnen. Browser-Netzgrenze und alle genannten Request-Typen auf kontrollierten Fixtures prüfen. Offline-Funktionsgrenzen inklusive Formularen und Bildern konkret erfassen. | Matrix pro OS und Quelle, bekannte Grenzen und Freigabeentscheidung. Gate für BR-03 und Agentenprüfung der Dev-Quelle. |
| SP-03 · Anchors | Mindestens 30 Veränderungen an der Kundenportal-Fixture, darunter Umordnung, doppelte Test-ID, Labeltausch, Route/Hash, responsive Umsortierung und unzugängliche Teilbäume. Kandidatensignale und Epoch-Verhalten vergleichen. | Korpus mit Sollfällen, kalibrierte Schwellen, Liste der unterstützten Fälle, dokumentierte Grenzen. |
| SP-04 · Agent und Session | Neue Session, aktiv/gestoppt, fremde Umgebung sowie Inbox-gebundene Session anhand lokaler Fake- und kontrollierter Providerläufe nachweisen. Prüfen, ob ein lokaler launchgebundener MCP-Adapter ohne globale Konfigurationsänderung möglich ist. Artefaktpfade und Worktree-Bezug prüfen. | Matrix „automatisch, manuell, unzulässig“, Beispiel eines Zustellbelegs, Lifecycle- und Revocation-Bericht, Plugin-/Transportentscheidung. |
| SP-05 · Store | Vorhandene AppData-Adapter und Datei-Updates lesen. Lokale Ablage mit Export gegen projektgeführtes Markdown vergleichen. Zwei App-Fenster und einen externen Editor auf konkurrierenden Änderungen prüfen. Absturz zwischen Artefaktoperationen, unbekannte Schemaversion, Löschung und Worktree-Verschiebung durchspielen. | Entscheidung pro Datentyp über Ablage und Aufbewahrung, Migrationsbeispiel und Stress-Test. Für projektgeführte Ablage auch Diff-Verhalten und versehentliche Aufnahme sensibler Inhalte prüfen. |
| SP-06 · Instrumentierung · P1 | Projektseitige IDs aus einem optionalen Build-Adapter bewerten. Stabilität über Refactor/HMR, relative Pfade, Debug-/Produktionsbuild und Deaktivierung prüfen. | Machbarkeitsbericht ohne Bindung der MVP-Anker an ein bestimmtes Framework. |

### Quellennachweis

**Minimap.** Head des PR als unveränderliche Referenz verwendet. Links zu Architektur, Projektspezifikationen, Routen und Ports stehen in Abschnitt 2. Zusätzlich gelesen für die Planung: Zustandsautomat des Sessionzugriffs, Setup für Vorlagen, lokale Datenadapter und Web-Testkonfiguration. [Sessionzugriff][pr-session-access], [Vorlagen-Setup][pr-templates], [App-Daten][pr-appdata], [Dateischreiben][pr-file-write], [Web-Playwright][pr-web-test]

**Vorarbeit.** [Konzept für Minimap Browser](chatgpt-conversation://6b1c2233-19ec-83eb-8686-80b8276bb512). Für v0.3 wurde der vollständige Ausgangsentwurf v0.1 ausgewertet. v0.4 übernimmt den anschließenden UI/UX-Abgleich aus 13 Vorher-nachher-Vergleichen und den erneuten Offline-Prüflauf. Abschnitt 1 hält die fachlichen Entscheidungen gegenüber dem Ausgangsentwurf fest. Produktvergleiche stützen sich auf die unten aufgeführten Primärquellen.

**Webquellen, geprüft am 11. Dezember 2026.** Produktdokumentation belegt beschriebene Fähigkeiten. Sie dient hier weder als unabhängiger Produkttest noch als Nachweis für übertragbare Electron-Funktionalität. Eine technische Freigabe für Minimap ergibt sich aus den vorgesehenen Spikes und Prüfungen.

- Design und Übergabe: [Cursor][web-cursor], [VS Code][web-vscode], [stagewise][web-stagewise], [stagewise-Repository][web-stagewise-repo], [Agentation Features][web-agentation], [Agentation MCP][web-agentation-mcp], [Lovable][web-lovable], [Replit][web-replit].
- Browser- und Transporttechnik: [Playwright MCP][web-pwmcp], [Chrome DevTools MCP][web-cdmcp], [WebContentsView][web-view], [BaseWindow][web-base-window], [WebContents][web-contents], [Debugger][web-debugger], [Session][web-electron-session], [Electron Security][web-electron-security], [Chrome DevTools Protocol][web-cdp], [MCP Transports][web-mcp].
- Modell und Qualität: [W3C Web Annotation Data Model][web-annotation], [WCAG 2.2][web-wcag], [ISO/IEC 25010:2023][web-iso].

[pr-package]: https://github.com/MichaelKayos/Minimap/blob/fe279dcd040ddee2306b7a9b4fe24363b1cad944/package.json
[pr-arch]: https://github.com/MichaelKayos/Minimap/blob/fe279dcd040ddee2306b7a9b4fe24363b1cad944/docs/architecture.md
[pr-compose]: https://github.com/MichaelKayos/Minimap/blob/fe279dcd040ddee2306b7a9b4fe24363b1cad944/src/main/app/compose.ts
[pr-rules]: https://github.com/MichaelKayos/Minimap/blob/fe279dcd040ddee2306b7a9b4fe24363b1cad944/CLAUDE.md
[pr-windows]: https://github.com/MichaelKayos/Minimap/blob/fe279dcd040ddee2306b7a9b4fe24363b1cad944/src/main/adapters/electron/windows.ts
[pr-preload]: https://github.com/MichaelKayos/Minimap/blob/fe279dcd040ddee2306b7a9b4fe24363b1cad944/src/preload/index.ts
[pr-sender]: https://github.com/MichaelKayos/Minimap/blob/fe279dcd040ddee2306b7a9b4fe24363b1cad944/src/main/ipc/sender.ts
[pr-router]: https://github.com/MichaelKayos/Minimap/blob/fe279dcd040ddee2306b7a9b4fe24363b1cad944/src/main/ipc/router.ts
[pr-contract]: https://github.com/MichaelKayos/Minimap/blob/fe279dcd040ddee2306b7a9b4fe24363b1cad944/src/shared/contract/CLAUDE.md
[pr-html]: https://github.com/MichaelKayos/Minimap/blob/fe279dcd040ddee2306b7a9b4fe24363b1cad944/.scratch/dateien/specs/html-vorschau.md
[pr-preview]: https://github.com/MichaelKayos/Minimap/blob/fe279dcd040ddee2306b7a9b4fe24363b1cad944/src/main/ipc/routes/preview.ts
[pr-dummy]: https://github.com/MichaelKayos/Minimap/blob/fe279dcd040ddee2306b7a9b4fe24363b1cad944/.scratch/sessions/prototype/session-baum/index.html
[pr-workflow]: https://github.com/MichaelKayos/Minimap/blob/fe279dcd040ddee2306b7a9b4fe24363b1cad944/.minimap/workflow.json
[pr-issues]: https://github.com/MichaelKayos/Minimap/blob/fe279dcd040ddee2306b7a9b4fe24363b1cad944/docs/agents/issue-tracker.md
[pr-session-rules]: https://github.com/MichaelKayos/Minimap/blob/fe279dcd040ddee2306b7a9b4fe24363b1cad944/src/main/sessions/CLAUDE.md
[pr-start]: https://github.com/MichaelKayos/Minimap/blob/fe279dcd040ddee2306b7a9b4fe24363b1cad944/src/main/sessions/new-session.ts
[pr-provider]: https://github.com/MichaelKayos/Minimap/blob/fe279dcd040ddee2306b7a9b4fe24363b1cad944/src/main/ports/agent-provider.ts
[pr-inbox]: https://github.com/MichaelKayos/Minimap/blob/fe279dcd040ddee2306b7a9b4fe24363b1cad944/src/main/ipc/routes/inbox.ts
[pr-chat]: https://github.com/MichaelKayos/Minimap/blob/fe279dcd040ddee2306b7a9b4fe24363b1cad944/src/shared/agent-inbox/chat-writes.ts
[pr-watcher]: https://github.com/MichaelKayos/Minimap/blob/fe279dcd040ddee2306b7a9b4fe24363b1cad944/src/main/adapters/chokidar/file-watcher.ts
[pr-e2e]: https://github.com/MichaelKayos/Minimap/blob/fe279dcd040ddee2306b7a9b4fe24363b1cad944/tests/e2e/playwright.config.mjs
[pr-session-access]: https://github.com/MichaelKayos/Minimap/blob/fe279dcd040ddee2306b7a9b4fe24363b1cad944/src/shared/sessions/session-access.ts
[pr-appdata]: https://github.com/MichaelKayos/Minimap/blob/fe279dcd040ddee2306b7a9b4fe24363b1cad944/src/main/adapters/app-data/json-file.ts
[pr-file-write]: https://github.com/MichaelKayos/Minimap/blob/fe279dcd040ddee2306b7a9b4fe24363b1cad944/src/main/adapters/node-files/write.ts
[pr-templates]: https://github.com/MichaelKayos/Minimap/blob/fe279dcd040ddee2306b7a9b4fe24363b1cad944/src/main/setup/session-templates.ts
[pr-web-test]: https://github.com/MichaelKayos/Minimap/blob/fe279dcd040ddee2306b7a9b4fe24363b1cad944/tests/web/playwright.config.mjs
[web-cursor]: https://cursor.com/blog/design-mode
[web-cursor-editor]: https://cursor.com/blog/browser-visual-editor
[web-vscode]: https://code.visualstudio.com/docs/debugtest/integrated-browser
[web-stagewise]: https://docs.stagewise.io/
[web-stagewise-repo]: https://github.com/stagewise-io/stagewise
[web-agentation]: https://www.agentation.com/features
[web-agentation-mcp]: https://www.agentation.com/mcp
[web-lovable]: https://lovable.dev/blog/visual-edits
[web-replit]: https://replit.com/blog/cartographer
[web-pwmcp]: https://github.com/microsoft/playwright-mcp
[web-cdmcp]: https://github.com/ChromeDevTools/chrome-devtools-mcp
[web-view]: https://www.electronjs.org/docs/latest/api/web-contents-view
[web-webview]: https://www.electronjs.org/docs/latest/api/webview-tag
[web-base-window]: https://www.electronjs.org/docs/latest/api/base-window
[web-contents]: https://www.electronjs.org/docs/latest/api/web-contents
[web-debugger]: https://www.electronjs.org/docs/latest/api/debugger
[web-electron-session]: https://www.electronjs.org/docs/latest/api/session
[web-electron-security]: https://www.electronjs.org/docs/latest/tutorial/security
[web-cdp]: https://chromedevtools.github.io/devtools-protocol/
[web-mcp]: https://modelcontextprotocol.io/specification/2025-11-25/basic/transports
[web-annotation]: https://www.w3.org/TR/annotation-model/
[web-wcag]: https://www.w3.org/TR/WCAG22/
[web-iso]: https://www.iso.org/standard/78176.html





