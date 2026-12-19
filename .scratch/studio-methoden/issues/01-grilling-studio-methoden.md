# 01: Grilling Studio-Methoden: Artefaktmodell, Methodenbibliothek und Einstieg entscheiden

**What to build:** Die Hypothesen H1–H5 der [Spec](../spec.md) gegen Studio, Designsysteme, Agents/Personas und Code klären; in diesem Ticket wird nichts gebaut.

**Type:** grilling

**Status:** needs-triage

Bezug: [Spec](../spec.md), [Design Studio](../../design-studio/spec.md), [Designsysteme](../../design-systems/spec.md), [Agents, Actors, and Personas](../../agents-actors-and-personas/spec.md), [Produktstudio](../../../docs/produktstudio.md), [Forschungsbericht](../../../docs/produktstudio-research.md), `src/shared/studio/prototype-file.ts`, `src/shared/workflow/builtin-templates.ts`.

## Fragen

Runde 1 – Artefaktmodell (H1):

- M1: Wird „Prototyp mit `kind`“ (D9) zum allgemeinen Studio-Artefakt, oder bekommen neue Arten ein eigenes Modell?
- M2: Welche Arten gehören in die erste Fassung (`user-flow`, `persona`, `architecture`, `decision`, …), welche bleiben außerhalb?
- M3: Wie werden Arten ohne eigene Seite (Flow, Diagramm, ADR) markierbar: gerenderte HTML-Ansicht mit `data-testid`, Rückmeldung an Abschnitten der Quelldatei oder gar nicht?
- M4: Format der Quellen: Mermaid, JSON Canvas, Markdown mit Frontmatter, HTML? Wer rendert, Minimap deterministisch oder der Agent?
- M5: Bleiben Personas und Research-Pool in ihrem heutigen Ort und werden nur verlinkt, oder ziehen sie ins gemeinsame Modell?

Runde 2 – Methodenbibliothek (H2):

- M6: Was ist eine Methode genau: Startauftrag, Artefaktart, Ablageort, Prüfkriterien – und was nicht?
- M7: Welche Methoden liefert Minimap mit, je Disziplin höchstens drei für den Anfang?
- M8: Darf ein Projekt eigene Methoden anlegen, und wo liegen sie (eingecheckt unter `.minimap/`)?
- M9: Wie verhält sich eine Methode zu Actors (Alex, Robin, Sam) und zu den Vorlagen des Workflow-Boards?

Runde 3 – Einstieg und Navigation (H3):

- M10: Phasen als Gliederung, Disziplin als Filter – oder umgekehrt?
- M11: Wo steht der Einstieg: Studio-Seitenleiste, Studio-Übersicht, Feature-Arbeitsfläche, Feature Backlog?
- M12: Ist das Feature der Bezugspunkt aller Artefakte, oder gibt es Artefakte ohne Feature (etwa Projektarchitektur)?

Runde 4 – Rückverfolgung und Übergabe (H4):

- M13: Welche Verweise zwischen Artefakten gibt es (trägt, ersetzt, widerspricht), und wer schreibt sie?
- M14: Wie zeigt ein Ticket die freigegebene Fassung, auf die es sich stützt, und was passiert bei einer neueren Fassung?
- M15: Gilt „Designsystem geändert“ (D17) sinngemäß für andere Arten, etwa „Entscheidung geändert“ an abhängigen Artefakten?
Runde 5 – Deliverables und Studio-Backlog (H5):

- M17: Was ist ein Deliverable, und wie grenzt es sich von Artefakt, Prototyp, Ticket und Auftrag ab? Welcher Begriff in Deutsch und Englisch?
- M18: Ablage: eigene Dateien unter `.minimap/studio/deliverables/` oder Tickets einer neuen Art unter `.scratch/`, die das Studio als eigenes Backlog zeigt?
- M19: Verhältnis zu den anderen Backlogs: Workflow-Board, Auftragsboard und Agenten-Backlog (agents-actors-and-personas G17, G20). Wer zieht ein Deliverable, wer startet die Arbeit daran?
- M20: Felder und Lebenszyklus: Zweck, Art, Methode, Bezug, Abnahmekriterien, Verantwortung; Status von „beschrieben“ bis „abgenommen“. Woraus leitet sich der Status ab, was setzt der Nutzer?
- M21: Ein Deliverable – mehrere Artefakte? Wie bezieht sich die Abnahme auf eine Fassung, und was passiert bei einer neueren?
- M22: Wie wird aus einem abgenommenen Deliverable Umsetzungsarbeit (Feature, Tickets), und welcher Verweis bleibt?
- M23: Einstieg und Ansichten des Studio-Backlogs: Liste, Board, nach Phase (H3), nach Feature?

- M16: Clickdummy danach: welcher Ausschnitt zuerst?

## Abnahmekriterien

- [x] Entscheidungen zu M1–M23 stehen nummeriert in der [Spec](../spec.md).
  - Prüfung: standard · Jede Frage hat eine Entscheidung oder ist begründet verschoben · manual
  - Beleg: manuell · M1–M23 und M6a in der Spec, Grilling vom 2026-12-19
- [x] Clickdummy-Ticket 02 ist angelegt.
  - Prüfung: standard · Ticket nennt Ausschnitt und Daten · manual
  - Beleg: manuell · [02](02-clickdummy-deliverable-durchstich.md)
- [x] Neue Begriffe (etwa „Methode“, „Artefaktart“, „Deliverable“) stehen in `GLOSSARY.md`.
  - Prüfung: standard · Kein Widerspruch zu Studio, Prototyp, Designsystem · manual
  - Beleg: manuell · Artefakt, Methode, Deliverable, Grundlage geändert in `GLOSSARY.md`

## Comments

- 2026-12-19: Runde 5 (M17–M23) entschieden, alle Empfehlungen angenommen; siehe Spec. Offen: Runden 1–4 und M16. M1 ist jetzt im Licht von M17 zu beantworten (Deliverable = Zusage, Artefakt = Erfüllung).
- 2026-12-19: Runde 1 (M1–M5) entschieden, alle Empfehlungen angenommen; siehe Spec. Offen: Runden 2–4 (M6–M15) und M16.
- 2026-12-19: Runde 2 (M6–M9, dazu M6a) entschieden; M6 abweichend von der Empfehlung mit Schritten, sonst alle Empfehlungen angenommen. M7 ergänzt M2 um die Art `brief`. Offen: Runden 3–4 (M10–M15) und M16.
- 2026-12-19: Runde 3 (M10–M12) entschieden, alle Empfehlungen angenommen; siehe Spec. Offen: Runde 4 (M13–M15) und M16.
- 2026-12-19: Runde 4 (M13–M15) und M16 entschieden, alle Empfehlungen angenommen. M14 ergänzt M21 um die Kopie der abgenommenen Fassung. Grilling abgeschlossen; Clickdummy-Ticket 02 angelegt.
