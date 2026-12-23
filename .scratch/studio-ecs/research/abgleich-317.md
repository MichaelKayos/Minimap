# Abgleich nach #292

Basis `a389db1d1` auf main. 29 von 65 Aufgaben stehen in der Prüfspalte. Von den übrigen 36 haben 05, 07 und 38 bereits einzelne bestätigte Kriterien. Kein ursprünglicher Auftrag ist ohne offenen Vorgänger automatisch abholbar. [66](../issues/66-spurvergleich.md) ist eine neue, manuell begonnene Teilaufgabe zu 59. Die automatische Abholung wartet auch hier auf die Abnahme von 60.

## Prüfung der 21 fremden PRs

Verglichen wurden die geänderten Pfade seit der jeweiligen gemeinsamen Basis, die Ticketverweise und die Grenzen der vorhandenen Wiedergabe. Keine direkte Überschneidung mit den Produkt- und Testdateien von 66. Die folgenden Stände sind Momentaufnahmen.

- #280 (`e26f29cb`) enthält agenten-zugriff/07 und /14–16 für 33 und 35. #79 (`77c27974`) enthält whiteboard-canvas/27–28 für 25. Alle sechs Dateien fehlen auf main. Die offenen PRs bleiben getrennt.
- #72 und #163 ändern keine Dateien unter src. Ein gemeinsamer Dienst und produktive Abnahmekopien lassen sich daraus nicht übernehmen. #305 und #297 ändern beim Abgleich jeweils nur den PR-Datensatz. Sie lösen weder die Ereignisprüfung noch die Workflow-Aufträge.
- #315 (`30b9f7f5`) berührt Studio-Werkzeuge und Anbieter, #277 (`2ab58b3e`) den App-Rahmen. Bei 19, 30, 35 und 40 erneut prüfen. #109, #115 und #60 liefern keine fehlenden Studio-Verträge.
- #298, #285, #284, #279, #278, #267, #165, #162, #110 und #61 ändern keine Produktdateien unter src. Keiner der 21 PRs ändert die Ticketdateien testarchitektur/95, erweiterungen/51 oder workflows/21 und /26.

## Externe Vorgänger

- fehlt · agenten-zugriff/07, agenten-zugriff/14, agenten-zugriff/15, agenten-zugriff/16, whiteboard-canvas/27, whiteboard-canvas/28
- offen · erweiterungen/51, testarchitektur/95, workflows/21, workflows/26
- Prüfung · always-on-agents/23, always-on-agents/24, always-on-agents/27, erweiterungen/26, erweiterungen/35, erweiterungen/50, workflows/29, workflows/30, workflows/31, workflows/32

## Alle ursprünglichen Restaufträge

Nummern ohne Bereich gehören zu studio-ecs. Die Spalte enthält die direkten Vorgänger einschließlich noch ausstehender Abnahmen.

| Auftrag | Vorgänger | Nächster Schritt |
| --- | --- | --- |
| [05](../issues/05-ereignisse.md) | 03, testarchitektur/95, erweiterungen/51 | Lesesicht vorhanden. Lücke und Doppellieferung mit 95 absichern, Rechte aus 51 nachweisen. |
| [07](../issues/07-watcher.md) | 05, 06 | Verbraucher sichtbar. Abmeldungen und Timer nach 05 bilanzieren. |
| [15](../issues/15-inventar.md) | 06, 07, 09 | Verzeichnis aus Registrierungen und Laufzeiten auf Vollständigkeit prüfen. |
| [18](../issues/18-workflow-ausloeser.md) | 05, 17 | Ereignisauslöser nach 05 einmalig an bestehende Engine übergeben. |
| [19](../issues/19-workflow-akteure.md) | 17, 18, workflows/21 | Inbox und gemeinsame Agenten aus workflows/21 übernehmen. |
| [20](../issues/20-workflow-dienste.md) | 17, 18 | Dienstbindungen nach Triggervertrag typisieren. |
| [21](../issues/21-workflow-steuerung.md) | 08, 19, 20 | Steuerung auf Akteure und Dienste aufsetzen. |
| [22](../issues/22-workflow-monitor.md) | 12, 13, 21 | Monitor auf beobachtete Steuerungsereignisse stützen. |
| [23](../issues/23-workflow-austausch.md) | 17, 20, workflows/29, workflows/30, workflows/31, workflows/32 | Skill-Ausgabe aus workflows/29–32 nutzen, keinen zweiten Export bauen. |
| [25](../issues/25-whiteboard.md) | 01, 13, 24, whiteboard-canvas/27, whiteboard-canvas/28 | Bezüge und Auswahl aus #79 nach Integration anbinden. |
| [26](../issues/26-team.md) | 04, 19, 24, 25, workflows/26 | Lokale Vorschläge und Konfliktprüfung möglich. Teamübergabe wartet auf Koordinationsdienst. |
| [27](../issues/27-rekonstruktion.md) | 03, 11, 15, 24 | Drei bekannte Quellen ersetzen kein Inventar. Erst 15, dann Bestandsaufnahme. |
| [28](../issues/28-dokumentation.md) | 05, 13, 27 | Stand über Neustart und Release hinweg vergleichen, Ansicht und Export gemeinsam ableiten. |
| [29](../issues/29-abnahme.md) | 04, 24, 25, 28 | Produktive Abnahmekopie abwarten, nur Anbindung planen. |
| [30](../issues/30-autopilot.md) | 19, 29, always-on-agents/23, always-on-agents/24, always-on-agents/27 | Abnahme und Zuständigkeit vor automatischem Start prüfen. |
| [31](../issues/31-nachweise.md) | 22, 29 | Lauf aus 22 mit Abnahmekopie verbinden. |
| [32](../issues/32-review-uebersicht.md) | 14, 30, 31 | Übersicht aus Aufträgen und Belegen ableiten. |
| [33](../issues/33-operationskatalog.md) | 02, 04, 08, agenten-zugriff/07, agenten-zugriff/14 | Identität und Operationskatalog aus #280 einbinden. |
| [34](../issues/34-extensions.md) | 33, erweiterungen/26, erweiterungen/35, testarchitektur/95, erweiterungen/51 | Leserecht von Ausführung trennen, Entzug prüfen. |
| [35](../issues/35-cli-mcp.md) | 33, agenten-zugriff/15, agenten-zugriff/16 | CLI und MCP auf dieselben Operationen und Aufrufer begrenzen. |
| [38](../issues/38-eintraege.md) | 33, 37 | Schemaformulare vorhanden. Fremde Schreibwege erst über 33. |
| [40](../issues/40-einstieg.md) | 24, 38, 39 | Geführten Einstieg mit Eintragseditor verbinden. |
| [41](../issues/41-auftrag.md) | 29, 30, 31, 40 | Anforderungen, Abnahmekopie und Nachweis gemeinsam übergeben. |
| [42](../issues/42-paritaet.md) | 34, 35, 38, 39, 41 | Zugänge anhand desselben Auftrags vergleichen. |
| [43](../issues/43-pakete.md) | 12, 23, 34, 39 | Austausch und Rechte vor Paketexport festlegen. |
| [44](../issues/44-updates.md) | 43 | Aktualisierung und Rücknahme an Paketversion binden. |
| [45](../issues/45-vertrauen.md) | 43, erweiterungen/50 | Persönliche Vertrauensentscheidung nach Paketprüfung. |
| [46](../issues/46-marktplatz.md) | 44, 45 | Veröffentlichung erst mit Update- und Vertrauensweg. |
| [47](../issues/47-migration.md) | 12, 15, 16, 42 | Migration erst nach Bestandsaufnahme und Parität. |
| [48](../issues/48-gesamtabnahme.md) | 26, 32, 41, 42, 44, 47 | Persönliche Gesamtabnahme einschließlich Teamübergabe. |
| [57](../issues/57-freigabeplan.md) | 05, 52, 56, erweiterungen/51 | Keine freie Tabellenaktivierung vor Rechte- und Ereignisprüfung. |
| [59](../issues/59-beleg-gueltigkeit.md) | 28, 58 | 66 liefert eine lokale Gegenprobe. Für dauerhafte Gültigkeit weiterhin 28 und 58. |
| [61](../issues/61-pruefauftrag.md) | 41, 58, 60 | Prüfauftrag braucht maschinenlesbare Anforderungen aus 41. |
| [62](../issues/62-entscheidungszugang.md) | 33, 34, 35, 51, 60 | Gemeinsamen Katalog und beide Adapter für Entscheidungen nutzen. |
| [63](../issues/63-paketvertrag.md) | 43, 54, 60 | Regeltransport in den Paketvertrag aus 43 aufnehmen. |
| [65](../issues/65-deklarative-abnahme.md) | 57, 59, 61, 62, 63, 64 | Deklarative Systeme separat persönlich abnehmen. |
