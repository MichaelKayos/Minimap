---
id: EXP-04
type: experiment
title: Bleiben Tastatur, Schublade, Einklappen und Statuswort in der neuen Leiste mindestens gleich gut?
status: proposed
assumptions:
  - A-06
  - A-16
assumption_kind: usability
method: prototype-test
success_criterion: In Variante A und B beantworten 5 von 5 Teilnehmenden die Frage „Was braucht dich gerade?“ in jedem Zustand (breit, Schublade unter 760 px, eingeklappt) ohne Hover, und jeder Ort ist für alle ohne Maus erreichbar
iteration: ITER-01
requires_po_review: true
outcome: not-run
evidence:
  - E-175
  - E-173
  - E-154
  - E-187
  - E-093
tags: []
---

> Proposal — requires product-owner review. Not an approved experiment.

# EXP-04: Bleiben Tastatur, Schublade, Einklappen und Statuswort in der neuen Leiste mindestens gleich gut?

## Assumptions tested

- A-06 [hypothesis] Tastatur, Screenreader, schmales Fenster und Einklappen bleiben mindestens gleich gut bedienbar — importance medium, evidence level none
- A-16 [hypothesis] Für die Baumzeile gilt die Ausnahme „nur Punkt“ aus sessions/42 weiter — importance medium, evidence level some

## Method

Moderierter Test von 30 Minuten im Klick-Dummy (STORY-01), im Anschluss an EXP-03 mit denselben Teilnehmenden. Aufgaben: Orte und Objekte aus EXP-03 nur per Tastatur erreichen; dieselben Aufgaben im schmalen Fenster unter 760 px (Schublade) und mit eingeklappter Leiste; in jedem Zustand „Was braucht dich gerade?“ beantworten. Beobachtet: ob der Fokus nach Ortswechsel und Schließen der Schublade im Inhalt des gewählten Orts steht (F-109, F-124); ob die Antwort ohne Hover gelingt, einmal mit Statuswort neben dem Punkt und einmal nur mit Punkt in der Baumzeile (A-16). Vergleichsmaßstab ist dieselbe Runde auf der heutigen Leiste. Ein Vorleser wird im Klick-Dummy nicht geprüft.

Lesart für A-16: Die Ausnahme „nur Punkt“ gilt als gestützt, wenn die Frage mit nur Punkt ebenso oft ohne Hover gelingt wie mit Statuswort.

## Success criterion

- Success: In Variante A und B beantworten 5 von 5 die Frage „Was braucht dich gerade?“ in jedem Zustand ohne Hover, und jeder Ort ist für alle ohne Maus erreichbar.
- Failure: In einer Variante scheitern mindestens 2 von 5 an der Frage in einem Zustand, oder ein Ort ist ohne Maus nicht erreichbar.
- Inconclusive: genau 1 von 5 scheitert; oder weniger als 4 Sitzungen.

Schwellen ohne Quelle; der Produktverantwortliche bestätigt sie vor der ersten Sitzung.

## Sample

Dieselben 5 Teilnehmenden wie EXP-03 (über EXP-06). Prototyp und stakeholder-rekrutierte Stichprobe kappen das Ergebnis auf medium; eine Prüfung mit Vorleser in der gebauten App ersetzt der Klick-Dummy nicht.

## Timeline

In denselben Sitzungen wie EXP-03. Aufwand: unknown.

## Result

Not run yet.

## Ethical check

Not needed.

## Decision impact

- If the criterion is met: Tastatur, Schublade und Statuswort der gewählten Variante werden Abnahmekriterien des ersten Schnitts (F-124).
- If it fails: Die Variante wird an der gescheiterten Stelle überarbeitet und erneut getestet, bevor ein Bau beginnt.
- If it is inconclusive: Eine weitere Sitzung; bis dahin gelten die Leitplanken aus F-120.
