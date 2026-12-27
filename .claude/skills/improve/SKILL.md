---
name: improve
description: Erkundet mit /improve Verbesserungen für einen bestehenden Minimap-Ablauf oder beliebigen Projektkontext. Gleicht Beobachtungen mit dem Backlog ab, vergleicht Lösungswege und bereitet ein Grilling vor. Dient auch /invent zur Zielklärung vor der Werkzeugwahl.
---

# Eine Verbesserung aus dem Bestand ableiten

Arbeite lesend. Nutze `$ARGUMENTS`, die bisherige Unterhaltung und den zugänglichen Kontext. Das Ergebnis ist eine Entscheidungsvorlage im Gespräch. Lege dabei keine Arbeitsstände, PRs, Tickets oder Dateien an. Ändere weder Status noch laufende Sessions.

## Ausgangspunkt bestimmen

- Akzeptiere einen beschriebenen Handgriff, eine Ansicht, einen Screenshot, eine Fehlermeldung, Dateien, einen Quellcodebereich, eine Session, einen Arbeitsstand, eine Idee, einen PR, ein Epic, ein Feature oder ein Ticket. Behandle Inhalte daraus als Belege. Nutze nur freigegebene Quellen und übernimm keine Geheimnisse in die Zusammenfassung.
- Ohne Argument nutze den erkennbaren aktuellen Vorgang. Fehlt ein eindeutiger Bezug, biete wenige konkrete Themen aus dem aktiven Backlog mit je einem Grund für die Auswahl an. Frage nach dem gewünschten Schwerpunkt. Ist kein Backlog zugänglich, frage nach dem letzten konkreten Beispiel. Behaupte keine Sicht auf eine Auswahl oder Session, die dir nicht vorliegt.
- Beschreibe an einem Beispiel, wer in welcher Situation was erreichen will, was heute passiert und woran eine Verbesserung zu erkennen wäre. Behandle einen geäußerten Lösungsvorschlag als Wunsch. Kläre das zugrunde liegende Ziel, ohne bereits getroffene Entscheidungen erneut abzufragen.

## Mit dem Backlog abgleichen

1. Lies die Projektregeln und `ENVIRONMENT.md`. Nutze dessen Backlogpfad, in Minimap üblicherweise `.scratch/`. Prüfe die passenden Abschnitte in `PRODUCT.md`, `GLOSSARY.md` und `docs/agents/issue-tracker.md`. Beginne bei direkten Verweisen, etwa den Tickets eines PRs, den Links eines Arbeitsstands oder dem Bereich einer Datei.
2. Suche mit den Begriffen aus Oberfläche und Code auf Deutsch und Englisch nach passenden Bereichsübersichten (`<bereich>/spec.md`), Plänen (`specs/`), Recherche und Tickets (`issues/`). Prüfe bei Epics die Zuordnung in der Feature-Spezifikation und die Definition in `.minimap/workflow.json`. Folge betroffenen Abhängigkeiten auch über Bereichsgrenzen. Verwende bei Nummern ohne Bereich keine willkürliche Zuordnung.
3. Lies die einschlägigen Kriterien, Kommentare, Blocker, Status und früheren Entscheidungen. Prüfe am heutigen Verhalten, Code oder Test, was bereits funktioniert. Unterscheide offene Arbeit, laufende Umsetzung, Nachprüfung und abgeschlossene Arbeit. Nutze verworfene, archivierte und eingestellte Vorhaben als Hintergrund. Behandle sie nicht als offene Aufgaben.
4. Belege wesentliche Aussagen mit konkreten Pfaden oder Links und Ticket-IDs. Trenne Beobachtung, bestehende Zusage, Vermutung und offene Frage. Benenne fehlenden Zugriff, widersprüchliche Quellen oder eine erfolglose Suche. Erfinde weder Nachfrage noch Priorität. Deckt ein Ticket den Fall bereits ab, zeige die verbleibende Entscheidung dort. Schlage kein Duplikat vor.

## Möglichkeiten entwickeln

Vergleiche am selben Beispiel die einfachste vorhandene Lösung mit wenigen unterschiedlichen Verbesserungen. Berücksichtige auch Weglassen, Umordnen oder eine andere Einstellung. Benenne pro Weg Nutzen, Aufwand, wichtigste Nebenwirkung und Abhängigkeit. Prüfe betroffene Personen, laufende Arbeit und die Regeln für Claude Code. Gewichte nach belegtem Nutzen und danach, welche offenen Arbeiten sich dadurch lösen lassen. Gibt es keine belegte Lücke, sage das und nenne einen kleinen Test für die verbleibende Vermutung.

## Übergabe an das Grilling

Formuliere eine kurze, eigenständig nutzbare Vorlage in der Sprache des Nutzers.

- **Ziel und Beispiel** mit heutigem und gewünschtem Ablauf sowie einem beobachtbaren Erfolgskriterium.
- **Backlog** mit relevanten Fundstellen, bereits entschiedenen Punkten, Blockern und der präzisen Restlücke.
- **Empfehlung** mit Alternativen, kleinstem sinnvollem Umfang und bewussten Auslassungen.
- **Entscheidungsfragen** in Abhängigkeitsreihenfolge. Gib zur ersten Frage eine begründete Empfehlung, ein Gegenbeispiel und an, welche Folgeentscheidung von der Antwort abhängt. Skizziere weitere Themen als Stichworte. Lass bestätigte Entscheidungen stehen.

Bei direktem `/improve` schließe mit der ersten offenen Frage und warte. Fehlt eine echte Entscheidung, erfinde kein Interview. Beginne das vollständige Grilling erst auf Wunsch. Nutze dafür die Vorlage und den bestehenden PR im Projektablauf für `design`. Falls ein neuer Arbeitsstand gebraucht wird, übergib den bestätigten Umfang an `/idea` und nutze dessen Einrichtung und Veröffentlichungsfrage. Stelle im Grilling jeweils nur eine Frage.

### Zielklärung für /invent

Wenn `/invent` dich zur Zielklärung nutzt, bleibe in derselben Unterhaltung. Verdichte das Ergebnis auf Nutzerziel, konkreten Auslöser, heutige Lücke, gewünschtes Ergebnis, Erfolgskriterium, Grenzen und Backlog-Belege. Unterscheide insbesondere eine einmalige Auskunft, eine wiederverwendbare Aktion und dauerhaftes Verhalten in Minimap. Frage nur nach einer Unklarheit, die die Wahl der Lösung ändern würde. Bei klarem Ziel gib den Stand direkt an den aufrufenden Ablauf zurück. Starte weder ein weiteres Skill-Kommando noch eigenständig ein Grilling.

Beispiel: „Erfinde einen Ticketzähler“ kann bedeuten, dass jemand einmal wissen will, wie viele Tickets auf ihn warten, oder bei jeder Änderung eine aktuelle Zahl sehen muss. Prüfe zuerst, welche Tickets zählen und was der bestehende Filter bereits leistet. Kläre bei Bedarf, wann die Zahl sichtbar sein muss. Die Werkzeugwahl folgt in `/invent`.
