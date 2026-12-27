# 39: M15 · Dauerhafte Arbeitsstände und Austausch abnehmen

**What to build:** Die Übergabe aus Ticket 27 um dauerhaft bearbeitbare, projektbezogene Arbeitsstände ergänzen, die Nutzer über mehrere Sessions und Agenten hinweg fortführen können.

**Type:** task

**Blocked by:** 68, 69, 72, 77

**Status:** ready-for-agent

## Abnahmekriterien

- [x] „Arbeitsstände“ beziehungsweise „Work Contexts“ öffnet über das Ribbon die Projektübersicht. Die bestehende linke Seitenleiste bietet Suche und Filter und zeigt je Eintrag Verknüpfungen und letzte Änderung.
- [x] Bearbeitung, Versionshistorie und Konfliktauflösung sind im Hauptbereich erreichbar. Die Kurzansicht nutzt den vorhandenen rechten Seitenbereich ohne zusätzliche Spalte.
- [ ] Im Chat lässt sich der aktive Arbeitsstand wechseln. Nur ausgewählte Inhalte gelangen in den Entwurf. Der Wechsel löst keinen Versand aus.
- [x] Eine Session kann neben höchstens einem aktiven Arbeitsstand mehrere ausdrücklich ausgewählte Wissensquellen verwenden. Im Chat sind aktiver Arbeitsstand, schreibgeschützte Quellen und jeweiliges Herkunftsprojekt unterscheidbar.
- [x] Bei aktivem Arbeitsstand A und den Quellen B und C darf der Agent nur A gemäß dessen Schreibrechten aktualisieren. Auch wenn C aus einem anderen Projekt stammt, kann der Agent nur die für ihn freigegebenen Inhalte nachladen. Die Auswahl gewährt keinen zusätzlichen Dateizugriff im anderen Projekt.
- [x] Die Versionswahl lässt sich je Wissensquelle ändern. Beim Verknüpfen ist für aktive Arbeitsstände „Dynamisch“ und für pausierte, abgeschlossene sowie archivierte Arbeitsstände „Fest“ voreingestellt. Ein späterer Zustandswechsel erhält die getroffene Wahl.
- [x] Bei einer dynamischen Quelle macht Minimap relevante Änderungen kenntlich und bietet neue Versionen automatisch zum Nachladen an. Eine zweite, fest verknüpfte Quelle bleibt bis zur ausdrücklichen Änderung auf der gewählten Version oder dem gewählten Meilenstein.
- [x] Verwendet die Session Version 3 und wird Version 4 verfügbar, bleibt Version 3 als verwendet ausgewiesen. Erst wenn die Session Inhalte aus Version 4 übernimmt, dokumentiert sie auch deren Verwendung. Beide Übernahmen sind später nachvollziehbar.
- [x] „Neue Session“ zeigt einen begründeten Vorschlag aus dem aktuellen Projekt. Ein direkter Ticketbezug hat Vorrang vor einem Featurebezug, dieser vor Branch oder Worktree. Erst wenn keiner dieser Bezüge passt, zählt die letzte Verwendung im Projekt.
- [ ] Der Nutzer kann den Vorschlag ansehen, ausdrücklich bestätigen, eine Alternative auswählen, einen Arbeitsstand anlegen oder ohne Arbeitsstand starten. Der Schnellstart öffnet keinen zusätzlichen Pflichtdialog und aktiviert keinen unbestätigten Vorschlag.
- [ ] Beim Wiederöffnen bleibt der zugeordnete Arbeitsstand erhalten, auch wenn zwischenzeitlich ein anderer verwendet wurde. Beim Agentenwechsel wird der Kontext erst nach erneuter Bestätigung übergeben.
- [x] Vor der Aktivierung zeigt Minimap Ziel, Prioritäten, verbindliche Entscheidungen, offene Aufgaben und einen kurzen Fortschrittsstand. Nach Bestätigung erhält der Agent diesen Grundkontext mit dem nächsten ausdrücklich gesendeten Auftrag. Bei Abbruch erhält er nichts aus der Auswahl.
- [ ] Detaillierte Anforderungen, frühere Entscheidungen, verworfene Ansätze, Testergebnisse und Dateiverweise lassen sich einzeln nachladen. Gesprächsauszüge werden nur nach ausdrücklicher Auswahl des Nutzers übernommen.
- [x] In einer Session lassen sich mehrere benannte Arbeitsstände desselben Projekts anlegen und auswählen. Nach dem Wechsel von A zu B und zurück sind Änderungen an A erhalten und B ist unverändert.
- [x] Aus einer bestehenden Session lässt sich nachträglich ein Arbeitsstand erstellen. Der Nutzer wählt Gesprächsauszüge aus und kann den Entwurf vor dem Speichern bearbeiten. Der Quellverlauf bleibt unverändert.
- [ ] Minimap erfasst verfügbare Git-Commits, Dateiänderungen, Testergebnisse, CI-Status, Ticketstatus und Sessionverknüpfungen mit Zeitpunkt und Herkunft automatisch, auch ohne Modellaufruf.
- [ ] Beiträge des aktiven Agenten sind von technisch erfassten Fakten unterscheidbar. Der Agent kann Entscheidungen begründen, Erkenntnisse, verworfene Ansätze, Blocker und nächste Schritte ergänzen sowie Fortschritte zusammenfassen. Dabei gelten die konfigurierten Schreibrechte.
- [x] Ein Arbeitsstand lässt sich mit Features, Tickets und Git-Branches verknüpfen. Auch ohne Verknüpfung kann der Nutzer ihn speichern, bearbeiten und in einer anderen Session weiterverwenden.
- [x] Die [Standardstruktur](../spec.md#struktur-und-vorlagen) enthält alle elf vereinbarten Abschnitte. Ihre Inhalte lassen sich einzeln übernehmen und bearbeiten.
- [x] Beim Anlegen stehen Vorlagen für Feature-Entwicklung, Bugfix, Architekturentscheidung, Recherche, Release-Vorbereitung und ein freies Vorhaben zur Wahl.
- [x] Nutzer können Abschnitte ergänzen, umbenennen, ausblenden und neu anordnen. Nach dem Wiederöffnen bleibt die Anpassung erhalten. Ein wieder eingeblendeter Abschnitt enthält weiterhin seinen bisherigen Inhalt.
- [x] Vorlagen enthalten [Freigaben pro Abschnitt](../spec.md#freigaben-pro-abschnitt). Nutzer können den Agentenzugriff und die Teilnahme am Markdown-Export unabhängig voneinander ändern. Ein für Agenten lesbarer, vom Export ausgeschlossener Abschnitt fehlt in Diff und Datei.
- [x] Ausblenden und Wiedereinblenden verändern keine Rechte. Private Abschnitte fehlen im Grundkontext, beim Nachladen und im Markdown-Export. Agenten können sie nicht ändern.
- [x] Nach einem Entzug der Leserechte kann der Agent den Abschnitt auch über eine zuvor fest verknüpfte Version nicht erneut nachladen. Schreibzugriff umgeht weder die Bestätigungsregeln noch den Schreibschutz zusätzlicher Wissensquellen.
- [x] Der Nutzer kann die Schreibrechte der Agenten je Arbeitsstand konfigurieren. Eine geänderte Einstellung für A bleibt nach dem Neustart erhalten und hat keine Auswirkung auf B.
- [ ] Aufgabenabschluss, erfolgreiche und fehlgeschlagene Testläufe, relevante Dateiänderungen, erkannte Blocker, Commit und Merge lösen eine Prüfung des aktiven Arbeitsstands aus. Bei Kontextverdichtung und Sessionwechsel bleibt die Aktualisierung dem bisherigen Arbeitsstand zugeordnet.
- [x] „Arbeitsstand aktualisieren“ stößt die Prüfung jederzeit manuell an. Automatische und manuelle Prüfungen respektieren dieselben Schreibrechte. Eine gewöhnliche Agentenantwort allein löst keinen zusätzlichen Modellaufruf aus.
- [ ] Standardmäßig werden Fortschritt, betroffene Dateien, Testergebnisse und erledigte Aufgaben automatisch aktualisiert. Änderungen an Zielen, Anforderungen, Architekturentscheidungen und verworfenen Ansätzen werden erst nach Bestätigung übernommen. Abgelehnte Vorschläge lassen den Arbeitsstand unverändert.
- [x] Auch ohne Git-Repository versioniert Minimap den Arbeitsstand automatisch. Die Historie gruppiert zusammengehörige Änderungen. Zeitpunkt, Urheber und gegebenenfalls Quellsession bleiben je Änderung erkennbar.
- [x] Nutzer können zwei Versionen vergleichen und eine Version als Meilenstein benennen. Der Meilenstein bleibt nach weiteren Änderungen und einem Neustart dauerhaft abrufbar.
- [x] Stellt der Nutzer nur die Entscheidungen aus einer älteren Version wieder her, bleiben die aktuellen Aufgaben und alle übrigen Abschnitte unverändert. Auch die vollständige Wiederherstellung ist möglich. Beide Wege erzeugen eine neue Version und erhalten die bisherige Historie samt Meilensteinen.
- [x] Ergänzen zwei Sessions gleichzeitig ein Testergebnis und den Abschluss einer Aufgabe, bleiben beide Änderungen automatisch erhalten. Zwei unabhängige Vorschläge für neue Architekturentscheidungen lassen sich bei den Standardrechten einzeln bestätigen oder ablehnen.
- [x] Bei widersprüchlichen Änderungen derselben Anforderung bleiben beide Fassungen samt Herkunft vergleichbar. Der Nutzer kann eine davon übernehmen oder selbst eine gemeinsame Fassung erstellen. Andere Einträge bleiben währenddessen bearbeitbar.
- [x] Ändert ein Agent einen Eintrag, während der Nutzer ihn bearbeitet, bleibt der ungespeicherte Entwurf erhalten. Beim Speichern lässt sich ein Widerspruch auflösen, ohne eine Fassung still zu überschreiben.
- [x] Arbeitsstände bleiben standardmäßig privat und lokal im jeweiligen Projektkontext. Sie lassen sich ohne Netzwerk und ohne Team-Abonnement anlegen, bearbeiten und nach einem Neustart wieder öffnen. Veraltete Dateiverweise werden vor der Verwendung markiert. Nutzer können den Stand löschen.
- [x] Eine Verknüpfung mit einem Feature, Ticket oder Branch erzeugt keine Datei im Repository. Gibt der Nutzer nur Arbeitsstand A als Markdown frei, bleibt B privat. Minimap fügt weder Gesprächsverläufe noch Zugangsdaten oder Agentenfreigaben automatisch hinzu.
- [ ] Nach dem Schließen der Quellsession und einem Neustart lässt sich derselbe Arbeitsstand mit einem anderen Agenten oder Anbieter weiterführen. Eine dort ergänzte Entscheidung ist beim nächsten Wechsel wieder auswählbar.
- [x] Ein neuer Chat erhält nur den bestätigten Entwurf. Quellverlauf, Arbeitsordner und Verknüpfung bleiben nachvollziehbar. Konten und Freigaben werden nicht übertragen.

- [x] Der Zustand ist als Wort sichtbar. Ein aktiver Arbeitsstand lässt sich pausieren und später mit seinen bisherigen Inhalten fortsetzen.
- [x] Nach Abschluss eines verknüpften Features oder Merge eines zugehörigen Pull Requests nennt der Abschlussvorschlag den Anlass. Nur „Abschließen“ ändert den Zustand. „Weiterarbeiten“ und „Später“ lassen ihn unverändert.
- [ ] Aus einem abgeschlossenen Arbeitsstand lassen sich Inhalte für ein neues Vorhaben als Kontext auswählen und bestätigen. Der ursprüngliche Arbeitsstand bleibt abgeschlossen.
- [x] Archivierte Arbeitsstände sind in der regulären Übersicht ausgeblendet. Nutzer können sie im Archiv suchen und wiederherstellen.

- [ ] Vor dem Schreiben ins Repository zeigt Minimap den Diff der freigegebenen Inhalte. Abbrechen lässt die Datei unverändert. Bestätigen schreibt nur die Markdown-Datei und löst weder Commit noch Push aus. Private Inhalte, interne Metadaten, Zugangsdaten und Agentenfreigaben fehlen im Diff und in der Datei.
- [ ] Eine außerhalb von Minimap bearbeitete Markdown-Datei bleibt lesbar. Minimap erkennt die Änderungen und bietet sie zur Übernahme an. Ohne Bestätigung bleibt der lokale Arbeitsstand unverändert.
- [x] Ändern sich dieselben Inhalte lokal und im Repository widersprüchlich, kann der Nutzer beide Fassungen vergleichen und zusammenführen. Bis zur Entscheidung bleiben beide Fassungen und offene Entwürfe erhalten.

- [ ] Die [gemeinsame Schnittstelle](../spec.md#anbieterunabhängiger-zugriff-auf-arbeitsstände) bietet unterstützten nativen Agenten strukturierte Werkzeuge. Ohne Werkzeugunterstützung bleibt eine bestätigte Übergabe per Markdown oder Prompt möglich.
- [x] Der lokale MCP-Zugriff für unterstützte Terminal-Agenten erfordert eine ausdrückliche Aktivierung. Ohne Aktivierung bleibt die externe Agentenkonfiguration unverändert.
- [x] Bei gleichen Freigaben liefern native Werkzeuge und MCP dieselben zulässigen Arbeitsstände, Abschnitte und historischen Fassungen. Ein privater Abschnitt bleibt auch in älteren Versionen gesperrt.
- [x] Änderungsvorschläge und Fortschrittsmeldungen beachten die Schreibrechte und Bestätigungsregeln. Widersprüchliche Änderungen über verschiedene Zugriffswege durchlaufen dieselbe Konfliktprüfung.

- [ ] Eine [Sessionfreigabe](../spec.md#geltungsdauer-der-agentenfreigaben) gilt nach dem Wiederöffnen nur bei eindeutig gleicher Session, gleichem Agenten und gleichem Konto weiter. Bei unklarer Identität oder Wechsel von Agent oder Konto ist vor dem nächsten Zugriff eine neue Bestätigung erforderlich.
- [ ] Ein ausdrücklich erteiltes dauerhaftes Leserecht gilt auch in einer neuen Session des ausgewählten Agenten mit demselben Konto. Es gewährt weder Zugriff auf private Abschnitte noch Schreibrechte.
- [ ] Der Nutzer kann sessionbezogene und dauerhafte Freigaben einsehen und einzeln widerrufen. Auch eine bereits geöffnete Session kann sich beim nächsten Zugriff nicht mehr auf die widerrufene Freigabe stützen.

## Comments

Ergänzung zur Abnahme · [Reviews aus dem Arbeitsstand](../specs/m15-reviews.md) über 76 und 77 separat prüfen. Dieselbe Ticketentscheidung im Backlog und im Arbeitsstand nachvollziehen.

Fachliche Abnahme für M15 gemäß [Umsetzungsplan](../specs/m15-plan.md). Die 52 Kriterien bleiben in ursprünglicher Reihenfolge referenzierbar. D42–D45 zusätzlich in 54, 55, 68 und 72 prüfen. Die Integration umfasst Markdown, alle Agentenzugänge sowie die Wirkung von Widerruf und Löschung über diese Zugänge hinweg.

16.12.2026 · [Produktentscheidung M15](../spec.md#m15--dauerhaft-bearbeitbare-arbeitsstände) bestätigt. Pro Projekt sind mehrere benannte Arbeitsstände mit optionalen Verknüpfungen vorgesehen.

16.12.2026 · Die Schreibrechte der Agenten sind je Arbeitsstand konfigurierbar. Voreinstellungen, Änderungshistorie und Wiederherstellung sind vereinbart.

16.12.2026 · Unabhängige Änderungen werden unter Beachtung der Schreibrechte automatisch zusammengeführt. Widersprüche entscheidet der Nutzer. Offene Entwürfe bleiben geschützt.

16.12.2026 · M15 umfasst private lokale Speicherung und die ausdrückliche Freigabe einzelner Arbeitsstände als Markdown im Repository. Die optionale Teamsynchronisation folgt später über Minimap Multiplayer.

16.12.2026 · [Bedienung](../spec.md#arbeitsstände-in-der-oberfläche) über einen eigenen Ribbon-Eintrag und direkten Zugriff im Chat bestätigt. Beide Seitenbereiche werden wiederverwendet.

16.12.2026 · [Markdown-Abgleich](../spec.md#speicherung-und-freigabe) in beide Richtungen mit Vorschau, Bestätigung und Konfliktauflösung vereinbart. Der Ablagepfad ist noch offen.

16.12.2026 · Anpassbare Standardstruktur mit elf Abschnitten und sechs Vorlagen bestätigt.

16.12.2026 · Freigaben je Abschnitt und Verwendungszweck bestätigt. „Ausgeblendet“ ändert nur die Darstellung. „Privat“ schließt auch die spätere Teamfreigabe über Multiplayer aus.

16.12.2026 · Gemeinsame Schnittstelle für native Werkzeuge, optionalen lokalen MCP-Zugriff und kontrollierte Textübergabe bestätigt. Minimap verwaltet Speicherung, Freigaben und Versionen.

16.12.2026 · Sessionbezogene Freigaben mit optionalen dauerhaften Leserechten für ausgewählte Agenten bestätigt. Alle Freigaben sind einzeln widerrufbar.

17.12.2026 · Im Umsetzungslauf `feature/m15-arbeitsstaende` zurückgestellt: braucht den Prüffluss aus PR #68, der noch offen ist. [Lauf](../specs/m15-lauf.md).

18.12.2026 · Nicht mehr zurückgestellt: PR #68 ist in `main` (6b987b634), `main` ist in `feature/m15-arbeitsstaende` gemergt. Freigegeben im Lauf.

18.12.2026 · Gesamtprüfung: je Kriterium aus den Kindern laut „Dachkriterien“ abgehakt, nur wenn die zugehörigen Kinderkriterien belegt sind und kein offener Sollfall es nennt. Offen: 39.03 (58.7), 39.10 (58.1), 39.11 (58.3), 39.13 (63.3, S-39), 39.16 (62.1), 39.17 und 39.28 (61.1, echte Agentenbeiträge), 39.26 (62.1), 39.37 (59.2, echter Anbieterwechsel), 39.41 (S-39 offen), 39.43 (67.2, Zugangsdaten im Text), 39.44 (S-41, kein Importangebot), 39.46 (66.1, kein qualifizierter Adapter), 39.50 und 39.51 (51.2, Dauerrechte nicht erteilbar), 39.52 (54.4). 39.24 ist über 63.4 und 51.4 belegt; die offenen Teile von 51.3 (Suche, Werkzeuge für Meilensteine) nennt es nicht. Die Bezüge „39.xx“ in den Sollfällen zählen teils anders als die Dachkriterien der Tickets; maßgeblich ist hier die Zählung der Tickets. Bekannte Testlücke: S-64 (zwei Agenten über Werkzeug und MCP gleichzeitig, Konflikt Agent gegen Agent) nennt 39.32 und 39.33; beide sind über 50.1, 55 und 61.2 belegt, S-64 selbst nicht. Häkchen nach Spec-Review (fünf Teilprüfungen, 718bbb74e..438737fe3), Fallprüfung [S-01–S-80](../specs/m15-pruefung-ergebnis.md) und den Tests der Nacharbeit; geprüft bei 3f24f64d6 auf ausgelastetem Rechner: `quality:change` grün; `npm run check` 17.020 von 17.124 Tests grün, die übrigen einzeln wiederholt grün bis auf 7 Lint-Regeltests, die beim Start von ESLint an ihrer 30-s-Grenze scheitern; E2E einzeln wiederholt grün, nachdem `worktree-im-blick` dem neuen Rückweg folgt (3cf894f3f). Maßgeblich ist der CI-Lauf des Pull-Request-Commits. Die Nacharbeit hat kein unabhängiger Prüfer nachgeprüft.

19.12.2026 · Stand nach Nacharbeit G und H, nichts abgehakt: 39.44 (Übernahme externer Änderungen) ist teilweise gebaut (5429559da, nur bei eingehängtem Markdown-Reiter, siehe 68). Die Rechte-Kriterien rund um Dauerrechte bleiben offen, weil der gewählte Agent nicht nachgewiesen ist (51.2, 54.4). 62.1 bleibt offen (CI, Sessionbindung, Aufgabenabschluss ohne Quelle). Ausschlüsse im Export decken Zugangsdaten und Pfade im Eintragstext ab, nicht Titel (67.2). Lokal grün: Typprüfung, ESLint und die betroffenen Unit-Tests (Stand f01a09bbf, nach dem Merge von origin/main); einzelne Tests scheiterten unter Last und liefen mit längerem Timeout grün. Maßgeblich ist der CI-Lauf des Pull-Request-Commits.
