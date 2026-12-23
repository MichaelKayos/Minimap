# Wenn der Agent zu viel schreibt

Webrecherche vom 16. Dezember 2026 · [Interaktiver Bericht mit drei Beispielen](leselast.html) · [Bisheriger MCP-Vergleich](vergleich.md)

**Produktziel** ist die Zeit bis zu einer fundierten Entscheidung. Ein Nutzer soll nach einer Pause erkennen, was von ihm gebraucht wird, welche Folgen die Wahl hat und worauf die Empfehlung beruht. Der vollständige Verlauf bleibt prüfbar.

## 1. Was die Quellen stützen

| Beobachtung | Reichweite | Konsequenz für Minimap |
| --- | --- | --- |
| [Markdown fatigue](https://www.reddit.com/r/aipromptprogramming/comments/1vo26jq/markdown_fatigue/) beschreibt wiederholtes Lesen langer Agentenausgaben aus Nutzersicht. | Erfahrungsbericht. Keine Prävalenzschätzung und kein Beleg, dass Markdown als Format die Ursache ist. | Wiederholung, fehlende Priorisierung, Suchaufwand und Kontextwechsel getrennt testen. HTML kann dieselbe Textwand erzeugen. |
| [Microsoft Research](https://www.microsoft.com/en-us/research/publication/human-oversight-of-agentic-systems-in-practice-examining-the-oversight-work-challenges-and-heuristics-of-developers-using-software-agents/) untersuchte in Interviews mit 17 erfahrenen Entwicklern Planung, laufende Beobachtung und nachträgliche Prüfung. | Explorative Interviews zu Softwareagenten. | Die Oberfläche muss unterschiedliche Aufgaben unterstützen. Vorher entscheiden, währenddessen Änderungen verfolgen, hinterher Ergebnisse prüfen. |
| [Chen et al., ACL Findings 2026](https://aclanthology.org/2026.findings-acl.74/) fanden deutliche Präferenzen für generierte Oberflächen gegenüber rein dialogischen Antworten. | Präferenz misst weder Fehlererkennung noch Lernerfolg. | Interaktion anbieten, wenn Nutzer vergleichen, ausprobieren oder auswählen wollen. Kurze Fakten direkt im Gespräch beantworten. |
| [Grunde-McLaughlin et al., 2026](https://arxiv.org/abs/2602.16844) untersuchten Agentenprotokolle in drei Studien. Fehler wurden schneller gefunden. Vertrauen stieg, die Genauigkeit verbesserte sich kaum. | Preprint über Computerbedienung und Fragebeantwortung. Keine direkte Studie zu Code-Reviews. | Unsicherheit, nicht ausgeführte Prüfungen und Widersprüche neben dem Fazit sichtbar lassen. Aussagen mit Belegen verbinden. |
| [Buçinca et al., 2021](https://arxiv.org/abs/2102.09692) fanden bei absichtlich verlangsamter Übernahme von KI-Vorschlägen weniger blindes Vertrauen und Akzeptanzkosten. | Experiment mit anderem Entscheidungskontext. | Bei folgenreichen Entscheidungen erst eigene Präferenz erfassen oder Gegenargument zeigen. Keine zusätzliche Hürde bei jeder Kleinigkeit. |
| [Yang et al., 2021](https://pubmed.ncbi.nlm.nih.gov/33683913/) bündelten 222 Studien mit 48.478 Lernenden. Quizze förderten das Lernen im Mittel. Feedback und Wiederholung spielten eine Rolle. | Unterrichtsforschung. Keine Aussage über die beste Gestaltung eines Entwicklerinterviews. | Lernquiz mit erklärendem Feedback und Wiederholung anbieten. Produktpräferenzen haben keine Musterlösung. |

**Grenzen.** Drei unabhängige Rechercheaufträge zu Leselast, Quiz und Reports wurden mit Primärquellen und dem lokalen Entwurf abgeglichen. Die Produkthinweise sind überprüfbare Designvorschläge. Es gab keine Nutzerstudie mit Minimap und keinen lokalen Vergleichslauf der Fremdprodukte.

## 2. Der konkrete Fehler im Grilling

Im vorliegenden Gespräch wurden 80 Empfehlungen über neun Runden bestätigt. Die letzten sechs Runden enthielten jeweils zehn Fragen. In jeder Runde genügte eine Sammelantwort. Das ist eine Beobachtung des Gesprächs. Daraus lässt sich weder Überforderung noch fehlende Zustimmung ableiten.

Der [Grilling-Skill](https://github.com/mattpocock/skills/blob/main/skills/productivity/grilling/SKILL.md) organisiert Fragen nach bereits geklärten Voraussetzungen. Die Menge aller aktuell entscheidbaren Fragen darf intern groß sein. Wie viele davon gleichzeitig auf dem Bildschirm stehen, ist eine eigene Entscheidung.

**Beispiel aus Q37.** Eine lange Frage zu Lebensdauer, Wochenendpause, Verbindungsabbruch und Fristen wird zu „Wann soll diese Frage verfallen?“. Direkt sichtbar sind „Offen lassen“ und „Frist setzen“ mit je einer Folge. Nur bei Fristsetzung folgt ein Datum. Eine technische Wartefrist gehört in die Erläuterung. „Später“ darf keine Wahl implizieren.

1. Vor dem Fragen prüft der Agent, was aus Code, Dokumenten und bereits bestätigten Antworten hervorgeht. Bekannte Fakten werden mit Quelle gezeigt.
2. Er wählt die offene Entscheidung, die wichtige Folgefragen klärt. Eine kompakte Übersicht bleibt direkt erreichbar. Er zeigt standardmäßig eine Frage oder eng zusammengehörige Gruppe.
3. Je Option sind die wichtigste Folge, ein echter Nachteil und bei Bedarf ein Beispiel sichtbar. Begründungen, Varianten, Quellen und Details sind vom jeweiligen Punkt aus erreichbar.
4. Eine Auswahl navigiert nicht automatisch weiter. Zurück, Ändern, Kommentar, eigene Antwort, „Weiß ich noch nicht“ und „Fehlende Information recherchieren“ bleiben unterscheidbar. Bei offenen Abhängigkeiten kann der Nutzer an anderer Stelle weiterarbeiten.
5. Sind alle Bedingungen lokal bekannt, funktioniert die Runde ohne weitere Modellaufrufe. Braucht der Agent eine Zwischenantwort, zeigt die Aktion Empfänger und Versand ausdrücklich. Eine Folgefrage wird erst nach Rückkehr der neuen Fassung verfügbar.
6. Sammlung und Prüfung zeigen Abweichungen, offene Punkte, Annahmen und Folgen. Sammelübernahme setzt nur sichtbare Empfehlungen als Entwurf. Keine Freigabe über unbekannte Zweige, keine automatische Übernahme einer geänderten Empfehlung.
7. Bei Wiederaufnahme stehen die letzte bestätigte Entscheidung, geänderte Voraussetzungen und genau die nächste offene Frage oben. Wer Details braucht, kann den vollständigen Verlauf öffnen.

Die Gestaltungsgrundlage bilden [GOV.UK Question pages](https://design-system.service.gov.uk/patterns/question-pages/), [Check answers](https://design-system.service.gov.uk/patterns/check-answers/), [Hinweise zu Akkordeons](https://design-system.service.gov.uk/components/accordion/), [W3C Mehrseitige Formulare](https://www.w3.org/WAI/tutorials/forms/multi-page/) und [WCAG 3.2.2](https://www.w3.org/WAI/WCAG22/Understanding/on-input.html). Das sind Entwurfsregeln. Wie groß eine Gruppe sein sollte, muss der Vergleich mit der kompakten Liste zeigen.

## 3. Was sich von Archify übernehmen lässt

Die am besten passende Referenz ist [tt-a1i/Archify](https://github.com/tt-a1i/archify), ein Agent Skill unter anderem für Claude Code. Die genaue Installation des Nutzers ist unbekannt. [Arch Lens](https://github.com/cognitive-fab/arch-lens) ist ein separates Claude-Code-Plugin, das Archify zum Rendern verwendet.

| Vorbild | Beobachtbares Muster | Übertragung |
| --- | --- | --- |
| [Archify Explainer](https://github.com/tt-a1i/archify#ask-a-question-get-a-one-page-answer) | Fazit zuerst, anschließend eine Ansicht je Teilfrage, mit Diagrammen, Tabellen, Code und Schritten. | Die erste Ansicht beantwortet „Was ist das Ergebnis, was ist unsicher und muss ich handeln?“. |
| [Architecture Diagnosis](https://github.com/tt-a1i/archify/blob/main/archify/modules/code-analysis/docs/USAGE.md) | Offline-Berichte, Quellen, Vergleich von Ständen und Übergabe eines Befunds. | Befund → genaue Quellstelle → eigener Kommentar → geprüfter Ticketentwurf → erneute Prüfung mit Versionsvergleich. |
| [Arch Lens Beispieldaten](https://github.com/cognitive-fab/arch-lens/blob/main/skills/archlens/examples/litestream.analysis.json) | Mehrere Sichten auf strukturierte Analysedaten. | Zusammenfassung, Diagramm und Export referenzieren dieselben Befund-IDs und dieselbe Revision. |
| [Visual Explainer](https://github.com/nicobailon/visual-explainer) | Interaktive Plan- und Änderungsprüfungen. | Einzelne Empfehlungen mit Begründung annehmen, verwerfen oder zurückstellen. |

**Erster Report für Minimap.** Ein Ticketbericht zeigt Ziel, Stand, offene Risiken und ausgeführte Prüfungen. Ein Klick zeigt einen Beleg an der passenden Stelle. Im Reiter „Änderungen“ bleiben neu, unverändert, behoben, nicht erneut geprüft und nicht mehr nachweisbar getrennt. Ein Bericht ohne Handlungsbedarf bleibt informativ. Erst ein expliziter Entscheidungsbedarf erzeugt einen Eintrag im Zähler. Mehrere Ansichten desselben Auftrags zählen einmal. Die Demo verwendet dafür echte Quellstellen aus dem Projekt.

## 4. Werkzeugkatalog

| Aufgabe | Benötigte Bausteine und Regeln |
| --- | --- |
| Orientieren | Ergebnis in einem Satz, Statuswort, offene Frage, erforderliche Aktion, letzte Änderung, Quellenstand, unerledigte Prüfungen, Wiederaufnahme und Sprung zur Quelle |
| Entscheiden | Einzel- und Mehrfachwahl, eigene Antwort, Ja/Nein/Unklar, abweichende Begründung, Empfehlung mit Gegenargument, Annahme bestätigen oder korrigieren, Vertagung, Rechercheauftrag |
| Vergleichen | Varianten nebeneinander oder gestapelt, nur Unterschiede, Vorher/Nachher, Entscheidungsmatrix mit Gewichtung und Sensitivität, Prioritäten und begrenztes Budget, sichtbare Zielkonflikte |
| Konfigurieren | Zahlen mit Einheit und Grenzen, Datum und Zeitzone, Slider mit direkter Zahleneingabe, Live-Vorschau, Rücksetzen, Konflikterklärung, lokale Validierung |
| Abläufe steuern | Stabile IDs, Voraussetzungen, Verzweigungen, Zwischenspeicherung, Zurück, Ansichtswechsel, Entwurf je Zweig, Wiedervorlage, Änderungsprüfung, Zusammenfassung und Abschluss |
| Lernen und prüfen | Fragenpool, Lernziele, Lösungsschlüssel, Auswertung und Versuche gemäß Abschnitt 5 |
| Berichten | Ergebnis, Befund, Quelle, markierter Codebereich, Tabelle mit Filter und Sortierung, Diagramm mit Textalternative, Zeitachse, Prüfmatrix, Versionsvergleich, Export |
| Handeln | Beleg annotieren, Frage zu einem Befund stellen, Auswahl als Ticketentwurf oder Folgefrage übernehmen, Empfänger und Diff prüfen, bestätigt senden, Korrektur nachvollziehen |

**Schutz vor neuer Textlast.** Der Agent benennt zuerst die Nutzeraufgabe. Ohne ausstehende Wahl entfällt der Senden-Knopf. Die erste Ansicht zeigt nur die für diese Aufgabe notwendigen Angaben. Kritische Nachteile und fehlende Prüfungen gehören immer dazu. Zusätzliche Erklärungen sind gezielt abrufbar. Ein langer Bericht ist als zweite Ebene sinnvoll. Die Chatnachricht wiederholt ihn nicht. Eine kompakte Textfassung bleibt für Suche, Export und Nutzerpräferenz erreichbar.

## 5. Quiz als eigener Ablauf

Orientierung an [Google Forms Quiz](https://support.google.com/docs/answer/7032287?hl=en), [Moodle Frageverhalten](https://docs.moodle.org/en/Question_behaviours), [SurveyJS Bedingungen](https://surveyjs.io/form-library/documentation/design-survey/conditional-logic), [H5P Branching Scenario](https://h5p.org/branching-scenario) und [1EdTech QTI](https://www.1edtech.org/standards/qti). QTI dient hier als Prüfliste. Ein Import oder Export wäre eine eigene Produktentscheidung.

| Bereich | Vorschlag |
| --- | --- |
| Autor | Lernziel, Sprache, Quellen, Schwierigkeitsgrad, Version, Aufgabenpool, Abschnitte, Fragenreihenfolge und optionale reproduzierbare Zufallsauswahl. Autorenvorschau mit Testantworten. |
| Typen | Zuerst Einzelwahl, Mehrfachwahl, Wahr/Falsch, Kurztext, Zahl mit Einheit und Toleranz, manuell zu prüfender Freitext. Dann Lückentext, Zuordnung, Reihenfolge, Bildmarkierung und verzweigte Szenarien mit Tastaturalternative. |
| Bewertung | Punkte je Aufgabe, exakte Menge als Standard bei Mehrfachwahl, optionale transparente Teilpunkte mit Unter- und Obergrenze. Regeln für Leerantworten, Hinweise, Großschreibung, Dezimaltrennzeichen, Wiederholungen und Bestehensgrenze vor Beginn anzeigen. |
| Lernmodus | Erst eigener Versuch, dann „Prüfen“, Erklärung je Distraktor, Hinweis und Quelle. Falsche Aufgaben gezielt wiederholen. Ersten und letzten Versuch getrennt darstellen. |
| Prüfmodus | Antworten markieren und prüfen, erst nach bestätigter Abgabe auflösen. Zeitlimit nur bei Bedarf mit zugänglicher Verlängerung. Bei manueller Bewertung Status „Bewertung ausstehend“. |
| Abschluss | Eigene Wahl, Lösung, Begründung, erreichbare und erreichte Punkte, offene Bewertung, Themen mit Lücken. Nur tatsächlich bewertbare Aufgaben im Zwischenergebnis. Keine abschließende Bestehensaussage bei ungeklärter Bewertung. |
| Datenschutz | Versuche standardmäßig lokal. Nutzer bestimmt, ob nur der Stand, eine aggregierte Auswertung oder einzelne Antworten an den Agenten gehen. Vor Versand klare Vorschau. |
| Qualität | Ohne eindeutige Lösung als offene Reflexionsfrage kennzeichnen. Widerspruch mit Quelle melden können. Bei Fehlern Fragenversion sperren und Neubewertung transparent machen. |

**Sonderfälle.** Inaktive Zweige werden aus Validierung, Zähler, Übergabe und erreichbarer Punktzahl entfernt. Beim Zurückwechseln wird der alte Entwurf zur Prüfung angeboten. Keine aktive Aufgabe ergibt „Keine bewertbaren Fragen“. Eine zeitliche Unterbrechung erzeugt keine falsche Lösung. Bei einem neuen Versuch bleibt der alte nachvollziehbar. Ein rein lokales HTML-Quiz mit mitgeliefertem Schlüssel eignet sich für Selbsttests. Eine manipulationssichere Prüfung wäre ein gesondertes Vorhaben.

## 6. Was im aktuellen Plan fehlt

Die folgenden Vorschläge ändern die Abnahme und den Status der Tickets nicht.

| Anschluss im Entwurf | Ergänzung vor Umsetzung |
| --- | --- |
| [01](../../issues/01-vertrag.md) und [Vertrag](../../specs/vertrag.md) | Zweck decision, quiz oder report getrennt vom Wartemodus. Stabile Schritt-, Options-, Befund-, Quellen- und Versuchsschlüssel. Eigene Endzustände pro Zweck. |
| [11](../../issues/11-bausteine.md) und [12](../../issues/12-pakete.md) | Gemeinsame, zugängliche Eingaben. Prüfung auf tote Verzweigungen, Kreise, verschwundene Pflichtfelder, ungültige Bewertung, fehlende Belege und nicht erreichbare Bedienung. |
| [13](../../issues/13-katalog.md) und [14](../../issues/14-skill.md) | Bericht ist bereits vorgesehen. Quiz fehlt unter den zehn Vorlagen. Den Skill zusätzlich nach Nutzerziel, Leseaufwand und benötigtem Ergebnis auswählen lassen. |
| [15](../../issues/15-grilling.md) und [16](../../issues/16-protokoll.md) | Dieselben Daten als geführter Ablauf und als kompakte Übersicht. Keine Wiederholung von Antworten im Chat. Änderungen markieren, abhängige Entscheidungen erneut prüfen. |
| [17](../../issues/17-versionen.md), [19](../../issues/19-projekt.md) und [24](../../issues/24-export.md) | Belege an die konkrete Revision binden. Bericht mit Deltas und Ticketentwurf aus ausgewählten Befunden. |

**Schnittstelle.** Bestehende Werkzeuge create_interaction, update_interaction, wait_for_response und get_response reichen als Transport für den ersten Test. Ergänzen würde ich typisierte Inhalte und Ergebnisse. Das Tool liefert dem Agenten die bestätigten Änderungen. Es muss nicht bei jedem Klick aufgerufen werden. Der Host validiert Antworten und kontrolliert Datei-, Ticket- und Freigabeaktionen. Weder eine Quizpunktzahl noch die Zustimmung zu einer Empfehlung erteilt Rechte.

| Zweck | Beispiel einer bestätigten Rückgabe |
| --- | --- |
| Entscheidung | questionId, optionId oder eigener Text, Kommentar, zurückgestellte Punkte, geänderte Voraussetzungen |
| Quiz | attemptId, Fragenversion, Punktestand, offene Bewertungen, nur nach gewählter Freigabe |
| Bericht | reportId, Revision, ausgewählte findingIds, gewünschte Folgeaktion. Reines Lesen braucht keine Rückgabe. |

## 7. Prüfen, ob die Leselast wirklich sinkt

Drei Varianten mit inhaltlich gleichen Aufgaben vergleichen. A ist die bisherige Chat-Runde mit zehn Fragen. B ist eine kompakte Übersicht. C führt einzeln durch die Fragen mit jederzeit erreichbarer Übersicht. Reihenfolge der Varianten wechseln. Je Aufgabe eine weniger passende Empfehlung, einen abhängigen Zweig und eine Unterbrechung einbauen.

- **Grilling** – Zeit bis zur ersten begründeten Wahl und bis zum Abschluss, übersehene Folgen, unkritisch übernommene falsche Empfehlung, notwendige Korrekturen und Wiederaufnahme nach Pause.
- **Quiz** – korrekte Antworten beim ersten Versuch und bei einem späteren Wiederholungstest, Anteil missverständlicher Fragen und Umgang mit „weiß ich nicht“. Ein sofortiger zweiter Versuch allein belegt keinen Lernerfolg.
- **Bericht** – Zeit bis zum korrekten Beleg, erkannte fehlende Prüfung und fälschlich als erledigt eingestufte Befunde. Ergebnisse zusätzlich mit realistischer Tastaturbedienung und schmaler Kachel testen.

**Entscheidungsregel für die Produktprobe.** Ein schnellerer Abschluss rechtfertigt keine Variante, wenn dabei mehr kritische Folgen übersehen werden. Bei gemischtem Ergebnis geführte Ansicht und Übersicht als gleichwertige Wege erhalten. Die erste Probe soll Probleme sichtbar machen. Sie ist kein statistischer Wirksamkeitsnachweis.
