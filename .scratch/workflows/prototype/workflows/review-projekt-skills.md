# Review: Projekt-Skills im Workflow-Clickdummy

Stand 20.12.2026 · `impeccable critique`, zwei getrennte Prüfungen (A: Designreview, B: Detektor und Browser) · Gegenstand: [clickdummy.html](clickdummy.html), Einträge 5–16 ([README](README.md#projekt-skills-als-workflows))

**Ergebnis: 22/40, „Acceptable“.** Die Bibliothek, die Dialoge und der Entscheidungsdialog halten das Designsystem. Auf der Arbeitsfläche liest man einen Skill-Workflow aber nur als Folge gleicher Kästen: Typ, Agent, Skill, Befehl und Bedingungen verschwinden bei der Zoomstufe, auf die die Ansicht einpasst. Die wichtigsten Lücken liegen im Editor selbst (Abschnitt [Editor-Bedarf](#editor-bedarf)): Aufrufe anderer Workflows, Parallelität über eine Liste, menschliche Aufgaben mit benannten Ausgängen und typisierte Eingaben.

**Nachtrag 20.12.2026:** Die Befunde des Clickdummys F1, F3, F5, F12, F13 (Daten), F14, F15, F16, F23, F26, F28, F29, F31 und F33 sind im Clickdummy behoben (Commit „Clickdummy poliert nach Review“). Offen bleiben:
- Bei kompaktem Zoom brechen lange Einzelwörter mitten im Wort um („Kundensti-mme“).
- In Eintrag 15 kreuzt bei 1030 px im Simulationsmodus eine Linie die Beschriftung „Aufteilen“.
- Im Kompaktmodus fehlen Agentzeile und Befehlskopf.

Die Befunde der Art EDITOR stehen als Tickets 37–50 im Backlog.

## Gesehen und abgeleitet

- **Gerendert (A):**
  - Bibliothek als Galerie und Liste bei 1280 und 700 px, auch mit Last.
  - Editor für die Einträge 5–9 und 13–16, eingepasst und bei 80 %.
  - Inspektor an Agent-, Service- und Teilprozess-Knoten.
  - Simulation `sim=5&scenario=1` bis „Überarbeiten“.
  - Läufe #35 und #34 samt Bericht, Versionen, Startdialog und „Prüfen“.
  - Keine Schrift unter 12 px gemessen.
- **Detektor (B):** CLI ohne Befund. URL-Scans und Overlay liefen in 7 Zuständen über `http://127.0.0.1`; Bilder bei 1280, 1030 und 700 px.
- **Nur aus dem Quelltext:** die Zoomschwellen (Beschriftung ab `z>=.55`, kompakt unter 0,72), die fest verdrahteten Bahnen und der Vergleich mit dem Editor unter `src/renderer/src/components/workflows/`.

## Heuristiken

| # | Heuristik | Wert | Befunde für den nächsten Punkt |
|---|---|---|---|
| 1 | Sichtbarkeit des Zustands | 2 | F3, F5, F8, F17 |
| 2 | Passung zur Welt | 2 | F4, F6, F12, F22 |
| 3 | Kontrolle und Freiheit | 3 | F8 |
| 4 | Konsistenz | 2 | F1/F21, F15, F16, F28 |
| 5 | Fehlervermeidung | 2 | F11, F10, F13, F2 |
| 6 | Wiedererkennen statt Erinnern | 2 | F1, F2, F9 |
| 7 | Flexibilität und Effizienz | 2 | F18, F32, F19 |
| 8 | Ästhetik und Reduktion | 3 | F14, F23, F29 |
| 9 | Fehler erkennen und beheben | 2 | F6, F11, F24 |
| 10 | Hilfe und Doku | 2 | F32 |
| | **Summe** | **22/40** | Acceptable |

## Eigenständigkeit

- **Rahmen:** Er ist Minimap: Status steht immer als Wort, es gibt einen hellen Knopf je Ansicht, keine Schatten und Hierarchie über das Gewicht.
- **Arbeitsfläche:** Sie wirkt bei Einpassung wie generisches BPMN. Nirgends steht dort „hier läuft ein Agent mit Skill X“ oder „hier läuft `npm run check:fast`“, und genau das unterscheidet einen Agenten-Workflow von einem Geschäftsprozess. Die Daten sind vorhanden: Bei 80 % erscheinen Symbol und Agent, im Inspektor steht der Befehl. Die Grundansicht wirft sie weg.
- **Detektor:** Er fand nichts Echtes.
  - `gray-on-color` an `button.view-row > small` (die Zahl in der Seitenleiste): `--muted` auf `--selected` sind Tokens aus DESIGN.md mit etwa 5,7:1, also keine Abweichung.
  - `design-system-color` an `hr`: ein Fehlalarm, weil der Detektor die Vorgabe-Outline des Browsers liest.
- **Übereinstimmung:** Beide Prüfungen sehen dasselbe Bild. B belegt mit Bildern, was A als F1 und F14 bewertet: abgeschnittene Namen ab 55 %, nur noch Symbole bei 26–30 % und 700 px, und Kanten, die durch „Sammeln“ und über Zweige laufen.

## Was trägt

1. **Der Entscheidungsdialog nennt Folgen.**
   - Jede Antwort zeigt ihr Ziel („Überarbeiten → Entwurf bauen“).
   - Der Knopftext folgt der Wahl.
   - Nichts ist vorausgewählt.
   - Nach der Rückgabe nennt die Leiste „Erneut erforderlich · …“.
2. **Das Designsystem hält auf großer Fläche.** Es gibt nichts unter 12 px, Statuswörter stehen an jedem Punkt, und die Vorschauen sind das echte Modell.
3. **Der Startdialog ist ehrlich über Wirkungen.** Er zeigt Befehle, Agenten und Rechte als einzelne Häkchen.

## Wichtigste Probleme

- **[F1 · P1] Bei Einpassung unlesbar.**
  - Typsymbol, Agentzeile und Ja/Nein fehlen; Namen sind nach etwa 9 Zeichen abgeschnitten.
  - Folge: Wer einen Skill verstehen will, muss zoomen, bis er nicht mehr passt.
  - Fix: Typmarke und Bedingungen immer zeigen, Namen auf zwei Zeilen umbrechen. Die Einpassung ignoriert den Inspektor.
  - Befehl: `/impeccable layout`.
- **[F2 · P1] Ein Teilprozess sagt nicht, was er aufruft.**
  - Beispiele: UI-Clickdummy → Feature umsetzen → Ticket umsetzen, Idee→PR mit vier Aufrufen. Das Ziel ist nirgends sichtbar oder wählbar.
  - Fix: Auswahl „Ruft auf“ mit Version, Ziel am Knoten, „Öffnen“, im Monitor die Kindläufe.
  - Befehl: `/impeccable shape`.
- **[F3 · P1] Ein wartender Knoten ist blau statt amber.** Die Auswahl gewinnt gegen den Status (Colour-Is-State). Fix: Der Statusrahmen gewinnt; die Auswahl wird ein eigener Außenring. Befehl: `/impeccable polish`.
- **[F4 · P1] Eingaben sind nicht typisiert.**
  - Der Start fragt nur „Feature-Name“, vorbelegt mit dem Workflownamen; `{{ticket}}` wird nie abgefragt.
  - Fix: Eingaben aus allen Platzhaltern ableiten, mit Auswahl über `.scratch/`. Ungebundene Platzhalter verhindern den Start.
  - Befehl: `/impeccable harden`.
- **[F5 · P1] Lauf #35 zeigt „Läuft“ und zugleich „Fortsetzen“.** Fix: Im Lauf „Pause“, „Fortsetzen“ nur im pausierten Zustand. Befehl: `/impeccable polish`.

## Personas

- **Alex (Vielnutzer):**
  - Muss zoomen und den Inspektor öffnen, um Agent und Befehl zu sehen.
  - Es gibt keine Suche, keine Pfeiltasten entlang der Kanten und keine Kürzelübersicht.
  - Der wandernde Knopf „Schritt“ startet den Lauf versehentlich.
- **Sam (Tastatur und Screenreader):**
  - Die 23 Tab-Stopps laufen in Datenreihenfolge.
  - Ja/Nein steht nur im aria-label der Kante.
  - Wartend und gewählt unterscheiden sich nur durch Farbe, und dazu die falsche.
- **Riley (Grenzfälle):**
  - „Überarbeiten → —“ wird angeboten.
  - „Gültig“ trotz ungebundener Bedingungen und leerem Teilprozess.
  - Vier Artefakte heißen `findings.md`.
- **Skill-Autor:in:**
  - Nichts verbindet Workflow und `SKILL.md`; die Schritte wiederholen nur ihren Namen.
  - Wenn Skill und Workflow auseinanderlaufen, merkt es niemand.
- **Orchestrierende Entwickler:in:**
  - Lauf #35 zeigt nicht, welche Tickets der Welle laufen oder wo man gebraucht wird.
  - Der Entscheidungsgrundlage fehlen die Befunde der Reviewer.
  - Ein fertiges Review sagt nicht, was herauskam.

## Alle Befunde

[DUMMY] betrifft nur den Clickdummy. [EDITOR] ist eine Fähigkeit, die der Workflow-Editor der App verbessern oder bieten sollte.

| ID | P | H | Wo | Was | Fix | Art |
|---|---|---|---|---|---|---|
| F1 | P1 | 6 | Editor eingepasst (55 %) | Typ, Agent, Ja/Nein fehlen; Namen nach ca. 9 Zeichen abgeschnitten | Typmarke und Bedingung immer, zweizeilige Namen, Einpassung ohne Inspektor | DUMMY |
| F2 | P1 | 6/5 | Teilprozesse (Feature umsetzen, Welle bauen, Plan umsetzen, Clickdummy) | Aufrufziel weder sichtbar noch wählbar | „Ruft auf“ mit Version, Ziel am Knoten, „Öffnen“; in `src` sind `calledWorkflowId`/`calledVersion` Freitext | DUMMY + EDITOR |
| F3 | P1 | 1 | `sim=5`, „Fragen klären“ wartet | wartender Knoten blau (Auswahl schlägt Status) | Statusrahmen gewinnt, Auswahl als Außenring | DUMMY |
| F4 | P1 | 2 | Start „Ticket umsetzen“, Bericht #34 | nur „Feature-Name“ = Workflowname, `{{ticket}}` nie abgefragt | typisierte Eingaben aus Platzhaltern, Auswahl über `.scratch/` | EDITOR |
| F5 | P1 | 1 | Lauf #35 | „Läuft“ mit aktivem „Fortsetzen“ | im Lauf „Pause“ | DUMMY |
| F6 | P2 | 2/9 | `sim=5`, erste Mensch-Aufgabe | „Ergebnis übernehmen?“ ohne Ergebnis; „Überarbeiten → —“ | Arten Fragen, Freigabe, Wahl; kein Ausgang ohne Ziel | EDITOR |
| F7 | P2 | 4 | Abnahme, Übergabe, Empfehlung, Abnehmen | jede Entscheidung braucht Mensch-Aufgabe plus Gateway | Ausgänge als benannte Wege an der Mensch-Aufgabe | EDITOR |
| F8 | P2 | 1 | `sim=5` nach „Überarbeiten“ | Zähler springt auf 2/11, kein Durchlauf, Kommentar nicht weitergegeben | Durchlaufnummer, genommene Kante hervorheben, Kommentar als Eingabe | EDITOR + DUMMY |
| F9 | P2 | 6 | Dialog an „Abnahme“ | Grundlage zeigt nur „Detektor · result“ | Ausgaben aller eingehenden Zweige mit Links | EDITOR |
| F10 | P2 | 5 | Bericht #34 | vier Artefakte `findings.md` | eindeutige Ausgaben je Knoten, Warnung bei Kollision | EDITOR |
| F11 | P2 | 5 | „Prüfen“ an Produkt-Intelligence | „Gültig“ trotz freier Bedingungen und leerem Teilprozess | Bedingungen als Ausdrücke über Ausgaben, „sonst“, Prüfung auf Abdeckung, Ziele, Zyklen | EDITOR |
| F12 | P2 | 2 | Inspektor „Detektor“ (Service) | Modellwahl und Agenten an einem Shell-Befehl; Knoten zeigt „Service“ statt Befehl | cwd, env, Timeout, Exit-Code-Wege, stdout als Ausgabe; Befehlskopf am Knoten | DUMMY |
| F13 | P2 | 5/2 | Agent-Knoten aller Skill-Workflows | Skill als Freitext, Selbstbezug, Anweisung nur „Name · {{feature}}“ | Skill-Auswahl aus `.claude/skills/` mit Beschreibung und Existenzprüfung; echte Anweisungen in den Daten | EDITOR + DUMMY |
| F14 | P2 | 8 | alle Skill-Workflows | Kanten durch „Sammeln“, „Nur Bericht“, „Parken“; Schleifen kreuzen Zweige | orthogonales Routing mit Beschriftungsabstand, Schleifen um Blöcke | EDITOR |
| F15 | P2 | 4 | Simulationsleiste | „Schritt“ wandert 33 px, wenn „Start“ zu „Fortsetzen“ wird | feste Breite oder Play nach Schritt | DUMMY |
| F16 | P2 | 4 | Bibliothek, „Prüfen“ | grünes „Bereit“ ohne Lauf, grünes „Gültig“ | Definitionen ohne Statusfarbe, letzter Lauf als Wort | DUMMY |
| F17 | P2 | 1 | Lauf #35, „Welle bauen“ | keine Welle, keine Tickets, keine Kindläufe | Kindläufe mit Status, Drilldown mit Brotkrume | EDITOR |
| F18 | P2 | 7 | Writer A/B, 3 Reviewer, 3 Perspektiven | Parallelität fest verdrahtet | Mehrfachinstanz „für jedes“ mit Grenze und Join-Regel | EDITOR |
| F19 | P2 | 7/6 | Bibliothek, 17 Karten (43 mit Last) | Beispiele, Skills und Ablauf ungruppiert; „6 Aufgaben“ gegen „11 Elemente“ | Gruppen nach Quelle, Beschreibung, letzter Lauf, eine Zähleinheit | EDITOR |
| F20 | P2 | 2/6 | Versionen „Ticket umsetzen“ | ohne Datum, Autor, Notiz; falsche Kennzeichnung „veröffentlicht“ | Versionsliste mit Notiz, Diff mit markierten Knoten | EDITOR + DUMMY |
| F21 | P2 | 6 | 700 px, Editor und Lauf | nur Symbole, Inspektor nimmt ca. 45 % der Breite ein | Inspektor unter 900 px zu; Schrittliste als zweite Ansicht | EDITOR |
| F22 | P2 | 2 | Agentenwahl, Bahnen, Start | fünf feste Rollen, Bahnen nur Agent/Mensch, rohe IDs `agent:researcher` | Bahnen je Rolle (`suggestedAgentId` gibt es), lesbare Namen | DUMMY + EDITOR |
| F23 | P3 | 8 | Leiste #34 | listet alle 11 Namen | „11 von 11 · Ergebnis: Bericht“ | DUMMY |
| F24 | P3 | 9 | Ende und Bericht #34 | kein Ergebnis, kein Urteil | Endzustand mit benanntem Ergebnis und Zusammenfassung | EDITOR |
| F25 | P3 | 1 | Simulation | Gateways kosten je einen Schritt und zählen mit | Gateways durchlaufen, nur Aufgaben zählen | DUMMY |
| F26 | P3 | 2 | Aktivität | Eintrag „Braucht dich“ ist ein Status, kein Ereignis | „Frage an dich · Fragen klären“ | DUMMY |
| F27 | P3 | 10 | README | Eintrag 16 fehlte zur Prüfzeit | **erledigt** (Zeile ergänzt in `5021060ea`) | DUMMY |
| F28 | P3 | 4 | Editor | „Prüfen“ und „Veröffentlichen“ doppelt | nur in der Werkzeugleiste | DUMMY |
| F29 | P3 | 8 | Laufdetails, Entscheidungsdialog | Erklärsätze („Schrittweise oder weiter“, „Deine Antwort legt das Ziel fest …“) | streichen | DUMMY |
| F30 | P3 | 2 | Modellwahl | nur Vorgabe, Sonnet, Opus | Katalog des Anbieters (multi-provider) | EDITOR |
| F31 | P3 | 2 | Beispieldaten | „Zusammenführen?“ ohne Zweige; „Befunde offen? Ja → Aufteilen“ lässt beide Writer neu laufen; v1.9 „Dem Skill folgen“ | Modelle korrigieren | DUMMY |
| F32 | P3 | 7 | Arbeitsfläche, Tastatur | 23 Tab-Stopps linear, keine Pfeiltasten, keine Kürzelhilfe | Pfeiltasten entlang Kanten, „?“, Sprung zu Knoten | EDITOR |
| F33 | P3 | 2 | Startdialog | „Szenario“ auch im Modus „Geführt“ | nur bei „Simulation“ | DUMMY |
| F34 | P3 | 5 | Bericht #34 | Worktree für ein nur lesendes Review | Rechteprofil je Workflow oder Schritt, beim Start geprüft | EDITOR |

## Editor-Bedarf

Was der Workflow-Editor der App verbessern oder bieten sollte, damit echte Abläufe von Agenten-Skills modelliert, gelesen und gepflegt werden können. Jeder Bedarf ist ein Ticket (`needs-triage`, Entscheidungen offen): E1 → [37](../../issues/37-lesbare-knoten-und-schrittliste.md), E2 → [38](../../issues/38-aufruf-anderer-workflows-und-skills.md), E3 → [39](../../issues/39-mehrfachinstanz-und-dynamische-parallelitaet.md), E4 → [40](../../issues/40-menschliche-aufgaben-mit-arten-und-ausgaengen.md), E5 → [41](../../issues/41-typisierte-eingaben-aus-dem-backlog.md), E6 → [42](../../issues/42-monitor-mit-kindlaeufen-und-ergebnis.md), E7 → [43](../../issues/43-schleifen-mit-sichtbaren-durchlaeufen.md), E8 → [44](../../issues/44-ausgaben-und-bedingungen-als-daten.md), E9 → [45](../../issues/45-befehle-als-vollwertige-schritte.md), E10 → [46](../../issues/46-rollen-und-agenten-als-bahnen.md), E11 → [47](../../issues/47-skill-bezug-in-beide-richtungen.md), E12 → [48](../../issues/48-versionen-die-sich-erklaeren.md), E13 → [49](../../issues/49-bibliothek-fuer-viele-workflows.md), E14 → [50](../../issues/50-navigation-in-grossen-ablaeufen.md). Die Spalte „In `src/`“ beruht auf Lesen und grep, nicht auf einem Lauf der App.

| # | Bedarf | P | Gesehen | Vorschlag | In `src/` |
|---|---|---|---|---|---|
| E1 | Lesbar bei Einpassung | P1 | F1, F12, F14, F21 | Knoten: Typmarke, zweizeiliger Name, dritte Zeile Rolle · Skill oder Befehlskopf; Bedingungen immer; Kompaktform nie Name ohne Typ; Schrittliste als zweite Ansicht | teils: `WorkflowShape` zeigt immer `WorkflowMark`, Bedingungen in `WorkflowSequence`; Skill/Befehl am Knoten, Mehrzeiligkeit und Liste fehlen |
| E2 | Aufrufe anderer Workflows und Skills | P1 | F2, F17 | Auswahl über Bibliothek und Projekt-Skills, Version („zuletzt veröffentlicht“), Ein- und Ausgabezuordnung, „Öffnen“, Drilldown im Monitor, Zyklusprüfung | `call` mit `calledWorkflowId`/`calledVersion` als Freitext in `WorkflowTask.vue`; Auswahl, Zuordnung, Kindläufe fehlen |
| E3 | Mehrfachinstanz und dynamische Parallelität | P1 | F18 | „für jedes Element von <Liste>“ an Aufgabe oder Aufruf, Grenze gleichzeitiger Instanzen, Join-Regel (alle, erste, Quorum); Instanzen im Monitor als Zeilen | nicht gefunden |
| E4 | Menschliche Aufgaben mit Arten und Ausgängen | P1 | F6, F7, F9 | Fragen (Formular), Freigabe, Wahl; Ausgänge als Wege statt Spiegel-Gateway; Grundlage automatisch aus den eingehenden Ausgaben; ruhige Erinnerung in der Inbox | `WorkflowDecision.vue`, `PendingDecisions.vue` vorhanden; Ausgänge als Wege nicht geprüft |
| E5 | Typisierte Eingaben aus dem Backlog | P1 | F4 | Eingaben aus allen `{{…}}` (Ticket, Feature, Bereich, Branch, Text) mit Auswahl über `.scratch/`; Start verweigert Ungebundenes; Lauftitel trägt die Eingabe | `bindings.ts`, `RunStartDialog.vue` vorhanden; Ableitung nicht geprüft |
| E6 | Monitor für echte Agentenläufe | P1 | F5, F17, F23, F24 | eindeutige Lauf- und Pausensteuerung, Kindläufe und Instanzen mit „Session öffnen“, Ergebnis als Überschrift | `RunMonitor`, `RunInspector`, `EvidenceSession` vorhanden; Kindläufe fehlen |
| E7 | Schleifen mit sichtbaren Durchläufen | P2 | F8 | Höchstzahl („nach 3 Durchläufen Mensch“), Durchlaufnummer, genommene Kante, Kommentar des Reviewers als Eingabe | Durchlaufgruppen in `engine/routing.ts`; Höchstzahl und Anzeige fehlen |
| E8 | Ausgaben und Bedingungen als Daten | P2 | F10, F11, F24 | typisierte, eindeutige Ausgaben mit „verwendet von“; Bedingungen als Ausdrücke über Ausgaben mit „sonst“; Endzustände mit Ergebnis | `flow.condition` ist Freitext, Einstellungen sind ein freier Record |
| E9 | Befehle als vollwertige Schritte | P2 | F12, F34 | cwd (Haupt- oder Worktree), env, Timeout, Exit-Code-Wege, stdout als Ausgabe, Befehlskopf am Knoten, Rechteprofil „nur lesend“ | `WorkflowService*`, `RunPermissions`, `ServiceTestButton` vorhanden; Umfang nicht geprüft |
| E10 | Rollen und Agenten als Bahnen | P2 | F22, F30 | Bahnen je Rolle mit vorgeschlagenem Agenten, Überschreiben je Schritt, Verfügbarkeit als Wort, Modelle aus dem Katalog des Anbieters | `laneSchema.suggestedAgentId` vorhanden |
| E11 | Skill-Bezug in beide Richtungen | P2 | F13 | Skill-Auswahl aus `.claude/skills/` und `.agents/skills/` mit Beschreibung; Schritt verweist auf einen Abschnitt der `SKILL.md`; Hinweis „Skill geändert seit Version“; Skill als Workflow-Entwurf importieren (Gegenrichtung zu ADR 0035) | Datalist der gefundenen Skills in `WorkflowPrompt.vue`; Abgleich und Import fehlen |
| E12 | Versionen, die sich erklären | P2 | F20 | Datum, Autor, Änderungsnotiz, Kennzeichen „veröffentlicht“, Diff mit markierten Knoten, Läufe je Version | `WorkflowComparison.vue`, `WorkflowVersionPicker.vue` vorhanden |
| E13 | Bibliothek für viele Workflows | P2 | F19 | Gruppen oder Filter nach Quelle (Projekt-Skills, eigene, Vorlagen), Beschreibung, letzter Lauf, eine Zähleinheit | nicht geprüft |
| E14 | Navigation in großen Abläufen | P3 | F32, F21 | Pfeiltasten entlang Kanten, Sprung zu Knoten, Kürzel hinter „?“, Auto-Layout, das Blöcke hält und Schleifen umleitet, Übersichtskarte ab etwa 15 Knoten | Tastenhandler und Zoom vorhanden; Rest fehlt |

## Fragen

1. Wenn man einen Skill-Workflow nur lesen kann, indem man zoomt, bis er nicht mehr passt: Ist die Arbeitsfläche die richtige Grundansicht, oder sollte es eine Schrittliste mit der Fläche als Karte sein?
2. Ist „Mensch → Gateway Ja/Nein“ BPMN-Lehre oder echter Bedarf? Eine Mensch-Aufgabe mit benannten Ausgängen halbiert jedes Skill-Diagramm.
3. Ohne Mehrfachinstanz zeigt jede Vorführung „Writer A / Writer B“. Ist das Feature bereit für Agenten-Entwickler, bevor es über eine Liste auffächern kann?
4. Was ist die Wahrheit, die `SKILL.md` oder der Workflow, und wo zeigt Minimap, wenn sie auseinanderlaufen?
5. Ruft `ui-clickdummy` „Feature umsetzen“ als Teilprozess auf, oder übergibt er an den Autopilot, sodass das Board der Ort der Wahrheit bleibt?
