# Entscheidungen aus dem Interview zu PR 112

Die zehn Runden beschreiben das Zielbild. Ein Beschluss ersetzt weder die Umsetzung noch den Nachweis. Die Nummern entsprechen den Fragen im Gespräch.


## Arbeitsplatz

- **Q1** Der Arbeitsstand bündelt die Arbeit am Vorhaben. Jeder PR steht für ein Inkrement.
- **Q2** Regulärer Einstieg ist der Arbeitsstand. Reviews und Koordination beginnen auch in der PR-Übersicht.
- **Q3** Menschen und Agenten können weitere Inkremente vorschlagen. Der Nutzer bestätigt die Anlage.
- **Q4** Der Nutzer beendet den Arbeitsstand selbst. Minimap kann den Abschluss anbieten.

## Neuanlage

- **Q5** Neuer Arbeitsstand ist in der Liste und über ein globales Kürzel erreichbar.
- **Q6** Ein leerer Composer genügt. Titel, Branchname und Beschreibung entstehen aus dem Prompt und bleiben editierbar.
- **Q7** Vorgabe ist die aktuelle Spitze des Default-Branches. Branch oder bestehender PR sind wählbar.
- **Q8** Erst Senden erzeugt Arbeitsstand, Haupt-Worktree, Branch, lokalen Draft und Session. Abbruch davor hinterlässt nichts.
- **Q9** Epic, Feature, Ticket und bestehende Session können den Startkontext liefern.

## Startseite

- **Q10** Senden auf der Startseite beginnt eine neue Session. Die Historie setzt bestehende Sessions fort.
- **Q11** Nach Senden öffnet sich die Session. Der Rückweg führt zur Startseite.
- **Q12** Ziel, Kurzfassung, Umfang, PRs und Entscheidungen bilden den Kontext. Ganze Verläufe nur bei Bedarf und mit Zugriff.
- **Q13** Der Composer zeigt den zuletzt verwendeten PR, die Neuanlage und die übergreifende Planung.
- **Q14** Der bestehende Composer behält Anbieter, Modell, Rechte, Persona, Skills, Dateien und Kontext und zeigt Ziel-PR und Worktree.
- **Q15** Die Historie zeigt Titel, Agent, Status, Zeitpunkt und PR. Laufende Sessions zuerst, danach neueste zuerst.
- **Q16** Parallele Sessions sind möglich. Minimap verhindert konkurrierende Schreibzugriffe.

## Kontext

- **Q17** Die Wahl gilt für Composer, aktive Arbeitskopie und Änderungen dieses Arbeitsstands. Die gesamte Historie ist nach PR filterbar.
- **Q18** Wechsel ändert weder Checkout noch laufende Sessions.
- **Q19** Ein anderes Ziel erfordert eine neue Session mit Zusammenfassung. Die ursprüngliche Bindung bleibt bestehen.
- **Q20** Übergreifende Planung darf analysieren, dokumentieren und Tickets koordinieren. Produktcode benötigt ein konkretes Ziel.
- **Q21** Neuer PR im Composer erzeugt beim Senden Branch, zusätzlichen Worktree, unveröffentlichten Draft und Session.
- **Q22** Default-Branch, aktiver PR oder andere Basis sind möglich. Der Agent kann eine Basis vorschlagen.
- **Q23** Pro PR bleibt ein eigener Eingabeentwurf erhalten.
- **Q24** Nach Merge bleibt das Detail lesbar. Wechsel, neues Inkrement oder Planung stehen zur Wahl.

## Navigation

- **Q25** Pull Requests ist ein eigener Eintrag im Ribbon neben Arbeitsständen, Explorer und Board.
- **Q26** Alle lokalen und sichtbaren GitHub-PRs einschließlich Drafts, fremden und abgeschlossenen PRs erscheinen jeweils einmal.
- **Q27** Sortierbare Tabelle mit Gruppierung nach Stand, Stufe oder Verantwortung und alternative Board-Ansicht mit fünf Stufen.
- **Q28** Alle, Meine, Beteiligt, Review, Favoriten, Blockiert und Lokal sind Schnellfilter. Abgeschlossenes ist zunächst eingeklappt.
- **Q29** Persönliche Favoriten sind links einklappbar und bereichsübergreifend erreichbar.
- **Q30** Reihenfolge per Drag-and-drop pro Projekt. Sterne überdauern Veröffentlichung und Merge. Abgeschlossene lassen sich ausblenden.
- **Q31** Klick öffnet das Detail. Weiterarbeiten öffnet den passenden Stand mit PR und fokussiertem Composer.
- **Q32** Fremde PRs sind direkt lesbar. Für lokale Arbeit neuen oder bestehenden Stand wählen oder temporären Review-Worktree öffnen.
- **Q33** Neuer PR in der Übersicht bietet neuen oder bestehenden Arbeitsstand und führt in den Composer.
- **Q34** Kommentare, Reviewanfragen, fehlerhafte Checks, gelöste Blocker, neue Commits und Merge erscheinen ohne Pop-up oder automatischen Wechsel.

## Detail

- **Q35** Der Detail-Composer startet eine Session im zugehörigen Stand mit festem PR.
- **Q36** Übersicht, Entwicklung, Änderungen, Diskussion, Review und Historie teilen Kopf und Composer.
- **Q37** Die Stufe bestimmt die hervorgehobene Aktion. Nach Done folgt Merge vorbereiten, nach Merge Ergebnis ansehen.
- **Q38** Der Agent entwirft die Beschreibung aus Prompt und Projektvorlage. Aktualisierungen schützen manuelle Beiträge.
- **Q39** Anforderungen, Architektur, Interview, Prototyp, Forschung, Tickets, Medien, Sessions und Nachweise sind verlinkt.
- **Q40** Produktreife, geprüfte Tickets und Blocker werden getrennt ausgewiesen. Stufen bleiben frei wechselbar.
- **Q41** Die Oberfläche bietet die fachlichen Aktionen der PR-Skills an.
- **Q42** Privater Agentenchat und gemeinsame Diskussion bleiben getrennt. Nur ausgewählte Beiträge gelangen in einen Auftrag.
- **Q43** Aktive Sessions zeigen Auftrag, Worktree und Status und lassen sich öffnen.
- **Q44** Geführter Produktreview und klassischer Codevergleich stehen nebeneinander zur Wahl.
- **Q45** Eine Checkliste zeigt fehlende Nachweise und Merge-Voraussetzungen.
- **Q46** Lokale und veröffentlichte PRs verwenden dasselbe Detail. Externe Aktionen setzen eine Verbindung voraus.

## Entwicklung

- **Q47** Alle fünf Stufen bleiben sichtbar. Jede zeigt Ergebnisse, Aktionen und Entscheidungen.
- **Q48** Die Empfehlung für den nächsten Schritt berücksichtigt Artefakte, Tickets, offene Entscheidungen und Nachweise.
- **Q49** Aktionen bereiten editierbare Aufträge im Composer vor. Ausführung erst nach Absenden.
- **Q50** Die optionale Ideenphase klärt Problem, Zielgruppe, Ergebnis, vorhandene Lösungen, Umfang und Risiken.
- **Q51** Research über feature-discovery-research oder verfügbare Alternativen wird als Artefakt abgelegt.
- **Q52** Neben dem Interview im Chat bleiben Fragen, Empfehlungen, Antworten und erneut zu öffnende Entscheidungen strukturiert zugänglich.
- **Q53** ui-clickdummy öffnet einen Prototyp neben dem Chat mit Feedback am Entwurf.
- **Q54** Nutzer bestätigen Konzept und gegebenenfalls Clickdummy. Danach Tickets vorbereiten, direkt umsetzen oder Feedback einholen.
- **Q55** Der Agent schlägt Tickets, Abhängigkeiten, Kriterien und Prüfungen vor. Vor Übernahme lassen sich Tickets ändern, teilen und vereinen.
- **Q56** Die Definition of Ready zeigt je Regel Befund und Aktion. Bewusste Ausnahmen werden dokumentiert.
- **Q57** Selbst arbeiten, Agent beauftragen, an Autopilot übergeben oder für andere freigeben. Maßgeblich ist die Auswahl dieses PRs.
- **Q58** Arbeitswellen zeigen Abhängigkeiten, Agenten, Worktrees und Ergebnisse.
- **Q59** Entscheidungsbedarf pausiert nur betroffene Aufgaben. Die PR-Seite bündelt Rückfragen.
- **Q60** Neue Aufgaben lassen sich dem PR, einem Folge-PR oder dem Backlog zuweisen. Umfangserweiterung erfordert Zustimmung.
- **Q61** Review vorbereiten zeigt Zuständigkeit, Basis, lokale Tests, CI, Ticketprüfung, Done-Regeln und Beschreibung. Fehlende externe Nachweise bleiben offen.
- **Q62** Befunde können als Arbeitsauftrag zurück in Entwicklung, Refinement oder Design führen.
- **Q63** Nachweise gelten für den geprüften Commit. Menschliche Freigabe und Merge bleiben getrennt.
- **Q64** Nach dem Merge bleibt die angebotene Retrospektive mit dem Stand verknüpft.

## Geführter Review

- **Q65** Ein unabhängiger Agent leitet Prüfschritte aus Anforderungen, Entscheidungen, Prototyp, Tickets und Diff ab.
- **Q66** Produkt, Design und Code sind wechselbare Perspektiven desselben Reviews.
- **Q67** Der Agent prüft vorab, sammelt Nachweise und priorisiert Abweichungen.
- **Q68** Die Anwendung kann aus der PR-Arbeitskopie mit isoliertem Testprofil starten.
- **Q69** Interaktion, Bilder, Videos, vorheriger Stand, Prototyp, Tests, Logs, Code und Entscheidungen dienen als Nachweise.
- **Q70** Im Inspect-Modus verbindet eine Markierung Kommentar, Ausschnitt, Position und technischen Kontext.
- **Q71** Akzeptieren, Korrektur, Rückfrage, Folgearbeit oder Überspringen stehen zur Wahl. Übersprungen bleibt offen.
- **Q72** Ein Befund bündelt Erwartung, Beobachtung und Nachweise. Sofort beauftragen oder sammeln.
- **Q73** Während der Korrektur bleibt der bisherige Prüfstand lesbar. Neue Ergebnisse erhalten eigenen Commit-Bezug.
- **Q74** Gezielte Nachprüfung nennt betroffene Bereiche und Begründung. Bei Unsicherheit vollständige Prüfung empfehlen.
- **Q75** Zusammenfassung zeigt bestandene Schritte, Korrekturen, Blocker und Folgearbeit. Freigabe hält Person, Zeitpunkt, Commit und Belege fest.
- **Q76** Für fremde PRs liefern Beschreibung, Issues, Commits und Diff einen Prüfplan. Vermutungen werden gekennzeichnet.

## Veröffentlichung und Abschluss

- **Q77** Ein lokaler PR wird nur ausdrücklich veröffentlicht, unabhängig von seiner Stufe.
- **Q78** Vorschau nennt Repository, Branch, Ziel, Draft, Beschreibung, Labels und Reviewer sowie ausgehende Inhalte. Private Daten bleiben lokal.
- **Q79** Konten und Repositories werden pro Projekt zugeordnet. Forks und repositoryübergreifende PRs sind berücksichtigt.
- **Q80** Hintergrundabgleich und manuelle Aktualisierung zeigen den letzten bekannten Stand auch offline.
- **Q81** Eindeutige Änderungen werden abgeglichen. Gleichzeitige Bearbeitung erfordert einen Vergleich und bewusste Auflösung.
- **Q82** GitHub-Kommentare, Threads und lokale Notizen zeigen ihre Sichtbarkeit vor dem Absenden.
- **Q83** CI zeigt laufende Jobs, Logs und die Möglichkeit zur agentengestützten Fehleranalyse.
- **Q84** Lokaler Merge, GitHub-Merge nach Repository-Regeln und gestapelter Merge verwenden die bestätigte Basis.
- **Q85** Vor Merge Spitzen, Strategie, Auswirkungen und Prüfungen erneut zeigen und prüfen. Aufräumen ist separat und abgewählt.
- **Q86** Abhängige PRs erhalten ein Angebot zur Aktualisierung ihrer Basis. Laufende Arbeit bleibt geschützt.
- **Q87** Der Haupt-Worktree bleibt erhalten. Ein neuer Branch darin setzt einen sicheren Zustand voraus.
- **Q88** Bei erledigter Arbeit Abschluss vorschlagen. Früherer Abschluss zeigt offene Arbeit und verlangt eine ausdrückliche Entscheidung.
- **Q89** Das durchsuchbare Archiv enthält Sessions, Entscheidungen, PR-Verlauf, Nachweise, Artefakte, Zusammenfassung und Retrospektive.
- **Q90** Reaktivieren erhält die Historie und bietet bei Bedarf Worktree und lokalen Draft an.

## Zusammenarbeit und Sonderfälle

- **Q91** Ein Verantwortlicher und mehrere Beteiligte pro Arbeitsstand. PRs können andere Verantwortliche haben. Teilbare Zuordnung und lokale Arbeitskopien bleiben getrennt.
- **Q92** Übernehmen, Mitarbeiten und Abgeben folgen claim-pr, contribute-to-pr und release-pr. Keine stille Übernahme.
- **Q93** Bestätigte Aktivitäten und letzter Abgleich sind sichtbar. Private Session-Inhalte bleiben lokal.
- **Q94** Übergaben bündeln Ergebnis, offene Arbeit, Entscheidungen, Probleme, Artefakte und nächsten Schritt für eine neue Session.
- **Q95** Parallele Schreiber erhalten getrennte Branches und Arbeitskopien. Leser können dieselbe Kopie nutzen.
- **Q96** Der Orchestrator integriert geprüfte Teilbranches in den PR-Branch und prüft das Gesamtergebnis. Der Zielbranch bleibt unverändert.
- **Q97** Mögliche Überschneidungen früh anzeigen und Reihenfolge vorschlagen. Tatsächliche Konflikte erhalten einen Integrationsauftrag.
- **Q98** Übernehmen erfordert einen bestätigten Übergabepunkt ohne laufenden Schreiber.
- **Q99** Projektvorgaben vererben sich an Arbeitsstand und PR. Untergeordnete Optionen bleiben innerhalb der erlaubten Grenzen.
- **Q100** Manuell startet einzeln. Assistiert schlägt nur vor. Automatisch bearbeitet freigegebene Tickets. Bis zum Review umfasst auch Integration und Vorbereitung. Keine eigenständige Veröffentlichung, Freigabe oder finaler Merge.
- **Q101** Vor Übergabe jeden Kandidaten mit Eignung, Grund und Blockern zeigen. Nur bestätigte Tickets starten.
- **Q102** Implementierungsbeginn und erfolgreiche Review-Vorbereitung aktualisieren die Stufe und protokollieren den Wechsel.
- **Q103** Strukturierte Rückfragen erreichen den PR und die projektweite Entscheidungsliste. Unabhängige Aufgaben laufen weiter.
- **Q104** Parallelität, Laufzeit, Anbieter, Modelle und verfügbare Kosten- oder Tokenlimits begrenzen Läufe. Am Limit kontrolliert pausieren.
- **Q105** Nach Neustart Prozesse, Sessions, Worktrees und Aufträge abgleichen. Keine doppelte Ausführung.
- **Q106** Verschobene oder entfernte Worktrees bewusst neu verbinden oder aus Branch oder Commit wiederherstellen. Auf möglichen Datenverlust hinweisen.
- **Q107** Externer Merge oder Schluss stoppt neue Schreibaufträge. Lokale Arbeit und laufende Änderungen sichern.
- **Q108** Pause verhindert neue automatische Aufträge. Laufende Agenten erreichen sichere Übergabepunkte. Fortsetzen zeigt Änderungen seit der Pause.
- **Q109** Verschieben zeigt Auswirkungen auf Abhängigkeiten, Sessions, Branches und Nachweise. Historische Zuordnungen bleiben bestehen.
- **Q110** Bestehende Repositories, Branches, Worktrees und GitHub-PRs schrittweise einbinden. Skills, Templates und Definitionen sind optionale Erweiterungen.
