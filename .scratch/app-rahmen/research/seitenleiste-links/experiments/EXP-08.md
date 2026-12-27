---
id: EXP-08
type: experiment
title: Wie oft werden die Kürzel der Seitenleiste im Alltag benutzt?
status: proposed
assumptions:
  - A-22
assumption_kind: usability
method: other
success_criterion: Mindestens 2 von 3 Teilnehmenden benutzen an mindestens 3 von 5 protokollierten Arbeitstagen mindestens eines der Kürzel Mod+Umschalt+E, S, F oder A
iteration: ITER-01
requires_po_review: true
outcome: not-run
evidence:
  - E-156
  - E-184
  - E-185
  - E-205
tags: []
---

> Proposal — requires product-owner review. Not an approved experiment.

# EXP-08: Wie oft werden die Kürzel der Seitenleiste im Alltag benutzt?

## Assumptions tested

- A-22 [hypothesis] Nutzer verwenden die Kürzel Mod+Umschalt+E, S, F und A so oft, dass jedes nach dem Umbau ein eindeutiges Ziel mit derselben Bedeutung behalten muss — importance high, evidence level none

## Method

Selbstprotokoll (Methode `other`) in derselben Woche und mit denselben Teilnehmenden wie EXP-02, aber mit eigener Spalte und eigenem Kriterium: Jede Nutzung eines der Kürzel Mod+Umschalt+E, S, F oder A wird mit Uhrzeit und Ziel notiert. Zu Beginn der Woche bekommen alle die Liste der Kürzel aus dem Menü „Gehe zu“, ohne Aufforderung, sie zu benutzen. Ohne Telemetrie (F-139).

## Success criterion

- Success: Mindestens 2 von 3 benutzen an mindestens 3 von 5 Arbeitstagen mindestens eines dieser Kürzel.
- Failure: Höchstens 1 von 3 benutzt an mehr als einem Tag eines dieser Kürzel.
- Inconclusive: alles dazwischen; oder weniger als 3 Teilnehmende; oder ein Teilnehmender protokolliert an weniger als 4 Tagen.

Schwellen ohne Quelle; der Produktverantwortliche legt sie vor dem Start fest.

## Sample

Wie EXP-02: der Produktverantwortliche und mindestens 2 Personen außerhalb des Projekts, die Minimap in ihrer ersten Woche einsetzen. Außer dem Besitzer gibt es keine Minimap-Nutzer (E-205): Bei Neulingen misst das Protokoll, ob Kürzel schnell übernommen werden, nicht eingeübte Gewohnheit; das Protokoll des Besitzers zeigt Gewohnheit, aber nur für eine Person (A-28). Beide Teile werden getrennt berichtet; das Ergebnis ist auf medium gekappt.

## Timeline

Dieselbe Woche wie EXP-02.

## Result

Not run yet.

## Ethical check

Not needed.

## Decision impact

- If the criterion is met: Mod+Umschalt+E, S, F und A behalten im ersten Schnitt ihr Ziel und ihre Bedeutung (Abnahmekriterium, F-124); Variante B braucht für E und S neue Ziele mit gleicher Bedeutung.
- If it fails: Die Kürzel dürfen neu belegt werden; Variante B wird billiger.
- If it is inconclusive: Die Kürzel behalten vorsorglich ihre Bedeutung (F-124), was in Variante A ohne Mehrkosten geht.
