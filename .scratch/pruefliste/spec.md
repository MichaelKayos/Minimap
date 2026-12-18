---
title: "Prüfliste"
description: "Eine Liste aller Tickets eines Ordners, die in einer Prüfspalte auf den Menschen warten, über alle Features hinweg, die älteste zuerst."
epic: "pruefen-und-abnehmen"
---

# Prüfliste

Ein Feature des Epics **Prüfen und Abnehmen**; Konzept und Invarianten des Epics stehen in [Verified Delivery](../verified-delivery/spec.md), dort auch Grilling (01) und Clickdummy (02).

Fertige Arbeit wartet heute unbemerkt: Eine Session, deren Ergebnis geprüft werden will, sagt „Bereit“ wie eine, die nur auf die nächste Nachricht wartet (Research GAP-0008), und Tickets in der Prüfspalte sieht man nur Feature für Feature auf dem Board. Mit parallelen Sessions und dem Autopiloten wächst die Zahl der Ergebnisse schneller als die Zeit, sie zu prüfen (UP-0003). Die Prüfliste beantwortet die erste Frage des Prüfflusses: Was wartet auf mich?

Stand: Grilling vom 2026-12-14 abgeschlossen ([verified-delivery/01](../verified-delivery/issues/01-umfang-klaeren.md)); Entscheidungen unten. Der Nutzer hat den [Clickdummy](../verified-delivery/issues/02-clickdummy-prueffluss.md) am 15.12.2026 abgenommen. Die [Aufteilung](../verified-delivery/specs/uebergabe.md) gilt für die Übergabe auf PR #68.

## Lösung

1. **Abschnitt „Zu prüfen“ im Feature Backlog** (01). Ganz oben, über den Epics: alle Tickets des Ordners in einer Prüfspalte, die älteste zuerst, je Zeile Feature, Titel, Wartezeit, Kriterien („5 von 6“), Stand der Belege und Änderungen. Ein Klick auf die Zeile öffnet direkt die eigene Prüfseite des Tickets (Q23). Leer: „Nichts zu prüfen“, eingeklappt bleibt nur die Überschrift.
2. **Zahl statt Meldung** (02). Der Reiter „Feature Backlog“ der Seitenleiste trägt „n zu prüfen“ als Wort und Zahl. Keine Systemmeldung, kein Ton: ruhig statt aufdringlich. Sessions, deren Ticket in einer Prüfspalte steht, zeigen an Kachel und Kopf den Chip „zur Prüfung“; der Session-Status selbst bleibt bei seinen vier Wörtern (Q5).

## Nicht im ersten Schritt

Prüfliste über mehrere Ordner, Zuweisung an Personen im Team, Fristen, Systemmeldungen.

## Entscheidungen (Grilling 2026-12-14)

- **Q5** Der Session-Status bleibt bei vier Wörtern; „zur Prüfung“ ist ein Chip, abgeleitet vom Ticket in der Prüfspalte.
- **Q17** Wartezeit: Minimap merkt sich lokal, wann sie ein Ticket zum ersten Mal in einer Prüfspalte gesehen hat; ohne Eintrag (etwa auf einem anderen Rechner) gilt die letzte Änderung der Datei. Kein Feld im Ticket.
- **Q18** „Zu prüfen“ ist jedes Ticket, dessen Spalte nach `columnOf` (`src/shared/workflow/board.ts`) eine Prüfspalte ist, auch `ready-for-human` ohne `stage`, wenn der Status dorthin zeigt. Die Prüfliste zeigt genau das, was das Board in Prüfspalten zeigt.
- **Q10** **Prüfliste** steht im Glossar.

### Prüfserie (Q56)

Die Serie ist [Ticket 03](issues/03-pruefserie.md). Über „Prüfung starten“ lässt sich eine Auswahl für die geführte Abnahme treffen. Ein direkter Klick auf eine Zeile öffnet weiterhin die Detailansicht (Q23). Siehe [geführte Prüfung](../verified-delivery/spec.md#clickdummy-runde-14--geführt-prüfen-2026-12-15).

## Verwandt

- [Verified Delivery](../verified-delivery/spec.md): Prüfseite, Abnehmen und Zurückgeben.
- [Workflow-Board](../workflow-board/spec.md): Feature Backlog, Prüfspalten (`reviewColumn` in `src/shared/workflow/board.ts`).
- [Always on Agents](../always-on-agents/spec.md): Der Autopilot endet in der Prüfspalte und füllt damit die Liste.

## Tickets

[issues/](issues/)
