# M15 · Endgültiger Ticketzuschnitt

**Planungsstand nach D54 mit bestätigter Review-Integration.** 32 neue Tickets in sechs Wellen, davon drei Nachweise, 27 Umsetzungsaufgaben und zwei unabhängige Reviews. Die drei bestehenden Dach-Tickets bleiben fachliche Abnahmen. Freigegeben ist die Untersuchung in Welle 0. Die Umsetzungstickets bleiben auf `needs-triage`. Kein Autopilot-Start, keine Änderung an M16 oder M17.

Die [gemeinsame Navigation für Arbeitsstände und Worktrees](../../../docs/adr/0032-arbeitsstaende-und-worktrees.md) ergänzt die ursprünglichen Pakete E und F. 74 und 75 stehen in Welle 2 vor der Aktivierung. Sie ersetzen keinen Schutzmechanismus der Git-Integration.

Maßgeblich sind [Produktspezifikation](../spec.md#m15--dauerhaft-bearbeitbare-arbeitsstände), [D01–D54](m15-entscheidungen.md), [Clickdummy](../prototype/m15/README.md) und die ADRs [Projekt](../../../docs/adr/0027-arbeitsstand-und-projekt.md), [Revisionen](../../../docs/adr/0028-revisionen-und-loeschung.md), [Freigaben](../../../docs/adr/0029-freigaben-und-herkunft.md), [Markdown](../../../docs/adr/0030-markdown-abgleich.md) und [Kontext](../../../docs/adr/0031-kontext-und-verdichtung.md). Der [frühere Vorschlag](m15-ticketzuschnitt.md) erklärt die Herkunft A–U. Diese Tabelle ersetzt dessen Reihenfolge. Die älteren Zeilennummern beziehen sich auf Commit e6324d1c4.

## Reihenfolge und Freigabe

[Reviews am Arbeitsstand](m15-reviews.md) ergänzen Welle 3. Die Tickets 76 und 77 bündeln D49, D52 und D53. Für den produktiven Anschluss muss der bestehende Prüffluss aus PR #68 im Zielstand verfügbar sein. Der Clickdummy erprobt die Übergänge mit Beispieldaten.

Die [Ergebnisse der Welle 0](../research/m15/README.md) dokumentieren die Voraussetzungen von 49 und 52. Die Freigabe für Welle 1 steht aus. Die ursprünglichen Tracker-Abhängigkeiten gelten weiter.

Wellen beschreiben die empfohlene Reihenfolge. Die Spalte „Braucht“ und die Board-Felder enthalten die tatsächlich nötigen Vorgänger. Unabhängige Arbeiten dürfen nach Freigabe vorgezogen werden. Die Reviews 60 und 73 entscheiden über den Übergang zum Ausbau und die abschließende Empfehlung. Kein Ticket wartet auf ein Dach, dessen eigene Kriterien es erst liefern muss.

| Welle | Ablauf und Parallelität | Prüfergebnis |
| --- | --- | --- |
| 0 · Grundlagen | 46, 47 und 48 unabhängig. | Nachweise für Identität, Speicher, Arbeitskopien. Fehlende Anbieterfähigkeit sperrt nur den betroffenen Weg. Eine ungeklärte Speicherentscheidung sperrt 49. |
| 1 · Lokaler Bestand | 49 → 50 → 51. Parallel 46 → 52 ohne Arbeitsstand. | Neustart, Konkurrenz, Entwurfsverlust und aktueller Rechteentzug geprüft. Freie Kapazität nur bei passenden Messwerten. |
| 2 · Erster vollständiger Nutzerweg | Ab 53 parallel 54 → 57, 74 sowie 55 → 56. Nach 57 und 74 folgt 75 → 58 → 59. Dann 60. | Zwei Sessions und zwei Agenten verwenden einen Stand nach Neustart. Bisherige Worktree-Wege über den gemeinsamen Einstieg prüfen. Unabhängige Prüfung 60 vor Welle 3. |
| 3 · Automatik und Quellen | Nach 60 starten 61, 63 und bei verfügbarem Prüffluss 76 getrennt. 77 benötigt 62 und 76. 62 folgt 61, 65 folgt 63. 64 benötigt beide Einstiege, 66 folgt 64. | Technische Fakten, Agentenvorschläge und tatsächliche Verwendung sind getrennt belegbar. Rechteentzug erfasst Ableitungen. |
| 4 · Austausch und Fortsetzung | 67 → 68, 66 → 69 und 70 → 71 sind getrennte Wege. 72 läuft nach 62 und 64. | Externe Konflikte, MCP-Widerruf, Übergabe ohne native Fähigkeit und endgültige Löschung geprüft. |
| 5 · Gesamtprüfung | 37 nach 65, 38 nach 37 und 71, 39 nach 68, 69, 72 und 77. Sobald fachlich prüfbar, dürfen die Dächer einzeln abgenommen werden. Danach 73. | Unabhängiger Bericht über den kombinierten Stand mit eigener Freigabeempfehlung je Anbieter und Plattform. |

## Tracker und Rückverfolgung

Jede Nummer in der Tabelle öffnet das zugehörige Ticket. Die Dachkriterien sind stabil nach ursprünglicher Reihenfolge nummeriert, etwa 39.01 für das erste Kästchen in Ticket 39. Die Zuordnung benennt die Federführung. Jede Endabnahme prüft das Zusammenspiel erneut. Ein Strich bezeichnet zusätzliche Anforderungen aus Review oder visueller Abnahme.

| Welle | Ticket | Braucht | A–U | Dachkriterien |
| --- | --- | --- | --- | --- |
| 0 | [46 · Anbieter und Identitäten nachweisen](../issues/46-anbieter-nachweis.md) | – | A | – |
| 0 | [47 · Speicherentscheidung absichern](../issues/47-speicher-nachweis.md) | – | B | – |
| 0 | [48 · Projektzuordnung und Arbeitskopien prüfen](../issues/48-projektidentitaet.md) | – | B F | – |
| 1 | [49 · Arbeitsstände projektbezogen speichern](../issues/49-arbeitsstand-speicher.md) | 47, 48 | B | 39.14, 39.37 |
| 1 | [50 · Parallele Änderungen verlustfrei sichern](../issues/50-revisionen.md) | 49 | C | 39.29, 39.32, 39.34 |
| 1 | [51 · Zugriffe und Widerruf zentral prüfen](../issues/51-abschnittsrechte.md) | 46, 50 | D | 39.22, 39.23, 39.24, 39.25, 39.50, 39.51, 39.52 |
| 1 | [52 · Kontextmessung und Schwellen im Chat anzeigen](../issues/52-kontextmessung.md) | 46 | O | 37.02, 37.03, 37.04 |
| 2 | [53 · Ribbon, Projektliste und Editor verbinden](../issues/53-arbeitsstand-navigation.md) | 51 | E | 39.01 |
| 2 | [54 · Vorlagen, Aufgaben und Freigabeoberfläche gestalten](../issues/54-vorlagen-aufgaben.md) | 53 | E | 39.19, 39.20, 39.21 |
| 2 | [55 · Konkurrierende Fassungen direkt entscheiden](../issues/55-konflikteditor.md) | 53 | J | 39.02, 39.33 |
| 2 | [56 · Versionen vergleichen und wiederherstellen](../issues/56-meilensteine.md) | 55 | K | 39.30, 39.31 |
| 2 | [57 · Verknüpfungen und Lebenszyklus steuern](../issues/57-lebenszyklus.md) | 54 | F | 39.18, 39.39, 39.42 |
| 2 | [74 · Worktree-Navigation übernehmen](../issues/74-worktree-navigation.md) | 53 | E | Zusatz D46 |
| 2 | [75 · Arbeitsstände und Worktrees verknüpfen](../issues/75-worktree-zuordnung.md) | 57, 74 | F | Zusatz D46 |
| 2 | [58 · Schreibziel wählen und Grundkontext aktivieren](../issues/58-aktivierung.md) | 75 | G | 39.03, 39.09, 39.10, 39.11, 39.12 |
| 2 | [59 · Aus Sessions übernehmen und Agenten wechseln](../issues/59-sessionuebergabe.md) | 58 | H | 39.15, 39.38 |
| 2 | [60 · Lokale Bearbeitung und Übergabe unabhängig prüfen](../issues/60-review-lokaler-weg.md) | 52, 56, 59 | U | – |
| 3 | [61 · Vorschläge und direkte Agentenbeiträge verarbeiten](../issues/61-agentenbeitraege.md) | 60 | I | 39.17, 39.28 |
| 3 | [62 · Technische Ereignisse eindeutig zuordnen](../issues/62-ereignisse.md) | 61 | M | 39.16, 39.26, 39.27, 39.40 |
| 3 | [63 · Weitere Quellen gezielt und nur lesend verwenden](../issues/63-wissensquellen.md) | 60 | L | 39.04, 39.05, 39.06, 39.07, 39.08, 39.13, 39.41 |
| 3 | [64 · Zusammenfassungen und redigierte Texte schützen](../issues/64-ableitungen.md) | 61, 63 | I L | – |
| 3 | [65 · Verbrauch nach verwendeter Quelle ausweisen](../issues/65-quellenverbrauch.md) | 63 | S | 37.01 |
| 3 | [66 · Native Werkzeuge und Textübergabe angleichen](../issues/66-native-werkzeuge.md) | 64 | N | 39.46, 39.49 |
| 3 | [76 · Einstieg aus dem Arbeitsstand](../issues/76-review-einstieg.md) | 60 | Zusatz | PR #68 |
| 3 | [77 · Prüfserie und Prüfchat](../issues/77-review-ablauf.md) | 62, 76 | Zusatz | PR #68 |
| 4 | [67 · Markdown mit Vorschau sicher exportieren](../issues/67-markdown-export.md) | 64 | P | 39.36, 39.43 |
| 4 | [68 · Externe Änderungen in beide Richtungen abgleichen](../issues/68-markdown-import.md) | 67 | Q | 39.44, 39.45 |
| 4 | [69 · Optionalen lokalen MCP-Zugang begrenzen](../issues/69-mcp-zugang.md) | 66 | R | 39.47, 39.48 |
| 4 | [70 · Bestätigte Fortsetzung in neuem Chat anbieten](../issues/70-chatfortsetzung.md) | 62, 64, 65 | T | 38.02 |
| 4 | [71 · Native Verdichtung steuern und protokollieren](../issues/71-native-verdichtung.md) | 70 | T | 38.01, 38.03, 38.04, 38.05 |
| 4 | [72 · Löschen und Rücksicherung absichern](../issues/72-arbeitsstand-loeschen.md) | 62, 64 | B K | 39.35 |
| 5 | [73 · Gesamtstand unabhängig abnehmen](../issues/73-m15-gesamtpruefung.md) | 37, 38, 39 | U | – |

## Fachliche Abnahmen

- [37 · Kontextverbrauch](../issues/37-kontext.md) verbindet Messwerte aus 52 mit Quellenbelegen aus 63 und 65. Modellwechsel und unvollständige Angaben mit beiden Kernanbietern prüfen.
- [38 · Verdichtung](../issues/38-verdichten.md) trennt den allgemeinen Weg 70 vom Anbieterauftrag 71. Ein erfolgreicher Ersatzweg belegt keine native Fähigkeit.
- [39 · Arbeitsstände](../issues/39-arbeitsstand.md) integriert die lokalen, externen und agentenbezogenen Wege. Nach Löschung alle Zugänge aus 66, 68 und 69 erneut prüfen. Eine alleinige lokale Prüfung in 72 deckt das nicht ab.

**Erweiterung gegenüber 21 Paketen.** Projektidentität und Speicherentscheidung gehen der Speicherung voraus. Navigation und Vorlagen, Ableitungen und Agentenbeiträge, Fortsetzung und native Verdichtung sowie Löschung und Versionshistorie haben getrennte Prüffälle. Die unabhängige Zwischenprüfung schützt den ersten durchgehenden Nutzerweg vor dem anschließenden Ausbau.

## Zehn Nutzerwege

| Weg | Federführung und Zusammenspiel | Sichtprüfung |
| --- | --- | --- |
| 01 · Anlegen | 49, 53, 54 | Leerer Stand ohne Balken, erste Aufgabe, Neustart. D42 |
| 02 · Arbeitskopie | 48, 49, 57, 74, 75 | Gemeinsamer Ribbon-Einstieg, verknüpfte und freie Worktrees, getrennte Vorschau und Ordnerwahl, bisherige Befehle und Sperren. D46 |
| 03 · Aktivieren | 51, 58, 59 | Nativer Schnellstart rechts mit Anhang, Tab Sessions, Entwürfe und Terminal-Alternative. Vor Versand kein Auftrag, nach Identitätswechsel erneut prüfen. D47, D48 |
| 04 · Quellen | 63, 64, 65 | Feste V1 und dynamische V2, tatsächliche Verwendung und Widerruf. |
| 05 · Rechte | 51, 54, 66, 69 | Bearbeiten bewahrt die Bestätigung. Dauerhaftes Lesen und Sessionrecht getrennt widerrufen. |
| 06 · Änderungen | 50, 55, 61 | Direkte gleichwertige Entscheidung, Rücknahme und editierbare Kombination. D43 |
| 07 · Fassungen | 50, 56 | Nur Tests aus V3 übernehmen, V4 bleibt erhalten und V5 entsteht. |
| 08 · Markdown | 67, 68 | Mehrere Konflikte ohne Vorauswahl, Kennungen eingeklappt, letzte Bestätigung separat. D44 |
| 09 · Kontext | 52, 65, 70, 71 | Messung und Schätzung trennen, Verdichtung oder neuer Entwurf. |
| 10 · Lebenszyklus | 57, 62, 72 | Pause beendet keine Session. Archiv bleibt reversibel. Nach Löschung erscheint der Name nur kurz. D45 |

Die gemeinsame Gestaltung von Arbeitsständen, Worktrees, Sessions und Reviews sowie die korrigierten Integrationswege sind am 17. Dezember 2026 abschließend visuell abgenommen. Die [Nachprüfung D49–D54](../prototype/m15/README.md) ersetzt keine technische Abnahme im Produkt.

## Gemeinsame Prüfschritte

1. Vor dem jeweiligen Auftrag Vorgänger und betroffene Verträge prüfen. Bestehende Übergabe, Kontoprüfung, Arbeitskopien und das gemeinsame rechte Sidepanel aus 24, 27, 35 und 36 wiederverwenden. Der [Vorbefund](m15-ticketzuschnitt.md) zu IR-02, IR-05, IR-08, R-01 und IR-11 liefert gezielte Regressionen. Alte Tickets bleiben unverändert.
2. Je Aufgabe passende Unit- und Komponententests, bei Nutzerwegen E2E mit isolierten Daten. Deutsch und Englisch, Tastatur, Fokus, lange Inhalte, leere und gesperrte Zustände sowie Wechsel von breiten zu schmalen Fenstern prüfen. Für UI-Aufgaben die reale App im eigenen Profil über `npm run live` prüfen. Keine echten Nutzersessions verändern.
3. Vor dem Abhaken `npm run check` ausführen. Fehler mit Ausgabe unter `## Comments` festhalten. Vor der Prüfspalte zusätzlich `npm run quality:change`, keine neuen Befunde, und die vollständige oder parallele E2E-Prüfung gemäß AGENTS.md. Vor parallelen schweren Läufen Ressourcenbudget prüfen. Nach erfolgreicher Umsetzung nur in die Prüfspalte verschieben. Getrennte Prüfung oder Nutzer schließen.
4. Bei 60 und 73 prüfen Personen oder Agenten, die den geprüften Umfang nicht selbst umgesetzt haben. Fester Commit und vorab festgehaltene Sollfälle. Fehler separat korrigieren und am neuen Stand nachprüfen. Ein offener Datenverlust, unzulässiger Zugriff, Doppelauftrag oder unerfüllter Pflichtweg sperrt die jeweilige Freigabe. Fehlende reale Nachweise ausdrücklich benennen.
5. Die technische Abnahme unterscheidet Windows x64, macOS Apple Silicon und experimentelles Linux x64. Simulierte Tests belegen den Vertrag. Echte Anbieterfähigkeit nur nach autorisierter Prüfung der betreffenden Laufzeit und Kontobindung zusagen. Keine automatische Veröffentlichung.
