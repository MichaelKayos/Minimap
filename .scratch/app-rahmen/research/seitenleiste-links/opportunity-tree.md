---
id: seitenleiste-links-tree
type: opportunity-tree
title: "Opportunity tree: Linke Seitenleiste grundsätzlich neu gestalten"
status: current
iteration: ITER-01
outcome: Nutzer sehen in der linken Seitenleiste jederzeit, was sie braucht und wo sie sind, und erreichen jeden Ort mit wenigen vorhersehbaren Schritten, ohne dass neue Bereiche die Leiste verlängern
tags: []
---

# Opportunity tree: Linke Seitenleiste grundsätzlich neu gestalten

## Outcome

Nutzer sehen in der linken Seitenleiste jederzeit, was sie braucht und wo sie sind, und erreichen jeden Ort mit wenigen vorhersehbaren Schritten, ohne dass neue Bereiche die Leiste verlängern [hypothesis]. Beobachtbar über: direkte Erfolge und ersten Klick je Referenzaufgabe im Klick-Dummy (EXP-03), Schritte je Referenzaufgabe alt gegen neu im Messskript (EXP-07), Zahl der Orte auf oberster Ebene und Sonderverzweigungen je neuem Bereich (F-119). Schwellen sind eine offene Entscheidung des Produktverantwortlichen.

## Tree

- O-01 „Was mich braucht, sehe ich nicht, solange ein anderer Reiter offen ist“ [observation] (E-151, E-152, E-154, E-187, E-188) — frequency: unknown (Code-Befund F-064, F-094; kein Nutzerbeleg, F-121)
  - Candidate: Neue Informationsarchitektur „Orte oben, Inhalt folgt dem Ort“, ohne Reiter (proposed by the item; der Auftrag sagt nur „neue Informationsarchitektur“, die Form stammt aus der UX-Perspektive, F-068, F-073) — Vorbilder Linear, Notion (E-223, E-224)
    - [EXP-03](experiments/EXP-03.md) prototype-test, Tree Test und erster Klick (A-04)
  - Candidate: Zwei Zonen: feste Orte oben, darunter ein Umschalter nur für Objektbäume (Sessions | Dateien | Worktrees), Studio als Ort (F-126, F-125, F-134) — Vorbilder VS Code, JetBrains, Slack (E-030, E-034, E-225)
    - [EXP-03](experiments/EXP-03.md) prototype-test, Tree Test und erster Klick (A-04)
    - [EXP-05](experiments/EXP-05.md) spike, Abbildung der Reiterwerte und Startwege (A-20, A-23)
  - Candidate: Bereich „Braucht dich“ zuerst: eine Statusliste über allem, darunter Orte und Inhalt (F-033, F-013) — Vorbilder VS Code Inbox-Modus, Antigravity-Inbox in Entwicklung (E-033, E-073)
    - [EXP-02](experiments/EXP-02.md) Selbstprotokoll, Anlässe der Seitenleiste (A-14, A-27)
  - Candidate: Zähler „braucht dich“ nur in der Titelzeile ausbauen, Leiste bleibt (F-094, F-047) — Vorbild JetBrains Widgets im Fensterkopf (E-034)
  - Baseline (comparator): heutige Leiste mit Reitern; Aufmerksamkeit nur im Reiter „Work“, sonst Titelzähler (Branch), Overlay-Punkt und Mod+Umschalt+A — cost: Inbox, Feature Backlog und laufende Workflows sind bei offenem Reiter Dateien, Worktrees oder Studio weder sichtbar noch als Landmark erreichbar; Features und Workflows haben außerhalb keinen gleichwertigen Hinweis (E-151, E-152, E-154, E-188, E-189)
- O-02 „Ich muss mir merken, welcher Ort in welchem Reiter steht, und brauche einen Wechsel extra“ [observation] (E-151, E-152, E-153, E-156, E-176) — frequency: unknown (Schrittzählung aus dem Code F-063, Heuristik F-062, F-079; interne Reviews F-001)
  - Candidate: Neue Informationsarchitektur „Orte oben, Inhalt folgt dem Ort“ (proposed by the item)
    - [EXP-03](experiments/EXP-03.md) prototype-test (A-04)
    - [EXP-04](experiments/EXP-04.md) prototype-test, Tastatur, Schublade, Status (A-06, A-16)
  - Candidate: Zwei Zonen: feste Orte oben, Umschalter nur für Objektbäume (F-126, F-125)
    - [EXP-08](experiments/EXP-08.md) Selbstprotokoll der Kürzel (A-22)
  - Candidate: App-Suche und ein Kürzel je Ort als Hauptweg, Leiste unverändert (F-065, F-126) — Vorbild Linear Cmd+K (E-046)
  - Candidate: Symbolspalte wie die Activity Bar plus Seitenleiste (F-069, F-011) — Vorbild VS Code (E-030); verletzt „Status als Wort“ (F-095)
  - Baseline (comparator): Reiter plus Kürzel Mod+Umschalt+E/S und App-Suche — cost: ein zusätzlicher Reiterwechsel je Wechsel zwischen Ort und Objektbaum; Inbox, Workflows, Worktrees und Studio ohne Kürzel; „Work“ und „Work…“ bei Standardbreite schwer unterscheidbar (E-151, E-156, E-007)
- O-03 „Aktive Arbeit verschwindet in einer langen Session-Liste“ [signal] (E-016, E-017, E-018, E-022, E-023, E-024, E-025) — frequency: recurring in anderen Werkzeugen (7 Herkünfte in 2 Kanälen, Foren und GitHub-Issues), für Minimap unknown; Gegenstimmen F-122
  - Candidate: Neue Informationsarchitektur „Orte oben, Inhalt folgt dem Ort“ (proposed by the item)
    - [EXP-01](experiments/EXP-01.md) interview, Problem und Übertragbarkeit (A-01, A-03, A-10, A-11)
  - Candidate: Session-Baum nach Status sortieren und filtern, Archiv statt Löschen, in der heutigen Leiste (F-027, F-002) — Vorbilder VS Code, Claude Code, Conductor (E-063, E-041, E-043)
    - [EXP-01](experiments/EXP-01.md) interview (A-10)
  - Baseline (comparator): Session-Baum mit Zuklappen; beendete Sessions nur 7 Tage sichtbar, Filter „nicht archiviert“ (E-139) — cost: [unknown] für Minimap (F-130); extern Suchen und Löschen von Hand (E-024, E-027)
- O-04 „Jeder neue Bereich macht die Leiste voller“ [observation] (E-102, E-214, E-215) — frequency: vier neue Einträge in vier Tagen (F-046), Druck künftig kleiner (F-142, F-113)
  - Candidate: Neue Informationsarchitektur mit Regel für neue Bereiche (Ort nur mit eigener Hauptseite und Status, sonst „Mehr“, Kopf des Rasters oder Begleitfläche) (proposed by the item) — Vorbilder Linear More-Menü, JetBrains „More tool windows“ (E-223, E-034)
  - Candidate: Regel ohne Umbau: neue Bereiche nur noch in Kopf des Rasters oder Begleitfläche, Leiste bleibt (F-048, F-142) — Rezept für neue Hauptseiten (E-107)
  - Baseline (comparator): jeder Bereich bekommt einen Reiter oder eine Zeile — cost: bei 200 px teilen sich vier Reiter etwa 170 px, Wörter werden gekürzt; je Reiter eigene Verzweigungen im Code (E-162, E-215)
- O-05 „Ich brauche Sessions und Dateien gleichzeitig in der Seitenleiste“ [hypothesis] — frequency: unknown (keine Nutzerstimme gefunden, F-006; Gleichzeitigkeit läuft heute über Leiste plus Hauptbereich, F-066)
  - Candidate: Abschnitte, die zugleich offen sein können (F-070) — Vorbild VS Code Explorer-Abschnitte (E-030)
  - Candidate: Dateien als Kontext der gewählten Session rechts (F-028, F-085) — Vorbilder VS Code Agents-Fenster, Zed (E-032, E-038)
    - [EXP-02](experiments/EXP-02.md) Selbstprotokoll (A-02, A-13)
  - Baseline (comparator): Datei aus „Dateien“ in eine Session im Hauptbereich ziehen — cost: [unknown]

Querschnitt für alle Kandidaten mit Nutzertests: [EXP-06](experiments/EXP-06.md) other, Gewinnung von Teilnehmenden (A-25); [EXP-07](experiments/EXP-07.md) data-analysis, Messbarkeit ohne Telemetrie und Urteil des Produktverantwortlichen (A-24, A-28).

Suche nach Alternativen: aus den Befunden der Perspektiven solutions, ux und feasibility (F-068 bis F-073, F-081 bis F-086, F-126); keine weitere Suche in diesem Schritt.

## Comparison

| Candidate | Opportunities served | Against the baseline | Riskiest assumption | Prior art | Effort (size, basis) |
|---|---|---|---|---|---|
| Neue IA „Orte oben, Inhalt folgt dem Ort“ (proposed by the item) | O-01, O-02, O-03, O-04 | macht Orte und „braucht dich“ immer sichtbar und spart den Reiterwechsel; braucht neue Ziele für alle Kürzel und eine Abbildung aller Reiterwerte (F-092, F-091) | A-04 | (E-223, E-224, E-030) | unknown; Teilstücke bis m nach app-rahmen/31 und /51 (F-057) |
| Zwei Zonen: Orte oben, Umschalter nur für Objektbäume | O-01, O-02, O-04 | macht Orte und „braucht dich“ immer sichtbar und trennt Navigation vom Inhalt; Kürzel E/S behalten ihr Ziel; nur der Wert `studio` braucht eine Abbildung | A-04 | (E-030, E-034, E-225) | erster Schritt xs bis s nach 0dd16c364 und 30a4e1a61 (F-125, F-126, E-136) |
| „Braucht dich“ zuerst | O-01 | zeigt Aufmerksamkeit über allem; Orte und Objektbäume bleiben ungelöst | A-27 | (E-033, E-073) | unknown |
| Titelzähler ausbauen | O-01 | zeigt Summe überall, nicht aber Orte; lässt O-02 offen | A-15 | (E-034, E-188) | unknown |
| App-Suche und Kürzel je Ort | O-02 | spart Mauswege, lässt Sichtbarkeit (O-01) offen | A-22 (EXP-08) | (E-046) | unknown |
| Symbolspalte | O-02, O-04 | skaliert, verkürzt Status auf Symbol oder Zahl (F-095) | A-09 | (E-030) | unknown |
| Sortieren und Filtern nach Status | O-03 | lindert lange Listen ohne Umbau; Kosten der Baseline für Minimap [unknown] | A-10 | (E-063, E-041, E-043) | unknown |
| Regel ohne Umbau | O-04 | stoppt das Wachstum, ändert nichts an O-01 und O-02 | A-17 | (E-107, E-219) | xs (nur Rezept und Glossar), Basis: F-048 |
| Gleichzeitig offene Abschnitte / Dateien rechts | O-05 | O-05 ist nur [hypothesis] | A-02 | (E-030, E-032) | unknown |

- Leading candidate: unter O-01 und O-02, den einzigen Gelegenheiten mit zitierten Kosten der Baseline, beseitigen beide Leisten-Kandidaten diese Kosten; nach der Regel (wenigste ungetestete Annahmen hoher Wichtigkeit, kleinste Abbildung alter Werte) führt vorläufig „Zwei Zonen“, das zugleich der erste Schritt der vom Auftrag vorgeschlagenen Neugestaltung ist (F-125, Schritt 1). Beide Kandidaten hängen an A-04 (some) und dem ungetesteten Problem A-01; unter O-03 führt kein Kandidat, weil die Kosten der Baseline für Minimap [unknown] sind.

## Graph

```mermaid
graph TD
  OUT["Outcome: sehen, was braucht; jeden Ort mit wenigen Schritten"]
  OUT --> O01["O-01 braucht dich verdeckt"]
  OUT --> O02["O-02 Ort merken, Reiterwechsel"]
  OUT --> O03["O-03 lange Session-Liste"]
  OUT --> O04["O-04 Leiste wächst je Bereich"]
  OUT --> O05["O-05 Sessions und Dateien zugleich (hypothesis)"]
  O01 --> SA["Orte oben, Inhalt folgt (proposed by the item)"]
  O01 --> SB["Zwei Zonen"]
  O01 --> SC["Braucht dich zuerst"]
  O01 -.-> B01["baseline: Reiter, Titelzähler"]
  O02 --> SA
  O02 --> SB
  O02 --> SG["Suche und Kürzel je Ort"]
  O03 --> SA
  O03 --> SF["Sortieren, Filtern, Archiv"]
  O04 --> SA
  O04 --> SR["Regel ohne Umbau"]
  O05 --> SD["Abschnitte / Dateien rechts"]
  SA --> X03["EXP-03"]
  SB --> X03
  SB --> X05["EXP-05"]
  SA --> X04["EXP-04"]
  SC --> X02["EXP-02"]
  SA --> X01["EXP-01"]
  SF --> X01
```
