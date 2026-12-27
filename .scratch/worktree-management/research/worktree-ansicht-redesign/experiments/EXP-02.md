---
id: EXP-02
type: experiment
title: Wollen Nutzer außer dem PO Stand und Schritt über den Sessions
status: proposed
assumptions:
  - A-01
  - A-06
  - A-09
  - A-22
assumption_kind: desirability
method: interview
success_criterion: "Mindestens 3 von 5 Befragten außerhalb des Teams nennen ungefragt das Beurteilen des Stands oder einen Lebenszyklus-Schritt als Grund, einen Worktree anzusehen, und mindestens 3 von 5 wählen nach dem Durchgang die Variante mit Stand und Schritt oben"
iteration: ITER-01
requires_po_review: true
outcome: not-run
evidence: []
tags: []
---

> Proposal — requires product-owner review. Not an approved experiment.

# EXP-02: Wollen Nutzer außer dem PO Stand und Schritt über den Sessions

## Assumptions tested

- A-01 [hypothesis] In der Ansicht eines Worktrees wollen Nutzer vor allem beurteilen, ob die Arbeit zurück darf, und den nächsten Schritt tun; Sessions überwachen ist zweitrangig. — importance high, evidence level some
- A-06 [hypothesis] Den nächsten Schritt oder seinen Sperrgrund als Hauptelement zu zeigen, ist gewollt und bleibt ruhig, ohne erklärende Sätze. — importance high, evidence level some
- A-09 [hypothesis] „Prüfen“ braucht in der Ansicht mindestens „was hat sich seit der Abzweigung geändert“ und „ist es schon in der Basis“, auch ohne Diff je Datei. — importance high, evidence level some
- A-22 [hypothesis] Was der PO als Unordnung und unklaren Schritt erlebt, erleben andere Nutzer der Zielgruppe ebenso. — importance high, evidence level none

## Method

Fünf Kontextinterviews von je 30 Minuten: zuerst ohne Prototyp „Erzähl vom letzten Mal, als ein Agent in einem Worktree fertig war: was hast du nachgesehen, wo, was hast du danach getan?“ (ungefragte Gründe notieren), dann ein Durchgang durch Baseline und Varianten aus EXP-01 mit der Frage, welche sie beim nächsten Mal öffnen würden und warum, und ob der hervorgehobene Schritt als Aufforderung oder Störung wirkt.

## Success criterion

- Success: Mindestens 3 von 5 Befragten außerhalb des Teams nennen ungefragt das Beurteilen des Stands oder einen Lebenszyklus-Schritt als Grund, einen Worktree anzusehen, und mindestens 3 von 5 wählen die Variante mit Stand und Schritt oben.
- Failure: Höchstens 1 von 5 nennt diese Gründe, oder mindestens 3 von 5 wählen eine Variante mit der Session als Hauptinhalt.
- Inconclusive: Ergebnisse dazwischen; ungültig bei weniger als 4 Interviews oder wenn alle Befragten aus dem Team des PO stammen.

## Sample

Fünf Entwickler, die mehrere Claude-Code-Sessions in Worktrees laufen lassen, nicht vom PO ausgewählt (etwa über die öffentliche Minimap-Community oder Bekannte außerhalb des Teams). [unknown], ob sich fünf finden; gestellte Präferenz deckelt die Befunde auf medium.

## Timeline

Parallel zu EXP-01, etwa eine Woche für Anwerbung und Gespräche.

## Result

Not run yet.

## Ethical check

Not needed.

## Decision impact

- If the criterion is met: A-01, A-06, A-22 gestützt; die Ansicht stellt Stand und Schritt über die Sessions, der Primärknopf wechselt vom Raster zum Schritt.
- If it fails: Ansicht bleibt sessionzentriert wie bei den Vorbildern; nur Hauptordner, Reiter-Ordnung und Korrekturen bauen.
- If it is inconclusive: Schritt als zweitrangige Zeile über dem Raster, ohne Wechsel des Primärknopfs.
