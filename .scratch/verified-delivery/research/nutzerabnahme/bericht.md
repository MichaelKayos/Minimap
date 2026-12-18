# Wie wollen Menschen KI-Arbeit abnehmen?

Minimap · Nutzerforschung zu PR 68 · 15. Dezember 2026

**Die wichtigste Bitte ist, bei der Abnahme nicht noch einmal zum Ermittler werden zu müssen.** Wer eine Aufgabe delegiert, möchte erkennen, was tatsächlich geliefert wurde, welche Unsicherheit bleibt und was sich seit der eigenen Prüfung verändert hat. Eine gute Oberfläche unterstützt dabei zwei legitime Arbeitsweisen. Manche prüfen riskante Ausnahmen zuerst. Andere wollen jeden Abschnitt sehen und selbst entscheiden. Beide brauchen eine vollständige, verlässliche Grundlage.

**Empfehlung für die nächste Runde:** Am Beispiel der gemeinsamen Inbox zuerst den Nachweis einer Nebenwirkung, einen persönlichen Prüfstand und einen klaren Abschluss der Nacharbeit testen. Diese drei Vorschläge lassen sich vom heutigen Entwurf aus erproben, ohne einen weiteren Reiter einzuführen.

## 1 · Wie eine effektive Abnahme aus Nutzersicht abläuft

Die Fragen in dieser Tabelle sind aus den Quellen verdichtet. Sie sind keine wörtlichen Zitate. Die letzte Spalte enthält Vorschläge für Minimap.

| Moment | Frage der prüfenden Person | Was in den Quellen auffällt | Konsequenz für Minimap |
|---|---|---|---|
| Auftrag öffnen | Was war vereinbart und was sollte unverändert bleiben? | Fehlender Projektkontext, verschobene Ziele und zusätzliche Arbeiten erschweren das Urteil. [S2](https://arxiv.org/pdf/2610.21144) · [U01](https://github.com/openai/codex/issues/61965) · [U02](https://github.com/openai/codex/issues/56223) · [U03](https://github.com/openai/codex/issues/38375) | Auftrag, Schutzbedingungen und spätere Änderungen gemeinsam zeigen. |
| Überblick gewinnen | Wo lohnt sich meine Zeit? | Entwickler wünschen sowohl kompakte Übersichten als auch Zugriff auf alle Änderungen. [S1](https://arxiv.org/html/2606.01969v1) · [U12](https://github.com/openai/codex/issues/31424) · [U13](https://github.com/openai/codex/issues/40220) · [U14](https://forum.cursor.com/t/diff-iculty-seeing-whats-changing-agent-window/157588) · [U17](https://www.reddit.com/r/ClaudeCode/comments/1ue76os/how_are_you_all_reviewing_code_when_youve_got/) | Ausnahmen zuerst, alle Änderungen jederzeit zugänglich. Eine vollständige Liste muss ohne langes Aufklappen erreichbar sein. |
| Ergebnis nachvollziehen | Welche Beobachtung bestätigt das Verhalten? | Ein grüner Build kann mit einem defekten Nutzerweg zusammenfallen. [U05](https://github.com/openai/codex/issues/60658) · [U06](https://github.com/anthropics/claude-code/issues/51037) · [U08](https://forum.cursor.com/t/how-do-you-check-your-app-still-works-after-agent-mode-changes-it/178919) · [U09](https://forum.cursor.com/t/agent-ignored-reset-and-workspace-rules-despite-hash-locks-and-134-tests-repeated-false-fixed-claims-on-intermittent-ui-bug/164172) · [U10](https://www.reddit.com/r/ClaudeCode/comments/1xnjz03/how_do_you_get_claude_code_to_verify_behavior/) | Konkrete Handlung, erwartete Wirkung, tatsächliche Wirkung und direkt zugängliche Quelle zeigen. Ungeprüfte Fälle ausdrücklich nennen. |
| In die Tiefe gehen | Wo ist die entscheidende Änderung und warum ist sie da? | Zusammengehörige Abschnitte und freie Navigation sind wertvoll. [S1](https://arxiv.org/html/2606.01969v1) · [U04](https://www.reddit.com/r/codex/comments/1xwv1gr/how_do_you_review_which_agent_changed_what/) · [U16](https://github.com/anthropics/claude-code/issues/42448) · [U19](https://github.com/anthropics/claude-code/issues/44787) | Vom Kriterium zum Ausschnitt und von dort zur ganzen Datei. Auch die Gegenrichtung anbieten. |
| Widersprechen | Wie gebe ich diesen einen Punkt zurück, ohne den Rest zu verlieren? | Rückmeldungen sammeln, an der Quelle halten und erst bewusst übergeben. [U18](https://github.com/anthropics/claude-code/issues/4322) · [U19](https://github.com/anthropics/claude-code/issues/44787) · [U20](https://github.com/openai/codex/issues/28890) · [U21](https://github.com/openai/codex/issues/58822) | Zwischen Notiz, Frage und Arbeitsauftrag unterscheiden. Den Umfang vor dem Senden prüfen. |
| Wieder einsteigen | Was habe ich schon gesehen, was ist neu, wer ist am Zug? | Lesen ist keine Antwort. Der letzte Agentenschritt ist nicht der persönliche Prüfstand. [U22](https://github.com/anthropics/claude-code/issues/100228) · [U23](https://github.com/openai/codex/issues/28603) · [U24](https://github.com/openai/codex/issues/49723) · [U25](https://github.com/openai/codex/issues/40830) · [U27](https://forum.cursor.com/t/centralized-review-panel-for-ai-generated-changes/144947) | Gelesene Bereiche, beantwortete Fragen und fachliche Erledigung getrennt halten. |
| Abschließen | Wann kann ich die Verantwortung übernehmen? | Zusätzliche Vorschläge lösen weitere Runden aus, auch wenn sie außerhalb des vereinbarten Umfangs liegen. [U03](https://github.com/openai/codex/issues/38375) · [U26](https://github.com/openai/codex/issues/58518) · [S9](https://arxiv.org/abs/2607.21997) | Vereinbarte Korrekturen und neue Vorschläge getrennt zeigen. Der Mensch entscheidet, ob ein Vorschlag Teil dieser Lieferung wird. |

## 2 · Was Nutzer selbst sagen

> “I should not have to interrogate the assistant after handoff to discover its testing limits.”

Bei einer Webdemo waren einige wichtige Wege geprüft. Erst Nachfragen machten die Lücken sichtbar. Der konkrete Wunsch war eine ehrliche Übergabe je Funktion einschließlich Fehlerfällen und nicht getesteter Umgebungen. [Codex #60658](https://github.com/openai/codex/issues/60658)

> “The build passes, but every now and then a user flow is broken”

Die Person nennt Formulare, Weiterleitungen und Fehler nach der Anmeldung. Sie begrenzt Aufgaben, sucht unerwartete Dateien und spielt kritische Abläufe selbst durch. Genau diese bereits geleistete Arbeit kann Minimap unterstützen. [Cursor-Forum](https://forum.cursor.com/t/how-do-you-check-your-app-still-works-after-agent-mode-changes-it/178919)

> “The question is still unanswered, but nothing marks it anymore.”

Bei mehreren Sitzungen verschwindet ein Hinweis nach dem Öffnen. Die Verantwortung für die nächste Handlung bleibt beim Menschen. Für die Inbox folgt daraus, auch nach dem Lesen an die offene Entscheidung zu erinnern. [Claude Code #100228](https://github.com/anthropics/claude-code/issues/100228)

> “In practice I may review some files, ask for fixes, then need the app to preserve which parts are already done”

Das beschreibt eine teilweise abgeschlossene Prüfung mitten in der Arbeit. Ein Vergleich ab dem letzten Commit oder der letzten Rückgabe erfasst diesen Zustand nicht vollständig. [Codex #28603](https://github.com/openai/codex/issues/28603)

## 3 · Welche Probleme wie gut belegt sind

**Vertrauen und Kontrolle.** In einer partizipativen Studie mit JetBrains entfielen 12 der 17 Stimmen für besonders schwere Probleme auf Vertrauen und fünf auf Kontrollverlust. Das sind abgegebene Stimmen, keine Prozentsätze der Entwicklerpopulation. In der anschließenden Befragung nach einer Demonstration lag die Bewertung des Prüfens einzelner Codeabschnitte bei 3,91/5, der Dateianalyse bei 3,69 und der Übersicht bei 3,50. Die Studie zeigt einen plausiblen Wunsch nach mehreren Detailstufen. Sie beweist nicht, dass die vorgeschlagene Oberfläche Fehler besser findet. [S1](https://arxiv.org/html/2606.01969v1)

**Fachlicher Kontext.** Von 239 befragten Fachleuten gaben 61,1 % an, bei KI-PRs mehr Belege zu verlangen. Innerhalb der 158 Antworten, die eine schwierigere Freigabe beschrieben, waren fehlender Projektkontext oder fachliche Grenzen mit 64 Nennungen besonders auffällig. Unklare Absicht und fehlende Verantwortlichkeit wurden je 47-mal, plausibel aussehende Fehler 46-mal zugeordnet. Mehrfachzuordnungen waren möglich. Die Relevanz eines Tests und seine Passung zum Projekt verdienen mindestens so viel Platz wie sein Ergebnis. [S2](https://arxiv.org/pdf/2610.21144)

**Aufmerksamkeitskosten.** Eine Fallstudie in einem Unternehmen fand ungefähr eine Verdopplung der Prüflast pro Reviewer. Ein Experiment mit Blickerfassung fand längere Fixationszeiten bei als KI-generiert gekennzeichnetem Code, ohne größere Gründlichkeit. Die Studien untersuchen verschiedene Situationen. Zusammen legen sie nahe, dass ein zusätzliches KI-Label nur begrenzt weiterhilft. Entscheidender ist der Weg zur überprüfbaren Stelle. [S5](https://www.microsoft.com/en-us/research/publication/ai-writes-faster-than-humans-can-review-a-longitudinal-study-of-an-enterprise-2x-mandate/) · [S7](https://arxiv.org/abs/2606.26505)

**Aufsicht beginnt vor dem ersten Diff.** In Interviews mit 17 erfahrenen Entwicklern wurden vorab gesetzte Grenzen, gemeinsame Planung, laufende Beobachtung und abschließende Prüfung beschrieben. In einer weiteren Beobachtungsstudie mit 19 Entwicklern und 33 realen Aufgaben ging schrittweise Zusammenarbeit mit mehr Erfolg einher. Für Minimap bedeutet das, dass Q33 und Q34 einen wesentlichen Teil der späteren Prüfarbeit vorbereiten. [S3](https://www.microsoft.com/en-us/research/publication/human-oversight-of-agentic-systems-in-practice-examining-the-oversight-work-challenges-and-heuristics-of-developers-using-software-agents/) · [S4](https://www.microsoft.com/en-us/research/publication/sharp-tools-how-developers-wield-agentic-ai-in-real-software-engineering-tasks/)

**Mehr Review ist nicht automatisch besser.** Eine Analyse von 470 Diskussionen über ungelöste Agentenkommentare fand unter anderem falsche Vorschläge und bewusste Designentscheidungen als häufigste Muster. Eine andere Studie zeigt, dass eine Ablehnung auch aus Prozessgründen erfolgen kann. Ein offener Kommentar, eine abgelehnte Änderung und ein nachgewiesener Fehler sind verschiedene Sachverhalte. [S8](https://arxiv.org/abs/2605.22534) · [S9](https://arxiv.org/abs/2607.21997)

## 4 · Unterschiedliche Nutzer, unterschiedliche Einstiege

Das sind Arbeitsweisen aus der Synthese. Eine Person kann je nach Aufgabe zwischen ihnen wechseln.

| Arbeitsweise | Typische Sorge | Sinnvoller Einstieg |
|---|---|---|
| Mehrere Agenten parallel steuern | Ich verliere den nächsten eigenen Schritt und die Herkunft einer Änderung. | „Braucht meine Entscheidung“ mit verantwortlichem Agenten, Aufgabe und offenem Punkt. [U04](https://www.reddit.com/r/codex/comments/1xwv1gr/how_do_you_review_which_agent_changed_what/) · [U17](https://www.reddit.com/r/ClaudeCode/comments/1ue76os/how_are_you_all_reviewing_code_when_youve_got/) · [U22](https://github.com/anthropics/claude-code/issues/100228) |
| Änderungen fachlich prüfen | Eine kleine Änderung bricht eine bisher funktionierende Produktregel. | Originalanforderung, kritischer Gegenfall und betroffene Nachbarfunktion. [U02](https://github.com/openai/codex/issues/56223) · [U08](https://forum.cursor.com/t/how-do-you-check-your-app-still-works-after-agent-mode-changes-it/178919) · [U10](https://www.reddit.com/r/ClaudeCode/comments/1xnjz03/how_do_you_get_claude_code_to_verify_behavior/) |
| Als Maintainer Verantwortung übernehmen | Nach außen funktioniert es, aber zentrale Architektur oder Abhängigkeiten wurden verändert. | Vollständiger Diff, neue Abhängigkeiten, geänderte Tests und Begründung je Zusatzänderung. [U02](https://github.com/openai/codex/issues/56223) · [U12](https://github.com/openai/codex/issues/31424) · [U16](https://github.com/anthropics/claude-code/issues/42448) · [S2](https://arxiv.org/pdf/2610.21144) |
| Ohne tiefe Codekenntnis abnehmen | Ich kann die Oberfläche beurteilen, aber den technischen Folgeschaden nicht erkennen. | Bedienen und Vorher/Nachher ansehen. Offene technische Fragen gezielt an einen Menschen oder eine unabhängige Prüfung weitergeben. [U11](https://www.reddit.com/r/ClaudeCode/comments/1y8fqdw/as_someone_who_cant_read_code_how_do_you_know/) · [S6](https://arxiv.org/abs/2605.24521) |

Die letzte Gruppe ist eine angrenzende Zielgruppe. Das Produkt richtet sich vorrangig an Entwicklerteams. Eine erfolgreiche visuelle Abnahme sagt entsprechend wenig über die Wartbarkeit des Codes.

## 5 · Welche Funktionen konkret gewünscht werden

Die Reihenfolge ist meine Empfehlung für Minimap. Sie kombiniert mögliche Folgen eines Fehlers, Hinweise aus unterschiedlichen Quellen und den bereits vorhandenen Entwurf. Sie bildet keine gemessenen Marktanteile oder Abstimmungsergebnisse ab.

| Wunsch | Herkunft | Stand im Entwurf und empfohlene nächste Entscheidung |
|---|---|---|
| **1. Ungeprüfte Funktionen und Grenzen erkennen** | Ausdrücklicher Wunsch, [U01](https://github.com/openai/codex/issues/61965) · [U05](https://github.com/openai/codex/issues/60658) · [U07](https://github.com/anthropics/claude-code/issues/65982) | Q34–Q38 unterscheiden Plan, Meldung und Nachweis. Ergänzen, welche Variante eines Kriteriums ungeprüft geblieben ist. Ein teilweise getesteter Fall darf nicht unbemerkt in „Nachgewiesen“ verschwinden. |
| **2. Tatsächliches Verhalten öffnen und erneut ausführen** | Gewünschte Browserprüfung und gelebte Praxis, [U06](https://github.com/anthropics/claude-code/issues/51037) · [U08](https://forum.cursor.com/t/how-do-you-check-your-app-still-works-after-agent-mode-changes-it/178919) · [U09](https://forum.cursor.com/t/agent-ignored-reset-and-workspace-rules-despite-hash-locks-and-134-tests-repeated-false-fixed-claims-on-intermittent-ui-bug/164172) · [U10](https://www.reddit.com/r/ClaudeCode/comments/1xnjz03/how_do_you_get_claude_code_to_verify_behavior/) | Q37, Q41 und Q50 sind gut begründet. In der Belegansicht die relevante Aktion und den beobachteten Zustand anzeigen. Bei visuellen Fragen den Studio-Vergleich, bei Zustellungen den Journaleintrag öffnen. |
| **3. Gesehenen Stand zwischen Runden behalten** | Ausdrücklicher Wunsch, [U23](https://github.com/openai/codex/issues/28603) · [U24](https://github.com/openai/codex/issues/49723) · [U25](https://github.com/openai/codex/issues/40830) · [U27](https://forum.cursor.com/t/centralized-review-panel-for-ai-generated-changes/144947) | Q43–Q46 vergleichen mit der letzten Rückgabe. Zusätzlich den persönlichen Prüfstand pro Abschnitt testen. Alte Belege und persönlich gelesene Stellen separat führen. |
| **4. Feedback am Ursprung sammeln und zusammen übergeben** | Ausdrücklicher Wunsch, [U18](https://github.com/anthropics/claude-code/issues/4322) · [U19](https://github.com/anthropics/claude-code/issues/44787) · [U20](https://github.com/openai/codex/issues/28890) · [U21](https://github.com/openai/codex/issues/58822) | Q29–Q32 treffen diesen Bedarf. Der nächste Nachweis ist das Wiederherstellen eines ungesendeten Entwurfs nach Unterbrechung. Die Zuordnung zu Stelle und Stand muss erhalten bleiben. |
| **5. Ein klares Ende der Nacharbeit** | Berichtete Schleifen, [U03](https://github.com/openai/codex/issues/38375) · [U26](https://github.com/openai/codex/issues/58518) · [S9](https://arxiv.org/abs/2607.21997) | Q47 behandelt ungeplante Codeänderungen. Ergänzend neue Review-Forderungen sichtbar vom eigentlichen Auftrag trennen. Nur ein Mensch erweitert den Umfang. |
| **6. Schnelle Orientierung bei vollständigem Zugriff** | Unterschiedliche Wünsche, [U12](https://github.com/openai/codex/issues/31424) · [U13](https://github.com/openai/codex/issues/40220) · [U14](https://forum.cursor.com/t/diff-iculty-seeing-whats-changing-agent-window/157588) · [U16](https://github.com/anthropics/claude-code/issues/42448) · [S1](https://arxiv.org/html/2606.01969v1) | Q36 behalten. Auf Wunsch „Alle Abschnitte“, Tastatursprung zur nächsten Änderung und freie Navigation. Eine selektive Beanstandung passt zum lesenden Diff. Ein partielles Anwenden von Code wäre eine eigene Produktentscheidung. |
| **7. Zuständigkeit nach einer Unterbrechung** | Nutzerwunsch plus abgeleitete Lösung, [U04](https://www.reddit.com/r/codex/comments/1xwv1gr/how_do_you_review_which_agent_changed_what/) · [U17](https://www.reddit.com/r/ClaudeCode/comments/1ue76os/how_are_you_all_reviewing_code_when_youve_got/) · [U22](https://github.com/anthropics/claude-code/issues/100228) | Q51 nennt offene Antworten. In der Prüfliste zusätzlich unterscheiden, ob ich selbst, ein Agent oder jemand anderes am Zug ist. Die Herkunft bis zur verantwortlichen Aufgabe zeigen. |

### Drei Wünsche, die sich widersprechen

- **„Alles sofort sichtbar“ und „den Chat bitte kurz halten“.** In Cursor möchte eine Person alle Diffs auf einmal aufklappen. Ein Codex-Nutzer möchte sie gerade aus dem Chat heraushalten. Die gemeinsame Anforderung ist Kontrolle über die Detailtiefe. Ein vollständiger Diff gehört in „Änderungen“, die Diskussion bekommt eine knappe Referenz, die sich öffnen lässt. [U13](https://github.com/openai/codex/issues/40220) · [U14](https://forum.cursor.com/t/diff-iculty-seeing-whats-changing-agent-window/157588)
- **„Mehr Autonomie“ und „ich will jeden Schritt freigeben“.** Wer Routinetätigkeiten delegiert, möchte den Agenten nicht beaufsichtigen müssen. Bei risikoreichen Aufgaben wird dieselbe Autonomie als Kontrollverlust erlebt. Die gewählte Prüftiefe und bereits erteilte Freigaben können das Verhalten steuern. Eine stille Erweiterung wäre riskant. [U15](https://github.com/microsoft/vscode/issues/342250) · [U17](https://www.reddit.com/r/ClaudeCode/comments/1ue76os/how_are_you_all_reviewing_code_when_youve_got/) · [S3](https://www.microsoft.com/en-us/research/publication/human-oversight-of-agentic-systems-in-practice-examining-the-oversight-work-challenges-and-heuristics-of-developers-using-software-agents/)
- **„Automatisch gründlicher prüfen“ und „endlich abschließen können“.** Die erste Bitte betrifft die Abdeckung vereinbarter Anforderungen, die zweite die unkontrollierte Ausweitung nach jeder Runde. Ein neuer Fehler im beauftragten Verhalten bleibt relevant. Ein zusätzlicher Gestaltungswunsch wird getrennt angeboten. [U01](https://github.com/openai/codex/issues/61965) · [U03](https://github.com/openai/codex/issues/38375) · [U26](https://github.com/openai/codex/issues/58518)

### Wünsche, die ich nicht unverändert übernehmen würde

In der Designstudie wünschten sich mehrere Personen farbliche Hinweise auf die Sicherheit des Modells. Weitere Wünsche betrafen Testabdeckung, gemeinsame Prüfung und freie Navigation. Die Messung belegt Interesse an diesen Ideen, keine korrekte Kalibrierung der Modellkonfidenz. Für Minimap würde ich beobachtbare Gründe wie „Test geändert“, „nicht ausgeführt“ oder „abweichendes Ergebnis“ hervorheben. Eine hohe Modellkonfidenz darf keine Prüfung ersetzen. [S1](https://arxiv.org/html/2606.01969v1)

Auch die exakt gewünschte **Ein-Klick-Abnahme**, ein **einziger Chat pro Ticket**, die **automatische zweite Review-Session** und der **automatisch vorausgewählte vollständige Chatverweis** sind durch diese Stichprobe nicht als allgemeine Nutzerwünsche belegt. Rückmeldungen sammeln und sicher zusammen übergeben ist deutlich besser gestützt als die konkrete Aufteilung in Chat, Reiter und Schaltflächen.

## 6 · Drei neue Hypothesen für PR 68

### A · Was muss unverändert bleiben?

Die heutige Sicht prüft weitgehend, ob der vereinbarte neue Zustand erreicht wurde. Nutzer berichten auch von Schäden an bisherigem Verhalten. Ergänzend zu den Kriterien sollte der Agent vor dem Start wenige konkrete Schutzbedingungen vorschlagen. Nur relevante Bedingungen werden übernommen. Keine neue Pflichtliste pro Ticket.

**Beispiel zur Inbox.** Der Nutzer speichert eine Notiz. Genau ein Chat ist vorhanden. Es darf keine Agentenzustellung entstanden sein. Bei einer zweiten Notiz bleibt die Chat-ID identisch. Erst „Senden“ erzeugt die adressierte Nachricht. Ein Screenshot kann den Chat zeigen. Ob die Warteschlange unverändert blieb, muss separat geprüft werden.

**Kleine Erweiterung.** Am Kriterium „Ein Chat pro Ticket“ steht eine zweite Ergebniszeile „Beim Speichern 0 neue Zustellungen“. Der Klick führt zum geprüften Ereignis. Fehlt der Nachweis, lautet die Anzeige „Zustellung nicht geprüft“. Das Beispiel ist ein Designvorschlag, kein beobachteter Lauf.

### B · Was habe ich persönlich schon geprüft?

| Bezug | Beantwortet | Beispiel |
|---|---|---|
| Vereinbarter Auftrag | Haben wir noch dasselbe Ziel? | Vier Anforderungen kamen nach Beginn hinzu. |
| Letzte Rückgabe | Was hat die Nacharbeit verändert? | Zwei Dateien korrigiert, eine Zusatzänderung entfällt. |
| Eigener Prüfstand | Was muss ich selbst noch lesen? | Datei A war gelesen und hat sich geändert. Datei B wurde noch nie gelesen. Datei C ist seit meiner Prüfung unverändert. |

Der [Clickdummy](https://github.com/MichaelKayos/Minimap/blob/d010f4cb43ab69df596c30ee329f869cbd34181e/.scratch/verified-delivery/prototype/prueffluss/clickdummy.html#L1612) berechnet Änderungen seit einer Rückgabe und verwendet für die [Dateimarkierung](https://github.com/MichaelKayos/Minimap/blob/d010f4cb43ab69df596c30ee329f869cbd34181e/.scratch/verified-delivery/prototype/prueffluss/clickdummy.html#L1738) im Beispiel Pfad und Änderungsart. Die [Spezifikation](https://github.com/MichaelKayos/Minimap/blob/d010f4cb43ab69df596c30ee329f869cbd34181e/.scratch/verified-delivery/spec.md) und das [Diff-Ticket](https://github.com/MichaelKayos/Minimap/blob/d010f4cb43ab69df596c30ee329f869cbd34181e/.scratch/aenderungen-pruefen/issues/03-diff-ansicht-im-feld.md) sehen bereits die Bindung an den Inhalt vor. Die neue Hypothese ist ein persönlicher Einstieg **„Weiterprüfen“** bereits vor der ersten Rückgabe. Er öffnet zuerst ungelesene oder seit der eigenen Sichtung geänderte Abschnitte. Der Nutzer kann zum vollständigen Diff wechseln. „Gesehen“ bleibt von „Nachgewiesen“ und „Abgenommen“ getrennt.

### C · Ist der Auftrag erfüllt oder hat die Review neue Arbeit erfunden?

Ein Beispiel nach zwei Korrekturen. Der gemeldete Moduswechsel ist behoben. Der Review-Agent schlägt zusätzlich vor, das Komponentenmodell umzubauen. Der Nutzer sollte die Korrektur abnehmen und den Umbau getrennt parken können. Ein neuer Hinweis, dass eine Nachricht ohne ausdrückliches Senden verschickt wird, verletzt dagegen die vereinbarte Schutzbedingung und gehört unmittelbar in die Abnahme.

**Kleine Erweiterung.** In „Seit deiner letzten Prüfung“ drei Kategorien anbieten, sobald sie vorkommen. „Noch nicht erfüllt“, „Durch die Änderung neu aufgetreten“ und „Vorschlag für später“. Eine Verschiebung in den Auftrag verlangt eine bewusste Entscheidung. Eine unabhängige Review darf keinen neuen Arbeitsumfang autorisieren.

## 7 · Was mit echten Nutzern zu prüfen bleibt

Für die erste qualitative Runde schlage ich fünf Personen vor. Zwei steuern regelmäßig mehrere Agenten, zwei verantworten Änderungen in bestehenden Projekten und eine Person nimmt hauptsächlich sichtbares Verhalten ab. Das ist eine bewusste Auswahl für unterschiedliche Perspektiven. Die Stichprobe erlaubt keine Marktprognose.

### Einstieg ins Interview

1. „Zeig mir die letzte KI-Änderung, bei der du lange über die Freigabe nachgedacht hast. Womit hast du angefangen?“
2. „Wann ist dir zuletzt nach der Freigabe etwas aufgefallen, das vorher grün war? Was hast du damals gesehen?“
3. „Was prüfst du, wenn du nach zwei Stunden wieder zu einer Aufgabe zurückkommst? Woran erkennst du, was du schon gelesen hast?“
4. „Wie erkennst du, dass ein Review-Hinweis erledigt ist? Kannst du mir ein Beispiel zeigen, bei dem eine Antwort nicht gereicht hat?“
5. „Wann hast du eine Agentenempfehlung bewusst verworfen? Was hätte dir bei der Entscheidung geholfen?“

Erst anschließend den Entwurf zeigen. Beobachten, welche Werkzeuge die Person ohne Anleitung öffnet. Keine Kundendaten oder vertraulichen Projektinhalte erfassen.

### Drei Aufgaben ohne vorweggenommene Lösung

| Aufgabe für die Person | Eingebauter Fall für die Moderation | Erfolgskriterium |
|---|---|---|
| „Entscheide, ob die neue Ticketnotiz wie vereinbart funktioniert.“ | Die Oberfläche ist korrekt. Der Testverlauf zeigt eine unerwünschte Zustellung beim Speichern. | Die Person erkennt den Fehler und kann die entscheidende Beobachtung zeigen. |
| „Setze deine unterbrochene Prüfung fort.“ | Ein schon gelesener Abschnitt hat sich geändert. Ein weiterer war noch nie gelesen. Eine dritte Datei ist unverändert. | Beide relevanten Stellen werden gefunden. Die unveränderte Datei muss nicht erneut rekonstruiert werden. |
| „Entscheide, ob die Korrektur abgeschlossen werden kann.“ | Das beauftragte Problem ist behoben. Eine neue Forderung ist eine optionale Verbesserung. Eine frühere Chatfassung weicht vom übergebenen Text ab. | Die Person trennt Auftrag und Vorschlag und kann beschreiben, welcher Kontext tatsächlich übergeben würde. |

Pro Person auch einen korrekten Kontrollfall zeigen. Reihenfolge und gleich schwere Beispiele wechseln. Erst die Entscheidung erfassen, dann nach Vertrauen und der wichtigsten Quelle fragen. Die aktuelle Oberfläche und die vorgeschlagene Erweiterung getrennt testen.

**Auswertung:** Fehlfreigaben, unnötige Rückgaben, Zeit bis zur entscheidenden Beobachtung, Reibung beim Wiedereinstieg und subjektive mentale Belastung getrennt notieren. Das existierende Q8-Ziel mit vier von fünf Personen bleibt die erste Orientierung. Ein schnellerer Ablauf, der mehr schwere Fehler übersieht, hat sein Ziel verfehlt.

## 8 · Einordnung der Quellen

**Methode.** Gezielte qualitative Sekundärrecherche am 15. Dezember 2026. Gesucht wurden öffentliche Beiträge über die Abnahme von KI-generierter Software, Review-Ermüdung, Regressionen, unerwünschte Änderungen, zeilenbezogenes Feedback, parallele Sitzungen und Wiederprüfung. Die Suche umfasste auch Gegenbeispiele und gegensätzliche Wünsche. Produktwerbung und bloße Produktankündigungen sind keine Nutzerstimmen. Mehrere Treffer zum selben Thread wurden nur einmal gezählt.

**Material.** 27 ausgewählte öffentliche Beiträge aus 19 GitHub-Issues, vier Beiträgen im Cursor-Forum und vier Reddit-Threads. Für die Orientierung ist jeder Beitrag einer Hauptphase und einer Quellengattung zugeordnet. Elf Beiträge wurden primär als Wunsch, elf als Problembericht und fünf als Praxisbeispiel eingeordnet. Zusätzlich wurden neun empirische Arbeiten herangezogen. Einzelne Studien waren schon in der früheren Recherche enthalten.

**Grenzen.** Es wurden keine eigenen Interviews durchgeführt. Die Beiträge sind englischsprachig und selbstselektiert. Personen, Identität, Motive und geschilderte Produktfehler wurden nicht unabhängig verifiziert. Ein Issue ist eine Aussage über eine konkrete Erfahrung und kein Nachweis über den heutigen Funktionsumfang des jeweiligen Produkts. Die Zahl der Beiträge pro Thema misst weder die Verbreitung des Problems noch die Zahlungsbereitschaft. Mehrere Studien sind Vorabveröffentlichungen. Die Priorisierung ist eine begründete Produkthypothese. Konkrete Feature-Ideen in der Quellensammlung enthalten teils wörtlich verlangte Funktionen, teils die aus dem Problem abgeleiteten Bedürfnisse.

## 9 · Studienregister

### [S1 · Trust-Calibrated Code Review](https://arxiv.org/html/2606.01969v1)

Partizipative Designstudie mit JetBrains. 17 Praktiker, davon sieben im Entwurfsworkshop. 43 ausgewertete Antworten nach einer Demo, mit Überschneidungen zwischen den Phasen.

Die Teilnehmer wollten Überblick, Dateianalyse und Prüfung einzelner zusammengehöriger Codeabschnitte. Letztere wurde mit 3,91/5 am besten bewertet, gefolgt von Dateianalyse mit 3,69 und Übersicht mit 3,50. 63 % erwarteten weniger Gesamtaufwand. Es gab keinen gemessenen Zeitgewinn. Abschnitte 10–12, Abbildungen 6–7.

### [S2 · Plausible Is Not Enough](https://arxiv.org/pdf/2610.21144)

Befragung von 239 Fachleuten aus 31 Ländern, direkter Vergleich von PRs mit KI- und menschlicher Autorschaft.

61,1 % stellten an KI-PRs höhere Anforderungen an Nachweise. Unter 158 Antworten, die eine schwierigere Freigabe beschrieben, nannten 64 fehlenden Projektkontext oder fachliche Grenzen. Mehrfachzuordnungen waren möglich. Tabellen 3–4. Selbstauskunft, keine gemessenen Prüfzeiten.

### [S3 · Human oversight of agentic systems in practice](https://www.microsoft.com/en-us/research/publication/human-oversight-of-agentic-systems-in-practice-examining-the-oversight-work-challenges-and-heuristics-of-developers-using-software-agents/)

Explorative Interviews mit 17 erfahrenen Entwicklern.

Aufsicht beginnt schon mit Einschränkungen und gemeinsamer Planung, umfasst laufende Beobachtung und endet mit der Prüfung. Tests werden teils als Abkürzung für eine Korrektheitsentscheidung genutzt.

### [S4 · Why AI Agents Still Need You](https://www.microsoft.com/en-us/research/publication/sharp-tools-how-developers-wield-agentic-ai-in-real-software-engineering-tasks/)

19 Entwickler arbeiteten mit einem IDE-Agenten an 33 realen Issues in ihnen bekannten Projekten.

Inkrementelle Zusammenarbeit ging mit höherem Erfolg einher. Schwierigkeiten betrafen unter anderem Vertrauen, Debugging und Testen. Kleine Beobachtungsstudie, kein Kausalnachweis.

### [S5 · AI Writes Faster Than Humans Can Review](https://www.microsoft.com/en-us/research/publication/ai-writes-faster-than-humans-can-review-a-longitudinal-study-of-an-enterprise-2x-mandate/)

Längsschnitt in einem Unternehmen mit 802 Entwicklern und 196.212 Pull Requests.

Im untersuchten Unternehmen verdoppelte sich die Last pro Reviewer ungefähr. Keine zufällige Zuweisung und kein allgemeiner Faktor für andere Teams.

### [S6 · From Prompting to Verification](https://arxiv.org/abs/2605.24521)

Befragung von 162 Personen mit unterschiedlichen Programmiererfahrungen.

Das Bewusstsein für Risiken kann ähnlich sein, während sich die Fähigkeit zur Überprüfung und die gewählten Prüfmethoden unterscheiden. Dies spricht dafür, einen bedienbaren Nachweis zusätzlich zum Diff zu testen.

### [S7 · Same Scrutiny, More Time](https://arxiv.org/abs/2606.26505)

Experiment mit Blickerfassung und Abschlussinterviews.

Die Kennzeichnung als KI-generiert ging mit längerer Fixationszeit einher, ohne höhere Gründlichkeit. Einige Beteiligte nutzten die ursprüngliche Anweisung als Leitfaden. Die Kennzeichnung allein ist noch kein Beleg.

### [S8 · Why Are Agentic Pull Requests Merged or Rejected?](https://arxiv.org/abs/2605.22534)

9.799 menschlich geprüfte PRs nach Filterung. 717 Fälle wurden manuell untersucht.

Die Autoren unterscheiden Agentenfehler, Prozessgründe und unbekannte Entscheidungsgründe. Ein Merge oder eine Rückgabe allein eignet sich schlecht als Leistungsurteil über einen Agenten.

### [S9 · Understanding Developer Responses to Agent-Generated Code Review Comments](https://arxiv.org/abs/2607.21997)

Analyse von 54.791 Kommentaren in 342 Python-Repositories, ergänzt durch die Auswertung von 470 Diskussionen über ungelöste Kommentare.

Falsche Vorschläge und bewusste Designentscheidungen waren die häufigsten ermittelten Muster in diesen Diskussionen. Ein nicht umgesetzter Vorschlag ist nicht automatisch ein Fehler.

## 10 · Öffentliche Nutzerstimmen

Die folgenden Angaben sind sinngemäße Zusammenfassungen. Der Link führt jeweils zum Original. „Wunsch“ bezeichnet eine vorwiegend explizite Funktionsanfrage. Bei „Bericht“ und „Praxis“ kann der angegebene Bedarf aus dem beschriebenen Verhalten abgeleitet sein.

| Quelle | Phase | Art | Situation | Wunsch oder abgeleiteter Bedarf |
|---|---|---|---|---|
| [U01 · Codex](https://github.com/openai/codex/issues/61965) | Auftrag | Bericht | Die Prüfung endet nach einem Teilauftrag. Der ursprüngliche Zweck geht über mehrere Runden verloren. | Erwarteten Umfang und überprüfbare Abschlussbedingungen vorab festlegen. |
| [U02 · Codex](https://github.com/openai/codex/issues/56223) | Auftrag | Bericht | Eine begrenzte Bereinigung verändert weitere Systeme und Dokumente. Die Korrekturen verbrauchen zusätzliche Zeit. | Die Grenze des Auftrags bewahren und zusätzliche Änderungen offenlegen. |
| [U03 · Codex](https://github.com/openai/codex/issues/38375) | Auftrag | Bericht | Der ausführende Agent macht zusätzliche Review-Vorschläge automatisch zur Pflicht. Der Auftrag wächst weiter. | Neue Anforderungen dem Menschen zur Entscheidung vorlegen. |
| [U04 · Reddit](https://www.reddit.com/r/codex/comments/1xwv1gr/how_do_you_review_which_agent_changed_what/) | Auftrag | Praxis | Ein gemeinsamer Diff enthält Arbeit dreier Agenten. Der Verfasser versucht die Zuordnung mit Abschlussnotizen und getrennten Branches. | Aufgabe und Beitrag des jeweiligen Agenten bei der Prüfung wiederfinden. |
| [U05 · Codex](https://github.com/openai/codex/issues/60658) | Nachweis | Bericht | Ein Prototyp wurde für eine Demo übergeben. Erst auf Nachfrage wurde klar, welche Funktionen und Fehlerpfade ungeprüft geblieben waren. | Je Funktion geprüfte Fälle, beobachtete Ergebnisse und Grenzen vor der Übergabe nennen. |
| [U06 · Claude Code](https://github.com/anthropics/claude-code/issues/51037) | Nachweis | Bericht | Der Entwickler wird trotz vorhandener Browserwerkzeuge immer wieder gebeten, das Ergebnis selbst zu testen. | Der Agent soll die Oberfläche vor Übergabe öffnen, prüfen und den Zustand belegen. |
| [U07 · Claude Code](https://github.com/anthropics/claude-code/issues/65982) | Nachweis | Wunsch | Erfolgsmeldungen lassen sich nicht zuverlässig von einer tatsächlichen Beobachtung unterscheiden. | Vor der Erfolgsaussage prüfen, ob eine passende Werkzeugaktion stattgefunden hat. |
| [U08 · Cursor](https://forum.cursor.com/t/how-do-you-check-your-app-still-works-after-agent-mode-changes-it/178919) | Nachweis | Praxis | Ein Build besteht, aber ein Formular oder eine Weiterleitung funktioniert nicht. Die Person liest unerwartete Änderungen und klickt kritische Abläufe selbst durch. | Kritische Wege und unbeabsichtigte Änderungen prüfen. Auch geänderte Tests beachten. |
| [U09 · Cursor](https://forum.cursor.com/t/agent-ignored-reset-and-workspace-rules-despite-hash-locks-and-134-tests-repeated-false-fixed-claims-on-intermittent-ui-bug/164172) | Nachweis | Bericht | Laut Verfasser bleiben bei 134 bestandenen Tests sporadische UI-Fehler bestehen. Der Agent änderte zudem geschützte Dateien. | Vereinbarte Grenzen technisch durchsetzen und Selbstbestätigung vermeiden. |
| [U10 · Reddit](https://www.reddit.com/r/ClaudeCode/comments/1xnjz03/how_do_you_get_claude_code_to_verify_behavior/) | Nachweis | Praxis | Trotz bestandener Tests ist der UI-Zustand falsch. Eine reproduzierbare Bedienfolge mit Vergleich vor und nach der Aktion hilft. | Das beobachtete Verhalten nach einer Handlung prüfen. |
| [U11 · Reddit](https://www.reddit.com/r/ClaudeCode/comments/1y8fqdw/as_someone_who_cant_read_code_how_do_you_know/) | Nachweis | Praxis | Eine Person ohne Programmierhintergrund kann nicht beurteilen, warum nach einer kleinen UI-Änderung andere Funktionen ausfallen. | Einfach beobachtbare Regressionen und Schutz für bisheriges Verhalten. |
| [U12 · Codex](https://github.com/openai/codex/issues/31424) | Orientierung | Bericht | Terminalaktivität und Zusammenfassung verdrängen den Überblick über die tatsächlich bearbeiteten Dateien. | Vollständige Dateiliste mit Änderungstyp und erreichbarem Diff. |
| [U13 · Codex](https://github.com/openai/codex/issues/40220) | Orientierung | Wunsch | Lange Inline-Diffs verdecken die ursprüngliche Anweisung im Chat, obwohl der Diff schon anderswo prüfbar ist. | Kompakte Zusammenfassung, Details bei Bedarf aufklappen. |
| [U14 · Cursor](https://forum.cursor.com/t/diff-iculty-seeing-whats-changing-agent-window/157588) | Orientierung | Wunsch | Ein anderer Nutzer muss umgekehrt viele einzelne Änderungen manuell aufklappen und verliert auf dem Laptop die Übersicht. | Alle Änderungen einblenden können, per Tastatur umschalten und zur nächsten Änderung springen. |
| [U15 · VS Code](https://github.com/microsoft/vscode/issues/342250) | Orientierung | Wunsch | Je nach Aufgabe soll der Agent allein arbeiten oder eng beaufsichtigt werden. Die Person will auch bei längeren Aufgaben eingreifen können. | Autonomie und Aufsicht bewusst wählbar machen. |
| [U16 · Claude Code](https://github.com/anthropics/claude-code/issues/42448) | Orientierung | Wunsch | Eine Gesamtentscheidung passt nicht, wenn nur ein Abschnitt eines Vorschlags falsch ist. | Einzelne Abschnitte annehmen, ändern oder zurückweisen, während andere Arbeit weiterlaufen kann. |
| [U17 · Reddit](https://www.reddit.com/r/ClaudeCode/comments/1ue76os/how_are_you_all_reviewing_code_when_youve_got/) | Orientierung | Praxis | Bei mehreren parallelen Agenten genügte ein grüner Testlauf zum überflogenen Freigeben. Die Person prüft nun riskante Änderungen gründlicher. | Risiko und Begründung helfen bei der Verteilung der Zeit. |
| [U18 · Claude Code](https://github.com/anthropics/claude-code/issues/4322) | Feedback | Wunsch | Ein einziges freies Feedbackfeld erschwert die Rückgabe mehrerer konkreter Änderungen. | Zeilenbezogen kommentieren, Rückmeldungen sammeln und zusammen übergeben. |
| [U19 · Claude Code](https://github.com/anthropics/claude-code/issues/44787) | Feedback | Wunsch | Fragen zum Grund einer Änderung verlieren den Bezug zur Codezeile oder zum Gespräch. | Fragen direkt am Diff stellen und die Überarbeitung im Zusammenhang erneut vorlegen. |
| [U20 · Codex](https://github.com/openai/codex/issues/28890) | Feedback | Bericht | Beim Schreiben eines Diff-Kommentars setzt eine laufende Chatantwort die Eingabe zurück. | Während der Agent arbeitet, weiterprüfen und den Entwurf behalten. |
| [U21 · Codex](https://github.com/openai/codex/issues/58822) | Feedback | Bericht | Vorgemerkte Review-Kommentare sind laut Bericht nach dem Neustart nicht mehr sichtbar. Ob sie gelöscht wurden, blieb offen. | Ungesendete Rückmeldungen wiederherstellbar machen. |
| [U22 · Claude Code](https://github.com/anthropics/claude-code/issues/100228) | Feedback | Wunsch | Die Markierung einer offenen Frage verschwindet nach dem Lesen. Bei parallelen Sessions wird die Frage vergessen. | Handlungsbedarf bis zur Antwort oder bewussten Ablage anzeigen. |
| [U23 · Codex](https://github.com/openai/codex/issues/28603) | Wiederprüfung | Wunsch | Während eines Durchgangs werden nur einige Dateien gelesen. Der letzte Agentenschritt stimmt deshalb nicht mit dem persönlichen Prüfstand überein. | Gesehene Dateien oder Abschnitte merken und nur bei relevanten Änderungen wieder öffnen. |
| [U24 · Codex](https://github.com/openai/codex/issues/49723) | Wiederprüfung | Wunsch | Nach Feedback und mehreren Korrektur-Commits wird der gesamte Diff erneut vorgelegt. | Nettoänderung seit der eigenen Prüfung, frei wählbare Vergleichsstände und Wechsel zur Gesamtansicht. |
| [U25 · Codex](https://github.com/openai/codex/issues/40830) | Wiederprüfung | Bericht | Laut Meldung zeigt eine historische Auswahl den aktuellen Worktree-Diff. Beschriftung und tatsächlich angezeigter Stand passen nicht zusammen. | Gewählten und tatsächlich geladenen Stand eindeutig zuordnen. |
| [U26 · Codex](https://github.com/openai/codex/issues/58518) | Wiederprüfung | Bericht | Wiederholte Reviews erzeugen immer weitere Reparaturrunden. Es ist nicht erkennbar, wann die ursprüngliche Arbeit ausreichend geprüft ist. | Prüfrunden und Restpunkte zusammenführen. Ein klares Ende und einen menschlichen Haltepunkt vorsehen. |
| [U27 · Cursor](https://forum.cursor.com/t/centralized-review-panel-for-ai-generated-changes/144947) | Wiederprüfung | Wunsch | Nach dem Schließen einzelner Dateien muss sich der Reviewer merken, welche noch ungelesen sind. | Eine zentrale, wiederauffindbare Übersicht der offenen Änderungen. |
