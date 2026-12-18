---
title: "Verified Delivery"
description: "Ein Ticket in der Prüfspalte mit Belegen je Abnahmekriterium abnehmen oder mit Begründung zurückgeben, ohne die App zu verlassen."
epic: "pruefen-und-abnehmen"
---

# Verified Delivery

Agenten liefern schnell, aber ob ein Ergebnis stimmt, kostet den Menschen am meisten Zeit. Heute endet eine Umsetzung in Minimap mit angehakten Kriterien und einem Ticket in der Prüfspalte; ob die Checks wirklich liefen und auf welchem Stand, sieht der Nutzer nur außerhalb der App (Git, IDE, CI). Dieser Bereich macht aus dem Schritt „Nachprüfen“ eine Abnahme mit Belegen: ein Beleg je Kriterium, sein Stand, und eine menschliche Entscheidung, die das Ticket schließt oder begründet zurückgibt.

Seit 2026-12-14 ist der Bereich ein Feature des Epics **Prüfen und Abnehmen** und dort der führende Bereich: Grilling und Clickdummy für das ganze Epic stehen hier (Tickets 01 und 02). Die Ansicht der Änderungen (G03, G04) ist in den Bereich [Änderungen prüfen](../aenderungen-pruefen/spec.md) gezogen, die Übersicht über alles, was auf eine Prüfung wartet, in die [Prüfliste](../pruefliste/spec.md).

Stand 2026-12-15. Die Entscheidungen Q1–Q71 bilden die Grundlage für den [Clickdummy](issues/02-clickdummy-prueffluss.md). Runde 12 erprobt die Ergebnisse der [Nutzerforschung](research/nutzerabnahme/bericht.md). Runde 13 ordnet die Prüfung nach der nächsten Entscheidung. Runde 14 ergänzt eine geführte Prüfung, eine Prüfserie und Notizen am Befund. Der Nutzer hat den Clickdummy am 15.12.2026 nach Runde 23 abgenommen. Referenz für die Umsetzung ist Commit `1107a36f1` (Q20, Q37).

## Das Epic auf einen Blick

**Problem.** Prüfung und Abnahme der Agentenarbeit ist der Engpass (Research UP-0003, confirmed, 7 unabhängige Quellen, Schwere hoch; dazu UP-0018: Agenten melden „fertig“, ohne geprüft zu haben). Die Belege sind über Git, IDE und CI verstreut; in Minimap bricht der Weg „Nachprüfen“ aus dem einen Fenster aus (GAP-0002), und fertige Arbeit wartet unbemerkt zwischen Sessions, die nur „Bereit“ sagen (GAP-0008).

**Die schlanke Lösung: ein Prüffluss aus drei Schritten, gebaut aus dem, was die App schon hat.**

| Schritt | Frage des Nutzers | Feature | Baut auf |
|---|---|---|---|
| Finden | Was wartet auf mich? | [Prüfliste](../pruefliste/spec.md) | Prüfspalten, Feature Backlog |
| Verstehen | Was hat sich geändert? | [Änderungen prüfen](../aenderungen-pruefen/spec.md) | Worktree-Ansicht (`worktree-management/16`), Vorschau im Feld |
| Entscheiden | Ist es belegt, nehme ich es ab? | Verified Delivery (dieser Bereich) | Prüfseite, Abnahmekriterien, Vorlage „Umsetzen“ |

**Was bewusst nicht dabei ist** (später oder nie): Annehmen oder Verwerfen einzelner Hunks, Commit, Merge, Push oder PR aus dem Prüffluss (ADR 0016 bleibt: Zusammenführen tut der Nutzer oder eine Session); CI- und PR-Status ([GitHub](../github/spec.md)); ein eigener Begriff **Lauf** (G06); Integration am Ziel-SHA (G08); Verfolgbarkeit über Tickets hinweg (G12).

**Woran wir merken, dass es wirkt** (Q8):

- Im Clickdummy-Test (Ticket 02) entscheiden mindestens 4 von 5 Teilnehmenden über ein Ticket, ohne die App zu verlassen, und finden eine absichtlich eingebaute fehlerhafte Änderung.
- Nach vier Wochen eigener Nutzung ein Rückblick als Kommentar in Ticket 01. Die optionale lokale Auswertung nach Q42 ergänzt diesen Rückblick.

## Dieser Bereich: Abnahme mit Belegen

1. **Beleg je Kriterium im Ticket** (03). Die umsetzende Session schreibt unter jedes abgehakte Kriterium, womit sie es geprüft hat, als eingerückte Zeile `  - Beleg: <art> · <text> · <commit>`. Der Beleg steht im Ticket, also versioniert und für das Team sichtbar; die Vorlage „Umsetzen“ verlangt ihn. Fehlt er, heißt es „ohne Beleg“, nie „erledigt“.
2. **Eigene Prüfseite** (04). Links am Kriterium steht „Nachgewiesen“, „Gemeldet“ oder „Klärungsbedarf“. Darunter stehen die Belege mit Herkunft und Stand. Die Zusammenfassung der Änderungen öffnet den Diff.
3. **Abnehmen und Zurückgeben** (05). „Abnehmen“ setzt `resolved`; „Zurückgeben …“ verlangt einen Grund, schreibt ihn mit den Prüfnotizen datiert unter `## Comments`, schiebt das Ticket in die Bauspalte und bietet eine neue Session mit der Vorlage „Nacharbeit“ an.
4. **Review gibt ein Urteil** (06). Die Review liefert ein Urteil für `## Comments`. Eine unabhängige Review prüft ohne eigene Schreibrechte am Ticket und am Code (Q39).

### Invarianten

- Ein Ticket schließt nie allein, weil ein Agent fertig ist oder alle Häkchen gesetzt sind; „Abnehmen“ ist immer ein Klick des Menschen. Eine Review-Session gibt nur ein Urteil (Q4).
- Ein Beleg behält seinen ursprünglichen Prüfstand. Bei einem neuen Commit oder offenen Änderungen gilt er als veraltet, sofern Minimap nicht zuverlässig feststellen kann, dass alle relevanten Grundlagen unverändert sind (Q12, Q46).
- Fehlt eine Quelle, heißt es „unbekannt“, „ohne Beleg“ oder „veraltet“, nie „erledigt“.
- Minimap schreibt beim Abnehmen und Zurückgeben nur ins Ticket, nie in Git und nie in die Konfiguration von Claude Code.
- Nie zwei Schreiber in einer Session: Nur mit gesetztem Haken startet nach der Rückgabe eine neue Session; Minimap tippt nie in eine laufende (Q16).

## Entscheidungen (Grilling 2026-12-14)

Herleitung und Wortlaut in [01](issues/01-umfang-klaeren.md) unter „Comments“.

**Epic**

- **Q1** Es bleibt bei drei Features: Prüfliste, Änderungen prüfen, Verified Delivery.
- **Q2** Den Zeilen-Diff zeigt Minimap selbst, nur lesend, mit neuem ADR neben ADR 0016 und der Git-Leiste aus ADR 0022 (`aenderungen-pruefen/01`). Kein Stage, kein Commit, kein Verwerfen von Hunks; der Absprung nach außen bleibt „Mit dem Programm des Systems öffnen“.
- **Q6** Kein Begriff **Lauf** im ersten Schritt; alles hängt am Ticket und seinem Worktree.
- **Q7** Durch Q35 abgelöst. Die Prüfseite zeigt, wer einen Beleg erhoben hat.
- **Q8** Erfolgsmaß: Clickdummy-Test, siehe oben; Rückblick nach vier Wochen. Q42 erweitert die ursprüngliche Entscheidung gegen eine Messung in der App.
- **Q20** Die Bau-Tickets warten auf die Abnahme des Clickdummys (02) durch den Nutzer. Der Test mit fünf Personen läuft daneben, fließt als Korrektur ein und blockiert nicht.

**Belege**

- **Q3** Belege stehen im Ticket. Screenshots folgen der Regel `issues/assets/`; lange Logs gehören nicht ins Ticket, der Beleg nennt Befehl und Ergebnis.
- **Q9** Format: eingerückte Zeile unter dem Kriterium, `  - Beleg: <art> · <text> · <commit>`. Arten `test`, `befehl`, `screenshot`, `commit`, `manuell`; der Commit ist Pflicht außer bei `manuell`; mehrere Belege je Kriterium, je eine Zeile. Der Leser der Kriterien (`src/shared/workflow/ticket-body.ts`) übergeht solche Zeilen schon heute.
- **Q10** **Beleg** gilt im Glossar auch für Kriterien; neu sind **Prüfliste** und **Prüfnotiz**.
- **Q12** Anderer Commit oder offene Änderungen machen einen Beleg zunächst veraltet. Q46 erlaubt die Weiterverwendung bei nachweislich unveränderten Grundlagen.
- **Q13** Durch Q35 erweitert. Die Session schreibt ihre Belege ins Ticket. Die Prüfseite unterscheidet weitere Quellen. Die Bestätigung eines einzelnen Kriteriums schließt das Ticket nicht (Q4).

**Abnahme und Review**

- **Q4** Nur der Mensch schließt, über „Abnehmen“ (oder von Hand im Status). Eine Review-Session gibt ein Urteil und lässt das Ticket in der Prüfspalte.
- **Q14** Das Urteil steht als `- <Datum>, Review: abnehmen — <Begründung>` bzw. `Review: zurückgeben — <Begründung>` unter `## Comments`; die Prüfseite zeigt das jüngste oben als Wort. Die Vorlage „Review“ wird umgeschrieben (06).
- **Q15** Auch `docs/agents/issue-tracker.md` dieses Repos („When reviewing“) und die Vorlage der Einrichtung folgen „Urteil statt Schließen“ (06).
- **Q16** Die Rückgabe bietet eine neue Session mit der Vorlage „Nacharbeit“ an (Q22). „Session fortsetzen“ später, über die Zustellung der Agent Inbox.

**Session und Prüfliste**

- **Q5** Der Session-Status bleibt bei vier Wörtern; „zur Prüfung“ ist ein Chip, abgeleitet vom Ticket in der Prüfspalte.
- **Q11** Änderungen und der Stand der Belege nur für Tickets mit Worktree; sonst „Kein Worktree“ und „unbekannt“.
- **Q17**, **Q18**, **Q19**: siehe [Prüfliste](../pruefliste/spec.md) und [Änderungen prüfen](../aenderungen-pruefen/spec.md).

### Clickdummy, Runde 2

- **Q21** Die Prüfung eines Tickets nutzt dieselbe Diff-Ansicht wie die Git-Leiste. Dateiliste, „Datei akzeptieren“ und Prüfnotizen ergänzen sie im Prüffluss. Die Git-Aktionen des Hauptordners bleiben in der Git-Leiste. Siehe [Änderungen prüfen](../aenderungen-pruefen/spec.md).

### Clickdummy, Runde 3

- **Q22** Im Dialog „Zurückgeben“ steht unter den Prüfnotizen der Haken „Danach Session starten“ mit der Vorlage „Nacharbeit“. Erst nach erfolgreicher Rückgabe startet bei gesetztem Haken eine neue Session. Ohne Haken bleibt es bei der Rückgabe. Ein zweiter Dialog entfällt.

### Clickdummy, Runde 4

- **Q23** Der Abschnitt „Zu prüfen“ bleibt im Feature Backlog. Eine Zeile öffnet direkt die Prüfseite des Tickets im Hauptbereich. Die Prüfung braucht weder das Board als Zwischenschritt noch ein seitliches Detailpanel. Die Prüfseite vereint Abnahme, Änderungen und Prüfnotizen. Der Rückweg führt zur Prüfliste.

### Clickdummy, Runde 5

- **Q24** „Zurückgeben“ zeigt noch nicht gespeicherte Prüfnotizen mit Text als „Entwurf“ und wählt sie vor. Der Nutzer kann sie einzeln abwählen. Nur die bestätigte Auswahl gelangt ins Ticket.
- **Q25** Bei wenig Platz ist die Dateiliste im Diff zunächst eingeklappt. Dateiname, Position, vorige und nächste Datei bleiben sichtbar. Die Liste lässt sich über „Dateien“ öffnen.

### Clickdummy, Runde 6

- **Q26** Der Auftrag steht immer offen über den Kriterien. Jede Zeile beginnt links mit dem Belegstatus als Wort. Rechts davon steht das Kriterium, der zugehörige Beleg direkt darunter. Noch nicht abgehakte Kriterien heißen zusätzlich „Offen“.
- **Q27** Ein eigener Reiter „Runbook“ gibt je Ticket eine Übersicht über alle Schritte bis zur Auslieferung, einschließlich Pull Requests, Befehlen, Deployments und manuellen Schritten ([07](issues/07-runbook.md)). Das Runbook beschreibt Schritte. Speicherung und Zugriff folgen Q72.

### Clickdummy, Runde 7

- **Q28** Im Dateibereich von „Änderungen“ filtert ein Suchfeld nach Dateiname und Pfad. Die Treffer bestimmen die Reihenfolge der Dateinavigation. Die Zähler im Reiter haben dieselbe Grundlinie wie der Name.
- **Q29** „Prüfnotizen“ erlaubt Notizen für das gesamte Ticket, auch ohne Worktree. Die Ansicht zeigt zuerst Ticketnotizen und dann Zeilennotizen nach Datei. Mehrzeiliger Text und lange Pfade bleiben vollständig zugänglich.
- **Q30** Die erste gespeicherte Prüfnotiz legt in der Inbox einen Chat für dieses Ticket an. Alle weiteren Prüfnotizen desselben Tickets gehören in denselben Chat. Ein Button öffnet ihn in der rechten Seitenleiste. Das Ticket bleibt im Hauptbereich. Siehe [08](issues/08-pruefchat.md).
- **Q31** Ein Notizeintrag im Chat erzeugt keine Zustellung und aktiviert keinen Agenten. Erst „Senden“ im Chat adressiert einen Agenten. Entwürfe bleiben bis zum Speichern oder zur bestätigten Übernahme lokal.
- **Q32** Die Rückgabe verknüpft den ganzen Chat als Kontext. Die Auswahl der einzelnen Notiztexte für den Kommentar bleibt unabhängig davon möglich. Der Verweis umfasst den Verlauf mit Korrekturen und früheren Fassungen. Im Entwurf wird die Chat-Verknüpfung beim Abwählen einer Notiz ebenfalls abgewählt und kann bewusst wieder gesetzt werden. Die Nacharbeit erhält den Verweis, wenn er im Rückgabekommentar steht.

### Grilling, Runde 8 · Auftrag und Vertrauen (2026-12-15)

- **Q33** Zum Start der Implementierung wird der vereinbarte Auftrag mit Kriterien, Designentscheidungen und verknüpften Prototypen versioniert festgehalten. Bei der Abnahme sind spätere Ergänzungen, Änderungen und Entfernungen gegenüber diesem Stand erkennbar.
- **Q34** Bereits beim Grilling und beim Schreiben der Tickets schlägt der Agent zu jedem Kriterium eine passende Prüfung und das erwartete Ergebnis vor. Der Mensch klärt offene und fachlich wichtige Fragen. Ein geplanter Nachweis zählt noch nicht als Ergebnis.
- **Q35** Die Herkunft ist je Beleg nachvollziehbar. Minimap unterscheidet die umsetzende Session, einen unabhängigen Review-Agenten, eine automatisierte Prüfung durch Minimap und eine menschliche Bestätigung. Es gibt keinen pauschalen Vertrauenswert. Ersetzt Q7 und erweitert Q13.
- **Q36** Beim Öffnen der Abnahme stehen die Punkte im Vordergrund, die menschliche Aufmerksamkeit benötigen. Dazu gehören Abweichungen, fehlende Prüfungen und offene Rückfragen. Erfolgreich nachgewiesene Kriterien sind zusammengefasst und jederzeit aufklappbar. Der Mensch entscheidet weiterhin über das Ticket (Q4).
- **Q37** Bei UI-Tickets dient die abgenommene Version des Clickdummys als Referenz. Entwurf und Umsetzung lassen sich im selben Zustand und bei gleicher Fenstergröße vergleichen. Die Umsetzung lässt sich im [Studio-Prüftab](../design-studio/spec.md) interaktiv prüfen. Die bestehende Freigabe des Prüftabs gilt weiterhin.

### Grilling, Runde 9 · Aussagekraft der Nachweise (2026-12-15)

- **Q38** Ein Kriterium ist **Nachgewiesen**, wenn eine nachvollziehbare Prüfung das erwartete Ergebnis für den vereinbarten Stand bestätigt. **Gemeldet** heißt, dass die umsetzende Session Erfolg meldet, aber eine unabhängige Bestätigung fehlt. **Klärungsbedarf** gilt bei fehlender Prüfung, Fehlschlag, veraltetem Stand oder Widerspruch. Nur „Nachgewiesen“ wird standardmäßig zusammengefasst (Q36). „Aktuell“ beschreibt weiterhin den Stand eines einzelnen Belegs (Q12). Ein aktueller Beleg kann einen Fehler zeigen.
- **Q39** Eine unabhängige [Review-Session](issues/09-unabhaengige-review.md) kann nach der Umsetzung automatisch starten. Der Start ist konfigurierbar. Die neue Session prüft anhand des ursprünglichen Auftrags, der Kriterien, der tatsächlichen Änderungen und der freigegebenen Werkzeuge. Sie bildet ihr erstes Urteil ohne die Bewertung der umsetzenden Session. Sie verändert weder Umsetzung noch Ticket und schließt es nie. Das Urteil bleibt der menschlichen Entscheidung zugeordnet (Q4, Q14).
- **Q40** Bei der Planung schlägt die Session die Prüftiefe entsprechend dem Risiko vor. Der Nutzer kann sie jederzeit anpassen. Beispiele sind ein inhaltlicher Vergleich für Dokumentation, visueller Vergleich und Interaktion für UI, Tests und Grenzfälle für Geschäftslogik, Integrität und Wiederherstellung für Migrationen sowie unabhängige Review und menschliche Bestätigung bei kritischen Funktionen.
- **Q41** Der Nutzer kann eine Prüfung direkt am Kriterium [wiederholen](issues/10-pruefung-wiederholen.md). Minimap nutzt Workflow und Studio mit ihren bestehenden Freigaben.
- **Q42** Eine [optionale lokale Auswertung](issues/11-lokaler-rueckblick.md) erfasst spätere Beanstandungen, zusätzliche Review-Funde, manuelle Wiederholungen und wieder geöffnete Tickets. Diese Erfahrungen dürfen Prüfempfehlungen verbessern. Es gibt weder eine pauschale Agentennote noch eine automatische Lockerung vereinbarter Anforderungen. Ergänzt Q8.

### Grilling, Runde 10 · Wiederprüfung (2026-12-15)

- **Q43** Bei jeder Rückgabe hält Minimap den damaligen Prüfstand fest. Dazu gehören der geprüfte Code, die Kriterien, die Belege, die Prüfnotizen und der damalige Stand des Inbox-Chats. Die Auswahl für die Übergabe bleibt davon getrennt (Q32). Der ursprüngliche Auftrag aus Q33 bleibt erhalten.
- **Q44** Bei der [Wiederprüfung](issues/12-wiederpruefung.md) öffnet die Prüfseite automatisch „Seit deiner letzten Prüfung“. Sie zeigt behobene und offene Beanstandungen, neue Änderungen, neue Antworten und unverändert nachgewiesene Kriterien. Der vollständige Auftrag bleibt erreichbar.
- **Q45** Jede Prüfnotiz bleibt im gemeinsamen Ticket-Chat nachvollziehbar. „Offen“ bezeichnet eine erstellte Notiz, „Übergeben“ eine in die Rückgabe aufgenommene Notiz und „In Bearbeitung“ die Arbeit daran. Meldet der Agent eine Korrektur, steht die Notiz auf „Bereit zur Prüfung“. Erst der Mensch setzt sie einzeln oder gesammelt auf „Erledigt“. Ein veralteter Zeilenbezug ist davon unabhängig.
- **Q46** Minimap beurteilt die [Gültigkeit je Beleg](issues/13-belege-weiterverwenden.md). Nur wenn die relevanten Grundlagen zuverlässig unverändert sind, darf ein früherer Beleg weitergelten. Bei unklaren Abhängigkeiten gilt Q12. Eine Übernahme ist keine erneute Prüfung.
- **Q47** [Änderungen ohne Zuordnung](issues/14-aenderungen-ohne-zuordnung.md) zu einer ursprünglichen Anforderung oder einer Prüfnotiz werden hervorgehoben. Der Agent soll sie begründen. Der Mensch entscheidet, ob sie akzeptabel sind.

### Grilling, Runde 11 · Abnahme mit wenig Aufwand (2026-12-15)

- **Q48** Vor der menschlichen Abnahme führt Minimap die vereinbarten und bereits freigegebenen Prüfungen im Hintergrund aus. Ausstehende Prüfungen bleiben sichtbar. Die Freigaben von Workflow und Studio sowie die Konfiguration der unabhängigen Review gelten weiterhin.
- **Q49** Die Übersicht am Anfang der Abnahme wird aus den Prüfdaten gebildet. Sie nennt nachgewiesene Kriterien, Abweichungen, nicht zugeordnete Änderungen, offene Rückfragen und den Umfang der Änderungen. Von jedem Befund führt ein direkter Weg zur Quelle.
- **Q50** Die visuelle Prüfung bietet „Nebeneinander“, „Überlagerung“ mit verschiebbarem Regler und „Unterschiede“ mit hervorgehobenen Abweichungen. Der Prüftab macht die Umsetzung interaktiv zugänglich (Q37).
- **Q51** Vor Abnahme und Rückgabe zeigt Minimap ausstehende Antworten mit Empfänger und Wartezeit. Der Nutzer kann abwarten, die Frage öffnen oder bewusst trotzdem entscheiden. Eine spätere Antwort gehört zur damaligen Prüfung und verändert die abgeschickte Rückgabe nicht.
- **Q52** Ein Klick auf „Abnehmen“ genügt, wenn alle vereinbarten Prüfungen erfolgreich, alle Kriterien nachgewiesen und weder unbestätigte Zusatzänderungen noch offene Beanstandungen oder Rückfragen vorhanden sind. Die Abnahme lässt sich kurzzeitig rückgängig machen. Bei Abweichungen bleibt die bewusste Bestätigung erhalten. Nur ein Mensch schließt das Ticket (Q4).

### Clickdummy, Runde 13 · Entscheidungen in den Vordergrund (2026-12-15)

- **Q53** Der aktuelle Zustand bestimmt die hervorgehobene Handlung auf der Abnahmeseite. Abweichungen führen zum Vergleich, ein geänderter Stand zum Standvergleich und den zulässigen erneuten Prüfungen. Bei ausstehender Antwort führt der Weg zum Chat, bei Nacharbeit zur nächsten Korrektur. Ein Schutzverstoß hebt „Zurückgeben …“ hervor. „Abnehmen“ erhält erst bei vollständiger Klärung Vorrang (Q52). Beide Entscheidungen bleiben für den Menschen erreichbar.
- **Q54** Direkt sichtbar sind der Auftrag, das Review-Urteil, offene Entscheidungen und relevante Abweichungen. Die Abnahme fasst erfolgreiche Nachweise, den Prüfplan, die persönliche Dateiprüfung und optionale Vorschläge hinter aufklappbaren Überschriften zusammen. Ein gemeinsamer Grund für veraltete Belege erscheint einmal. Jede einzelne Prüfung bleibt erreichbar. Der Fortschrittsbalken zeigt den Stand ohne zusätzliche Tabstopps.

Bei mehreren gleichzeitigen Befunden erprobt der Entwurf die Reihenfolge Schutzverstoß, geänderter Auftrag, fehlender oder veralteter Stand, offene Rückfrage, laufende Prüfung, Korrekturen und weitere Befunde. Die übrigen offenen Punkte bleiben sichtbar. Q77 übernimmt diese Reihenfolge für die erste Umsetzung.

### Clickdummy, Runde 14 · Geführt prüfen (2026-12-15)

- **Q55** Neben der bestehenden Detailansicht gibt es eine geführte Prüfung. Sie stellt jeweils einen offenen Punkt mit Erwartung, Beobachtung und direktem Zugriff auf den Beleg dar. Die Person kann ihn sichten, beanstanden oder zurückstellen und zwischen Führung und Details wechseln. Die Sichtung eines Punkts ändert die Beleglage nicht. Die Entscheidung über das Ticket erfolgt gesondert (Q4, Q52).
- **Q56** Die Prüfliste bietet eine Serie mit Auswahl nach Prüfbedarf, Nacharbeit, vollständigen Nachweisen, Epic oder Feature. „Pausieren“ hält die Einzelprüfung oder Serie an Ort und Stelle an. „Fortsetzen“ steht am selben Ort. Punkt, Scrollposition, Diff und Notizentwurf bleiben erhalten. Nur die ausdrückliche Navigation zum Feature Backlog verlässt die Prüfung in Richtung Backlog. Nach jeder bewussten Ticketentscheidung folgt das nächste Ticket. Eine gemeinsame Freigabe mehrerer Tickets gibt es nicht.
- **Q57** Eine Prüfnotiz kann sich zusätzlich auf ein Kriterium, Testergebnis, UI-Element, einen markierten Bereich oder einen Runbook-Schritt beziehen. Die Prüfung übernimmt den Bezug und die Fassung. Der gemeinsame Chat und die Rückgabe erhalten diesen Kontext (Q30–Q32).

Eine manuelle Bestätigung erfordert eine ausdrücklich beschriftete Aktion (Q60). „Beanstanden“ speichert eine Notiz und geht zum nächsten Punkt. Bei der Erprobung prüfen, ob diese Unterscheidung klar ist und ob der Nutzer nach einer Unterbrechung denselben Bezug wiederfindet.

### Clickdummy, Runde 15 · Orientierung in der geführten Prüfung

- **Q58** Die Pfeile und die entsprechenden Tasten navigieren zwischen Prüfpunkten. Am letzten Punkt ist der rechte Pfeil deaktiviert. Nach dem letzten Urteil folgt der Abschluss. Bei Punkten ohne manuelle Bestätigung führt auch „Zur Entscheidung“ dorthin. Die Pfeilleiste enthält keinen zusätzlichen Link zur Übersicht. Die Entscheidung behält die Navigation am gleichen Ort. „Zurück zu Punkt …“ führt zum zuletzt besuchten Punkt. Bei Tickets ohne Prüfpunkte entfällt die Punktnavigation.
- **Q59** Auf jedem Punkt und in der Entscheidung zeigt der Kopf die Dateizahl und hinzugefügte sowie entfernte Zeilen des Tickets. Das Statusfeld und Dateilinks aus Nachweisen öffnen den Diff im geführten Ablauf unter dem Titel. Fortschritt, Navigation und Aktionen bleiben erhalten. „Diff schließen“, ein erneuter Klick auf das Feld oder Escape zeigen wieder den Punkt oder die Entscheidung. Beim Weitergehen klappt der Diff ein. Die Leseposition bleibt pro Ticket erhalten. Bei fehlendem Worktree oder unbekannter Basis steht der Grund anstelle einer erfundenen Zahl (Q11).

### Runde 18 · Manuelle Abnahme, Belege und Bugs

- **Q60** „Erfüllt“ bestätigt ein manuell prüfbares Kriterium für die aktuelle Anforderung und Fassung. Der Prüfpunkt, die Detailansicht und die Abnahme verwenden denselben Stand und nennen die manuelle Herkunft. Navigation allein bestätigt nichts. Beanstandungen und zurückgestellte Punkte bleiben erkennbar. Ausgesetzte Tests, Abweichungen und unklare Stände bleiben offen. Erst „Abnehmen“ entscheidet über das Ticket.
- **Q61** Jeder Prüfpunkt bietet Textbelege, Screenshots und Dateien über Auswahl, Einfügen oder Ablegen. Anhänge lassen sich einzeln entfernen. Eine Datei allein bestätigt kein Kriterium. Notizen und Beanstandungen können Anhänge mitführen. Im Clickdummy bleiben sie bis zum Neuladen im Tab. Für die Umsetzung gilt Q73.
- **Q62** „Bug melden“ erstellt ein eigenes offenes Ticket unter „Gemeldete Bugs“ im Feature Backlog. Es verknüpft Ursprungsticket, Punkt und Prüfstand in beide Richtungen. Erwartung und vorhandene Belege werden zur Bearbeitung übernommen. Titel und Beobachtung sind erforderlich, Schritte zur Reproduktion optional. Der Prüfpunkt gilt als beanstandet. Die Meldung startet keinen Agenten und gibt das Ursprungsticket nicht automatisch zurück.

### Runde 19 · Rückmeldung in der Detailansicht

- **Q63** „Stand vergleichen“ zeigt die Herkunft der veralteten Nachweise, den aktuellen Stand und die betroffenen Kriterien. Der Start nennt die Zahl der automatischen Prüfungen. Die Prüfung zeigt Fortschritt und Ergebnis je Stand, getrennt von noch offenen Kriterien. Während der Prüfung ist die Abnahme deaktiviert. Eine veränderte Fassung erhält kein positives Ergebnis für den vorherigen Stand.
- **Q64** Die Einzelabnahme führt zur geschlossenen Ticketansicht. Sie nennt Ticket, Zeitpunkt, Stand und die Entfernung aus „Zu prüfen“. Bei bewusster Abnahme trotz offener Punkte bleiben diese einsehbar. Die schnelle Abnahme bietet weiterhin „Rückgängig“. In einer Serie bleibt die Rückmeldung beim nächsten Ticket und in der Bilanz erhalten.
- **Q65** Die Dateiprüfung zählt ausdrücklich akzeptierte Dateiversionen im Diff. Ihr Zähler ist unabhängig von der Bestätigung der Kriterien. Nur bei vorhandenem Verlauf darauf verweisen. Wenn ein Filter die zuletzt geöffnete Datei ausblenden würde, zeigt der Wiedereinstieg die Datei in der vollständigen Liste.

### Runde 20 · Urteil und Nacharbeitsauftrag

- **Q66** „Erfüllt“ bestätigt ein manuell prüfbares Kriterium und führt unmittelbar zum nächsten Prüfpunkt. Am letzten Punkt kündigt ein Hinweis die Entscheidung an. Pfeile ändern kein Urteil. Ausgesetzte Tests, unklare Stände und Abweichungen lassen sich nicht manuell grün markieren. „Beanstandung zurücknehmen“ bewahrt die Notiz und die Verknüpfung eines separat gemeldeten Bugs. Beide sind danach optional für die Übergabe.
- **Q67** „Zurückgeben“ stellt den Nacharbeitsauftrag im selben Dialog zusammen. Beanstandungen, verknüpfte Bugs, zugehörige Belege und nicht leere Notizentwürfe sind vorausgewählt. Allgemeine Prüfnotizen lassen sich über „Umfang anpassen“ ergänzen. Der Auftrag ist editierbar. Ein manuell bearbeiteter Text bleibt bei Änderungen der Auswahl und einem Wechsel zum Chat erhalten. Der gesamte Inbox-Chat ist eine bewusste Zusatzoption und wird bei Abwahl wieder deaktiviert (Q32). Die Session mit Vorlage „Nacharbeit“ bleibt im Beispiel vorausgewählt. Die Schaltfläche nennt den Sessionstart ausdrücklich. Der Rückgabekommentar enthält die ausgewählten Inhalte, der Prüfverlauf den damaligen Stand.

### Runde 21 · Ticketentscheidung und Dateiprüfung

- **Q68** Im Reiter „Abnahme“ stehen „Zurückgeben …“ und „Abnehmen“ in einer eigenen Zeile unter den offenen Punkten vor den aufklappbaren Abschnitten. Nachtrag vom 15.12.2026 nach der Abnahme des Prototyps. Auch in Änderungen, Prüfnotizen und Runbook stehen die Ticketaktionen in einer eigenen Zeile unterhalb des Inhalts. Die Titelleiste bleibt in allen Reitern frei von Aktionsknöpfen. Das gilt auch für das Ergebnis und „Nächstes Ticket“. Im Diff heißt die Ticketaktion „Ticket abnehmen“.
- **Q69** Im eingebetteten und im vollständigen Diff steht „Datei akzeptieren“ als primäre Aktion neben dem gleich hohen Umschalter „Diff | Datei“. „Akzeptiert“ mit Rücknahmesymbol nimmt die Entscheidung zurück. Die Akzeptanz ist an Ticket, Datei und Inhalt gebunden. Bei geändertem Inhalt ist die Datei wieder offen. Die Dateiprüfung bestätigt weder das Ticket noch ein Kriterium.

### Runde 22 · Dateifolge und Reiter

- **Q70** Nach „Datei akzeptieren“ bleiben Datei, Scrollposition und Prüfpunkt erhalten. „Akzeptiert“ nimmt die Bestätigung wieder zurück. Nur „Nächste offene Datei“ springt gezielt zur nächsten noch nicht akzeptierten Datei in der aktuellen Suche und Gruppierung, bei Bedarf wieder zum Anfang. Ohne offenen Treffer entfällt die Aktion. Dies gilt für den vollständigen und den eingebetteten Diff.
- **Q71** „Geführt prüfen“ steht als Link in der Reiterleiste. Prüfnotizen und Runbook teilen Inhaltsbreite, Abstände und die Position der Aktion zum Hinzufügen. Das Runbook zeigt Fortschritt und Filter über der Schrittliste. Details stehen bei ausreichendem Platz rechts, sonst unter dem ausgewählten Schritt.

### Übergabe an den Autopiloten · 15.12.2026

Der Nutzer hat den Prototyp in Runde 23 abgenommen und die Übergabe aller 35 Aufgaben auf PR #68 bestätigt. Anschließend hat der Nutzer die [direkte Umsetzung auf PR #68](specs/umsetzung.md) beauftragt. Der Autopilot bleibt aus. Der [Übergabeplan](specs/uebergabe.md) ordnet die Entscheidungen den Arbeitspaketen zu. Der Nutzertest in [25](issues/25-nutzertest.md) läuft getrennt.

**Produktentscheidungen aus der Übergabe**

- **Q72** Das Runbook liegt als versionierte Begleitdatei beim Ticket. Alle Statuswerte stammen zunächst aus manuellen Eingaben. Auch bei geschlossenen Tickets bleiben die Schritte über die Ticketdetails zugänglich und bearbeitbar. Keine automatische Statusabfrage und keine Ausführung.
- **Q73** Alle Anhänge, auch Dateien zu noch nicht übergebenen Befunden, sofort unter `issues/assets/` des Features speichern. Das gilt beim Hinzufügen, unabhängig von späterer Auswahl oder Rückgabe. Der Dateiverweis gehört zum ursprünglichen Prüfpunkt und Stand. Ein Abwählen oder Abbrechen entfernt die Datei nicht. Der Versionsverlauf folgt dem regulären Projekt-Commit. Minimap führt dafür keine Git-Aktion aus. Q19 gilt weiterhin für die Texte im Ticket.
- **Q74** Automatische unabhängige Review ist je Umgebung einschaltbar und ab Werk aus. Ohne technisch wirksamen Schreibschutz gibt es keinen Start. Keine Rückstufung auf eine schreibberechtigte Session. Das Urteil bleibt vom menschlichen Schließen getrennt.

**Technische Festlegungen und Übernahme des Referenzverhaltens**

- **Q75** Für den Prüfdiff gelten höchstens 5 000 Patchzeilen und 1 000 000 Bytes (`MAX_PATCH_BYTES`). Sobald eine Grenze überschritten wird oder der Patch abgeschnitten ist, gilt „Zu groß“. Nur innerhalb der freigegebenen Worktree-Grenze lesen. Git-Bedienung bleibt ausgeschlossen.
- **Q76** Der Ticket-Chat erhält einen eigenen lokalen Ereignistyp für Notizen und Korrekturen. Ein Ereignis hat keine Empfänger und ist keine sendbare Nachricht. Adressierte Inbox-Nachrichten behalten ihren Vertrag. Ein stabiler Verweis aus Umgebung, Ticket und Thread wird beim Öffnen gegen den registrierten Hauptordner aufgelöst. Die Nacharbeit erhält bei gewählter Verknüpfung den damaligen Verlauf über einen geprüften Lesezugang. Keine lokalen Absolutpfade oder Zugangsdaten ins Ticket schreiben. Bei fehlender Zuordnung die Quelle als nicht verfügbar kennzeichnen.
- **Q77** Die in Q53 beschriebene Priorität ist der Ausgangspunkt für die Umsetzung. Bei der Dateiprüfung gilt Q70. Eine manuelle Angabe ohne Commit zählt nicht als aktuelle automatische Prüfung. „braucht dich“ bleibt am Backlog vorrangig vor der Zahl der Prüfungen. Beendete Sessions erhalten keinen Chip. Alttickets bleiben einzeln prüfbar, auch ohne Beleg oder bekannten Worktree. Keine Sammelabnahme.

### UI-Texte nach der Abnahme

- **Q78** In allen Reitern genügen eindeutige Aktionen, Status und konkrete Ergebnisse. Keine Begleittexte, die eine Beschriftung nacherzählen. Der Abschnitt Dateiprüfung zeigt Zähler und verfügbare Links. Fehlende Voraussetzungen, Datenverlust, Zustellung und der Start einer Session bleiben erkennbar.

## Runde 12 · Was wir mit Nutzern prüfen wollen

Die [Auswertung von 27 öffentlichen Beiträgen und neun Studien](research/nutzerabnahme/bericht.md) beschreibt, wie Entwickler KI-Arbeit kontrollieren. Die folgenden Vorschläge sind im Clickdummy zu testen. Sie ergänzen die vereinbarten Entscheidungen, ohne neue Freigabepflichten festzulegen.

| Nutzerfrage | Vorschlag für die Prüfung | Bezug |
|---|---|---|
| Was muss trotz der Änderung weiter funktionieren? | Eine Schutzbedingung nennt Handlung, Erwartung und beobachtete Nebenwirkung. Beispiel: Beim Speichern einer Prüfnotiz darf keine Zustellung entstehen. | U05–U11, Q31, Q34 |
| Hat sich der Maßstab geändert? | Geänderte Tests und ihre früheren Erwartungen im Zusammenhang mit dem Kriterium öffnen. Eine geänderte Testdatei allein ist kein Fehler. | U08, U09, Q33, Q38 |
| Wo war ich? | „Zuletzt gelesene Datei öffnen“ führt zum persönlichen Lesestand. „Datei akzeptieren“ bezieht sich auf die konkrete Fassung. Der letzte Stand der Rückgabe und der ursprüngliche Auftrag bleiben getrennt. | U23–U27, Q43–Q46 |
| Welche Teile gehören zusammen? | Zwischen vollständiger Dateiliste und Gruppierung nach Anforderung wechseln. Beim Sprung vom Kriterium zum Diff bleiben die übrigen betroffenen Dateien erreichbar. | S1, U04, U12–U16, Q21 |
| Wann ist die Nacharbeit abgeschlossen? | Ein zusätzlicher Vorschlag kann zur späteren Betrachtung vorgemerkt werden. Er erweitert den Auftrag erst durch eine bewusste Entscheidung. Eine beobachtete Abweichung bleibt davon unberührt. | U03, U26, S9, Q47 |

Für den Test mit fünf Personen gelten die [Aufgaben aus der Nutzerforschung](research/nutzerabnahme/bericht.md#7--was-mit-echten-nutzern-zu-prüfen-bleibt) und Q8. Neben der Prüfzeit erfassen wir Fehlfreigaben, unbegründete Rückgaben und die Stelle, an der die Person den ausschlaggebenden Nachweis gefunden hat. Kürzere Prüfzeiten bei mehr übersehenen Fehlern sind kein Erfolg.

## Kandidaten aus der Recherche vom 2026-12-10

| Research-ID | Bedarf | Wohin |
|---|---|---|
| G03 | Unklar, welche Dateien ein Auftrag wirklich geändert hat | [Änderungen prüfen](../aenderungen-pruefen/spec.md) |
| G04 | Review verlangt den externen Editor | [Änderungen prüfen](../aenderungen-pruefen/spec.md) |
| G05 | Häkchen allein sind kein Beweis | hier, Tickets 03 und 04 |
| G06 | Session endet ohne brauchbares Ergebnis | später; kein Begriff **Lauf** im ersten Schritt (Q6) |
| G07 | Reviews sind nicht wiederholbar | Urteil der Review-Session (06), Vorlage „Nacharbeit“ (05), Herkunft der Belege (Q35) |
| G08 | Branch scheint fertig, Integration bricht | später, mit [GitHub](../github/spec.md) |
| G12 | Anforderungen und Tests schwer zuzuordnen | teilweise durch Belege je Kriterium; Rest später |

User Stories US01 (Prüfen) und US02 (Abnehmen) der Recherche gehören in dieses Epic. Grundlage aus der Wissensbasis vom 2026-12-12 (`docs/research/product-intelligence/`, lokal, nicht versioniert): UP-0003, UP-0018, OPP-0003, OPP-0008, GAP-0002, GAP-0008, GAP-0012, FR-0008, REC-0003, REC-0004, BLC-0003, BLC-0004, DEC-0006.

## Verwandt

- [Änderungen prüfen](../aenderungen-pruefen/spec.md) und [Prüfliste](../pruefliste/spec.md): die anderen Features des Epics.
- [Worktree Management](../worktree-management/spec.md): Basis und Branch eines Tickets, Worktree-Ansicht, „Zusammenführen …“.
- [Workflow-Board](../workflow-board/spec.md): Prüfspalte, Ticket-Details, Abnahmekriterien.
- [Session Templates](../session-templates/spec.md): Vorlagen „Umsetzen“, „Review“ und die neue „Nacharbeit“.
- [Always on Agents](../always-on-agents/spec.md): Läufe des Autopiloten enden in der Prüfspalte und landen damit in der Prüfliste.

## Tickets

[Tickets](issues/) und [Umsetzungsreihenfolge](specs/uebergabe.md).
