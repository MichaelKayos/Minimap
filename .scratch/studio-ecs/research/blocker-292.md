# Abhängigkeiten der 31 offenen Studio-Aufträge

**Historischer Abgleich.** [Stand nach der Integration von #289 und #304](integration-292.md)

21. Dezember 2026 · [Einzelplan mit allen Kanten](../specs/autopilot.md) · [Kartenentwurf](../../projektkarte/spec.md) · [Host und Kern](../../architecture/specs/plugin-app-core.md)

Verglichen wurden main `f55e43140`, der Ausgangsstand `0027580be` von #292 und die Quellstände der offenen PRs. Änderungen in einem Quellzweig gelten erst nach Übernahme als verfügbare Schnittstelle. Eine Abnahme in der Prüfspalte ist weiterhin offen. Die ursprünglichen 48 Nummern bleiben erhalten.

## Ergebnis

- **14 ist umgesetzt.** Die Projektkarte in #292 verwendet nun das Board, Ideen, Sessions, Worktrees, den Autopiloten und die lokale PR-Ablage. Die vier Vorarbeiten projektkarte/02–05 sind in #292 implementiert. Die Karte aus #268 wurde im selben Zweig weitergeführt. Kein zusätzlicher Kartendienst und keine Hintergrundabfrage bei GitHub.
- **38 ist lokal nutzbar.** Der vorhandene Editor kann Einträge anlegen, bearbeiten und mit Bestätigung löschen. Eine fremde Änderung oder ein eingehender Verweis verhindert die Löschung. Die Projektfassung wird über den Eigentümer aus 04 gespeichert. Die gemeinsame Befehlsausführung bleibt bis 33 offen.
- **29 weitere Aufgaben sind blockiert.** Die folgende Reihenfolge nennt die fachlich frühesten offenen Voraussetzungen. Mehrere Abhängigkeiten eines Tickets gelten gemeinsam.

| Tickets | Was bereits vorhanden ist | Was den nächsten Schritt freigibt |
| --- | --- | --- |
| 05, 07, 15, 18 | Ereigniskatalog, gemeinsamer Dateiwächter und Laufzeitinventar | erweiterungen/51 und testarchitektur/95 nach der Zusammenführung des Hosts aus #289. Dann 05 vor 07 und 18, anschließend 15. |
| 19, 20, 21, 22, 23 | Versionierte BPMN-Definitionen, lokale Simulation, Workflow-Skills aus #276 | 18 vor 19 und 20. Für 19 außerdem workflows/21. 21 vor 22. Für 23 zusätzlich die Abnahme von workflows/29–32. |
| 25, 26 | Identitäten, Varianten und lokaler Konfliktvergleich | whiteboard-canvas/27 und /28 aus #79. Für 26 zusätzlich der gemeinsame Dienst aus workflows/26 und #72. |
| 27, 28 | Bibliothek, Markierungsregel, Projektkarte | 15 vor der Rekonstruktion. Danach 05 und 27 für die Aktualisierung der Dokumentation. |
| 29, 30, 31, 32 | Prüfnachweise, vorhandene Arbeitsstände und die drei Vorarbeiten aus #125 | 29 wartet ausdrücklich auf produktive Abnahmekopien aus #163 sowie 25 und 28. 30 benötigt auch 19 und die Abnahme von always-on-agents/23, /24 und /27. 31 braucht 22. Für 32 sind nach 14 noch 30 und 31 offen. |
| 33, 34, 35, 38 | Modell und Revisionen in #292, Agentenkatalog auf #280 | Gemeinsamer Zugang aus agenten-zugriff/07 und /14 vor 33. Danach 35 mit /15 und /16 sowie 38 über die Eigentümer. 34 braucht zusätzlich den Host, Leserechte und gemeinsame Vertragstests. |
| 40, 41, 42 | Lokale Vorschläge, Objektformulare und Details | 38 vor 40. 41 nach 29–31 und 40. 42 prüft anschließend die Gleichheit zwischen Studio, Erweiterungen, CLI und MCP. |
| 43, 44, 45, 46 | Rechteentscheidung in [ADR 0040](../../../docs/adr/0040-gefilterte-ereignissicht.md) | 23 und 34 vor 43. Danach 44 und die persönliche Entscheidung 45. Erst dann 46. |
| 47, 48 | Einzelne Referenzfälle, lokale Simulation und Prüfdaten | 47 braucht Inventar und Parität. 48 bleibt eine gemeinsame Abnahme einschließlich Teamübergabe und Review. |

## Quellstände

| Quelle | Nachweis am überprüften Stand |
| --- | --- |
| [#268](https://github.com/MichaelKayos/Minimap/pull/268) · 2058a44da | Clickdummy und Tickets, bereits in #292 enthalten. Projektkarte und Liste wurden im Produktzweig implementiert. |
| [#289](https://github.com/MichaelKayos/Minimap/pull/289) · 0c88f33d1 | Aktivierung und Anbieterwahl enthalten Code. Die Proben liefern bei B1 die Reihenfolge 1, 3, 2, bei B2 noch zwei Meldungen nach Abmeldung und bei B3 die Auswahl von `z.B` statt `a.B`. Deshalb 45 und 46 vor der gemeinsamen Integration. 25 Konfliktdateien gegenüber dem Ausgangsstand. |
| [#280](https://github.com/MichaelKayos/Minimap/pull/280) · 9b9ca7015 | Lokale Tür und Aufrufererkennung existieren. Der Katalog unter `src/shared/agent-api/catalog.ts` registriert nur viewWindows, viewShow und viewCapture. 07 und 14 stehen in der Prüfspalte, 15 und 16 sind offen. 16 Konfliktdateien. Kein zweiter MCP-Server. |
| [#297](https://github.com/MichaelKayos/Minimap/pull/297) · 04da3cdd6 | Kein zusätzlicher Produktcode für den benötigten Agentenkatalog. |
| [#79](https://github.com/MichaelKayos/Minimap/pull/79) · 77c279746 | Produktcode für Whiteboards ist vorhanden. Gerade die vorausgesetzten Aufträge 27 und 28 stehen aber auf needs-info. 35 Konfliktdateien. |
| [#163](https://github.com/MichaelKayos/Minimap/pull/163) · d6d6048db und [#72](https://github.com/MichaelKayos/Minimap/pull/72) · b5b1c416d | Gegenüber der jeweiligen gemeinsamen Basis kein geänderter Pfad in src. Für 29 weiterhin nur die Anbindung planen, für 26 keine echte Übergabe. |
| [#115](https://github.com/MichaelKayos/Minimap/pull/115) · 4e0dd469a und [#75](https://github.com/MichaelKayos/Minimap/pull/75) · 3b5325da9 | Harness und Interaktionsentwürfe ersetzen weder den Katalog aus #280 noch die gemeinsame Koordination. |

Die Konfliktzahlen beruhen auf getrennten Aufrufen von `git merge-tree --write-tree --name-only --no-messages` mit `0027580be` und dem jeweiligen Quellstand. Sie lassen sich nicht addieren. Die drei B-Proben sind mit dem vollständigen Commit von #289 und `node .scratch/architecture/research/plugin-app-core/pruefen.cjs --candidate=<Commit>` reproduzierbar.

Beim späteren Zusammenführen mit #289 die explizite Zustimmung zu Agentenvorschlägen aus 24 zusammen mit dem isolierten Aufruf in den dortigen Einstieg `src/main/ipc/plugins/studio-assistants/ideation.ts` übernehmen. Mit abgeschalteten Assistenten müssen die lokalen Vorlagen nutzbar bleiben. Die Projektkarte öffnet bei einem fehlenden Modul keine gleichnamige Ersatzfunktion. Der derzeitige Entwurf von #289 wurde nur geprüft.

## Prüfweg im Produkt

1. Im Ribbon „Projektkarte“ wählen. „Design Studio“ und anschließend in „Nah“ dessen Ticket 19 aufrufen. Beide verwenden den expliziten Schlüssel `studio:assignTarget`.
2. „Im Studio öffnen“ und „Zurück zur Projektkarte“ wählen. Auswahl, Ansicht und Fokus bleiben erhalten. Auf einer Aufgabe ohne Verknüpfung erscheint ein Hinweis. Der Lesepfad erzeugt keine neue Definition.
3. In der Liste per Tastatur wählen und zur Karte zurückkehren. Bei einer tiefen Auswahl wird die Nahansicht angezeigt. Die Einstellungen für Liste, Übersicht und Zeitgrenze werden je Projekt im Profil gespeichert.
4. Eine Idee im Projektordner ändern. Der vorhandene Wächter meldet die Änderung. Im Testprojekt wechselte die Überschrift ohne erneutes Öffnen und bei unveränderter Auswahl.

Die Zeitgrenze gilt für beendete Sessions mit bekannter Aktivitätszeit. Abgeschlossene Tickets ohne verlässliche Abschlusszeit bleiben zusammengefasst. Die Karte liest lokale PR-Dateien und kennzeichnet unbekannte Abrufzeiten. Ältere Terminal-Sessions ohne Anbieterkennung folgen der bisherigen Claude-Vorgabe. Unbekannte Agentennamen bleiben leer. Die Karte hat keinen eigenen Netzwerkabruf.

## Prüfnachweise

Projektkarte 02–05 und Studio 14 stehen zur Prüfung. Damit sind 18 von 48 Studio-Aufträgen in der Prüfspalte. Bei 38 sind zwei der drei Kriterien belegt. Der gemeinsame Prüfweg über den Katalog wartet auf 33.

- Die [CI für e7740eee5](https://github.com/MichaelKayos/Minimap/actions/runs/50875348521) bestand einschließlich Linux-E2E, Coverage und fallow. Unter Windows bestanden die beiden Journeys für Projektkarte und anpassbare Leiste.
- Im lokalen Gesamtcheck bestanden 23.600 Tests, 60 wurden übersprungen. Der Lauf scheiterte an den Regeln `components/no-switch` und `e2e/named-selectors`. Nach der Korrektur bestanden Lint, Build, Budget (933.598 von 962.060 Bytes) und `npm run quality:change -- --base 0027580be` mit ergänzter Coverage.
- Bei 500 Layoutberechnungen für 24 Features und 150 Sessions lagen der Median bei 0,13 ms und das 95. Perzentil bei 0,23 ms. Die Messung schließt die Darstellung im Browser aus.
- In der laufenden App wurden Auswahl, Rückkehr, Fokus und Aktualisierung geprüft. Ein manueller Test mit NVDA oder VoiceOver steht aus.

[Auswahl](../issues/assets/14-projektkarte-1.png) · [Schmale Karte](../issues/assets/14-projektkarte-2.png) · [Liste](../issues/assets/14-projektkarte-3.png)
