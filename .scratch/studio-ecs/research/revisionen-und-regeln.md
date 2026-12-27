# Revisionen, Regelentwürfe und Wiedergabe

22. Dezember 2026 · [Zielarchitektur](../../../docs/adr/0041-deklarative-entscheidungen.md) · [Plan 49–65](../specs/autopilot.md#deklarative-systeme)

## Prüfweg im Studio

1. **Produktmodell → Bibliothek → Ziel zuordnen → Was wäre betroffen?** Die Regel verweist auf die Verwendung an einer Markierung und den Prüffall. Erst „Quellen prüfen“ ergänzt die tatsächlich gefundenen Belege. Ein fehlender Beleg bleibt in der Quellenansicht als Lücke sichtbar. Der Testquelltext ist kein Beweis für einen erfolgreichen Lauf.
2. **Regeln → Kopie anlegen.** Mindestabstand 32 eintragen. Im Abschnitt „Wie kommt die Entscheidung zustande?“ die beiden Treffer 95 und 64 mit Schlüssel prüfen. In der Abstandskopie gewinnt „Mehrdeutig“. Die Eingabe 101 ist unzulässig und darf keine neue Entscheidung auslösen.
3. **Entscheidung wiederholen.** Die Prüfspur festhalten. Den Text für eine spätere Prüfung kopieren. Die Punktwerte im Formular ändern und die gespeicherten Eingaben prüfen. Das Ergebnis bezieht sich auf den aufgezeichneten Stand. Eine abweichende Erwartung führt zu einem Widerspruch. Bei unbekannter Operatorversion fehlt die Voraussetzung zur Wiederholung.
4. **Reihenfolge und Bedingungen erproben → Tabellenkopie anlegen.** Die zweite Zeile „Zugeordnet“ wählen, den Vergleich für den Abstand von ≥ auf < ändern und mit „Nach unten“ verschieben. Bei 95 und 64 und Mindestabstand 32 treffen nun beide Bedingungen zu. Je nach Priorität gewinnt „Zugeordnet“ oder „Mehrdeutig“. „Rückgängig“ stellt die vorherige Reihenfolge wieder her.

   **Eigene Werte vergleichen.** „Nur ein Treffer“ wählen und 40 Punkte eintragen. Erklärung und Tabellenentwurf verwenden dieselbe Eingabe. In der Erklärung den Wert ändern und das Ergebnis im Entwurf prüfen. Nach dem Speichern das Modell schließen und neu öffnen. Die gespeicherten Bedingungen bleiben erhalten. Die Testwerte starten wieder bei 95 und 64.
5. „Graph anzeigen“ wählen und einen Knoten verschieben. Die Position allein ändert keine fachliche Revision. Die Reihenfolge über die Schaltflächen ändern, speichern und erneut öffnen. Die Kanten bilden die Prüfungsreihenfolge ab. Der letzte Ausgang bleibt der Rückfall. Die lokale Aktivierung der Abstandskopie übernimmt keine frei bearbeiteten Bedingungen.

![Prüfungsreihenfolge eines gespeicherten Entwurfs](../issues/assets/56-regelentwurf-1.png)

![Lokale Wiederholung mit dem aufgezeichneten Ergebnis](../issues/assets/60-deterministische-wiedergabe-1.png)

![Verwendungen und ausdrücklich abgerufene Quellen](../issues/assets/58-wirkungsgraph-1.png)

## Was die Umsetzung garantiert

### 54 · Projektspeicher

[Der Leser](../../../src/shared/studio/product-definitions.ts) akzeptiert bisherige Dokumente. Nur Speichern mit passender Ausgangsfassung schreibt die neue Hülle `format: 2` innerhalb der bestehenden Revisionsablage. Jede Definition besitzt Kennung, Art, Version und Wert. Der Leser bildet eine Sicht nach Kennung und eine Arbeitsansicht für die bisherigen Editoren. Objekte und Einträge behalten ihre UUIDs. Gruppen erhalten projektlokale Kennungen, die nach der Migration auch für inhaltlich identische Gruppen getrennt erhalten bleiben.

Nicht unterstützte Zeilen bleiben in der Ablage und werden nicht als ausführbare Definitionen an die Oberfläche geliefert. Defekte Verweise sperren ihre abhängigen Zeilen. Eine mehrdeutige Adresse in der äußeren Hülle ist ein Dokumentfehler. Ein Konflikt überschreibt die vorhandene Fassung nicht. Ein älterer Client ohne Gruppenkennungen kann zwei identische Kopien vor der ersten Migration nur über die Reihenfolge unterscheiden.

### 55 und 56 · Vertrag und Entwurf

[Der Operatorenkatalog](../../../src/shared/studio/decision-operators.ts) benennt Version, Kontrolltypen und zulässige Vergleiche. [Der Fachvertrag](../../../src/shared/studio/marking-contract.ts) gibt die Auflösung und Wertebereiche vor. Die Eingaben der Erklärung und der Simulation verwenden dieselben Grenzen. Der Entwurf gehört als `local:decisionDraft` zum Projekt. Die aktive Auswahl bleibt die ausdrücklich bestätigte Abstandskopie `local:assignTarget` im lokalen Profil. Beide werden getrennt validiert.

### 58 · Wirkungsanalyse

[Der Index](../../../src/shared/studio/impact-index.ts) verfolgt gerichtete Abhängigkeiten rückwärts. Die beidseitigen Navigationslinks der Bibliothek würden dagegen auch unbeteiligte Nachbarn liefern. Jeder freigegebene Beitrag ersetzt nur seine eigenen Kanten. Ergebnisse werden je Kennung einmal geliefert, fehlende oder mehrdeutige Zieladressen werden als Lücken geführt. Das Projekt und die Lesesicht begrenzen die Auswahl. Die Quellenprüfung ist ein separater Beitrag und überträgt keine Dateiinhalte an den Index.

Die Liste beschreibt **potenziell betroffene Verwendungen**. Sie beweist weder einen Fehler noch einen erneuten Testlauf. Entwertung dauerhaft gespeicherter Prüfergebnisse ist Gegenstand von 59.

### 60 · Prüfspur

[Die Aufzeichnung](../../../src/shared/studio/marking-replay.ts) enthält die wirksame Tabelle, Operatorversion, zwei Punktwerte beziehungsweise ein ausdrückliches null, Schlüsselstatus, gewinnende Zeile und Ergebnis. Die Wiedergabe prüft die Daten erneut und ruft ausschließlich den gemeinsamen Auswerter auf. Der Test startet dafür zwei frische Node-Prozesse. Die Spur bestätigt Konsistenz, keine Echtheit. Sie darf nur als lokaler Prüfgegenstand verwendet werden. Die App legt kein fortlaufendes Archiv an. Ohne manuelles Kopieren endet die Spur mit dem Schließen der Ansicht.

### 64 · Änderungskosten

Die zweite [Testentscheidung zur Aktualität eines Nachweises](../../../tests/unit/shared/studio/decision-reuse.test.ts) verwendet ein bereits berechnetes Alter und einen Wahrheitswert. Eine zusätzliche vorrangige Zeile unterscheidet einen unvollständigen Nachweis von einem aktuellen. Der Versuch ändert für diese Zeile **eine Testdatei, null Dateien am Auswerter, null an der Darstellung und null fachfremde Produktmodule**. Das ist eine Messung am Testmodell. Eine zweite ausgelieferte Oberfläche ist damit nicht erprobt.

[Die Architekturprüfung](../../../tests/lint/entscheidungen.test.ts) erkennt direkte Zugriffe auf Uhr, Zufall und externe Infrastruktur sowie einen getrennten Entscheidungspfad. Die Mutationsproben laufen nur gegen Quelltext im Test. Die Prüfung schützt vor unbeabsichtigter Kopplung, sie ist keine Sandbox für fremden Code.

## Noch offen

Die sechs Umsetzungsaufträge 54, 55, 56, 58, 60 und 64 stehen zur Abnahme. Die folgende Reihenfolge nennt offene Produktvoraussetzungen.

- 57 setzt vor produktiver Aktivierung eines freien Entwurfs die Rechteprüfung aus erweiterungen/51 und den abgesicherten Ereignispfad 05 voraus.
- 59 wartet auf die dauerhafte Herkunftsprüfung 28. Die erste Begrenzung auf drei Referenzdateien bleibt bestehen.
- 61, 62 und 63 benötigen die bestehenden Übergabe-, Zugangs- und Paketverträge. Keine automatische Übergabe oder Veröffentlichung.
- 65 bleibt eine persönliche Abnahme der gesamten Serie.

## Prüfung der Integration

Der [Produktstand 68bf09d3b](https://github.com/MichaelKayos/Minimap/actions/runs/51003981454) bestand die vollständige Draft-CI mit 24.394 bestandenen und 30 übersprungenen Tests in 2.553 Dateien, allen acht Entfernungsproben und drei Linux-Electron-Gruppen. Keine Funktion lag über einer Qualitätsschwelle. Im Windows-Nachlauf bestanden die elf gezielten Electron-Fälle für Projektkarte und Studio. In einem separaten Profil wurde die geänderte Reihenfolge gespeichert und erneut geöffnet. Die Wiederholung lieferte dieselbe Trefferzeile. Die Wirkungsanalyse zeigte nach der Quellenprüfung vier statt zwei Einträge. Keine Session war mit dem Live-Profil verbunden.

| Vorlauf | Befund und Korrektur |
| --- | --- |
| Lokaler Gesamtcheck | TS2345 in marking-rule.ts und Aufrufern durch einen zu breiten Rückgabetyp. Der Auswerter gibt die Ablehnung explizit zurück. 24.345 Tests bestanden, 60 übersprungen, acht Fehler in vier Dateien während der Zusammenführung. Zwei Zeitlimits betrafen die Werkbank und den Workflow-Monitor. Zwei Tests der Wirkungsanalyse und vier Tests des PR-Formats trafen auf wechselnde Arbeitsstände. Alle 40 Tests der vier Dateien und des Produktmodells bestanden im Nachlauf. Der Schnellcheck bestand mit 23.306 Tests. |
| [c48ecec77](https://github.com/MichaelKayos/Minimap/actions/runs/51000563285) | Die statische Prüfung meldete den ungenutzten Typ ImpactRole und die implizite Weitergabe der Store-Aktion stop. Der Typ ist intern und die Seitenleiste gibt nur die benötigten Felder weiter. |
| [3000de283](https://github.com/MichaelKayos/Minimap/actions/runs/51001121148) | Die Qualitätsprüfung meldete zehn Funktionen und Vorlagen. Die Änderungen trennen Formularfelder, Validierung, Speichervorbereitung und Traversierung. Eine Testprobe wechselt den Operandentyp und die Schwelle. |
| [8c18b20ef](https://github.com/MichaelKayos/Minimap/actions/runs/51003252959) | TS2322 in product-model.ts. Beim Abbruch gibt der Speichervorgang nur den geschlossenen Ablehnungsgrund weiter. |

Die Teilmessung der überarbeiteten Module bestand mit 71 Tests, erreichte allein aber nicht die globalen Schwellen für shared und main/ports. Das lokale Änderungsaudit verwendete die zusammengeführten Abdeckungen. Der Vergleich gegen den früheren PR-Stand enthielt auch die zwischenzeitliche Umstellung der PR-Notizen aus #307. Gegen den gemeinsamen Hauptzweig b7cf33133 bestand das Audit. Die beiden lokalen Warnungen zur geschätzten beziehungsweise unvollständigen Abdeckung in PrList.vue gehören zur PR-Ansicht. Maßgeblich für die vollständige Messung ist die grüne CI am selben Produktstand.
