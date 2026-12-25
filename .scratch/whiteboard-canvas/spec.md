---
title: "Canvas als Whiteboard"
description: "Bestehende und neue JSON-Canvas-Dateien im vertrauten Editor bearbeiten."
epic: "whiteboards"
---

# Canvas als Whiteboard

## Entscheidungen

1. Whiteboards bauen auf der bestehenden [Canvas-Spezifikation](../../docs/superpowers/specs/2026-12-04-canvas-design.md), dem [Plan](../../docs/superpowers/plans/2026-12-04-canvas.md) und [ADR 0009](../../docs/adr/0009-vue-flow-fuer-canvas.md) auf.
2. [Bibliothek](../whiteboards/spec.md) und Explorer öffnen dieselbe Datei. Eine Gruppe der Bibliothek ist keine Gruppe von Knoten.
3. Neue Whiteboards entstehen im ausgewählten Speicherbereich. Bestehende Canvas-Dateien der Umgebung bleiben am ursprünglichen Ort und sind über „Projekt“ erreichbar.
4. Der Editor wird ein visueller Arbeitsbereich mit Freihandzeichnung, Formen, Haftnotizen, Pfeilen, Farben und Rahmen. Tickets, Sessions, Markdown, Dateien und Bilder erhalten verknüpfte Vorschauen. Agenten können bei der Arbeit am Board helfen.

5. Der Agent soll Inhalte analysieren, Diagramme und Layouts vorschlagen, Tickets anlegen, Sessions starten, Projektdateien bearbeiten und das Board als visuellen Arbeitsauftrag verwenden können.
6. Die Zeichenfläche füllt den gesamten verfügbaren Arbeitsbereich ohne Innenabstand. Ihr Hintergrund reicht an Kopf- und Fußzeile sowie an die geöffneten Seitenleisten. Werkzeuge liegen darüber.
7. Links schwebt die vertikale Werkzeugleiste. Die Schnellaktionen erscheinen unmittelbar über der Auswahl. Der optionale Inspektor rechts zeigt Eigenschaften und Aktionen der Auswahl. Gespräche mit Actors laufen am unteren Rand der Zeichenfläche.
8. Zur Navigation gehören Verschieben, Zoomen, Einpassen, eine ausblendbare Minimap, benannte Ansichten, Lesezeichen, Elementsuche und eine Liste der Rahmen mit direktem Sprung.
9. Rahmen bilden verschachtelbare Arbeitsbereiche. Inhalte lassen sich gemeinsam verschieben, skalieren, ein- und ausklappen, automatisch anordnen, präsentieren und als Agentenauftrag auswählen.
10. Verbindungen können „blockiert“, „implementiert“, „gehört zu“ oder „hängt ab von“ ausdrücken. Typ, Richtung und freie Beschriftung bleiben getrennt. Normale Pfeile bleiben möglich. Der Agent kann die Beziehungen der ausgewählten Elemente auswerten.
11. Ganze Epics, Features und einzelne Tickets lassen sich visualisieren. Verknüpfte Tickets und Abhängigkeiten sind in beiden Richtungen bearbeitbar. Aus Whiteboard-Elementen können neue Backlog-Strukturen entstehen. Vor der Übernahme ins Backlog steht eine Änderungsvorschau.
12. Ein Rahmen kann mehrere Agenten-Sessions enthalten. Karten zeigen Agent, Aufgabe, Status und letzte Ausgabe. Der Inspektor bietet Eingabe und Steuerung. Aufgaben, Abhängigkeiten, Rückfragen und Ergebnisübergaben nutzen Sessions, Inbox und Workflows.
13. Die Übergabe ist je gerichteter Session-Abhängigkeit konfigurierbar. Manuell werden Ergebnis und Start einzeln ausgelöst. Halbautomatisch wartet der vorbereitete Folgeauftrag auf Freigabe. Automatische Übergaben können zusätzlich eine Bedingung oder eine Freigabe verlangen.

14. Das Mausrad zoomt ohne Zusatztaste um den Zeiger. Ziehen mit der linken Maustaste auf freier Fläche spannt im Auswahlmodus einen Rahmen auf. Leertaste und Ziehen, die mittlere Maustaste oder die Hand verschieben die Ansicht.
15. Sichtbare Anschlüsse erlauben das Verbinden direkt an der Karte. Ein Klick wählt eine Textkarte, Doppelklick oder F2 startet die Bearbeitung. Ein Doppelklick auf freie Fläche legt eine Textkarte an.
16. Der Auswahlrahmen arbeitet richtungsabhängig. Von links nach rechts werden vollständig umschlossene Karten gewählt, von rechts nach links auch berührte. Eine durchgezogene oder gestrichelte Kontur und ein Statuswort mit Anzahl zeigen die aktuelle Richtung.
17. In stark verkleinerten Epics bleiben Rahmennamen und die Anzahl der Elemente lesbar. Ein Sprung öffnet den gewählten Ausschnitt.
18. Die aktive Karte und die aktive Verbindung haben jeweils eine eigene Iconleiste. Textkarte, Haftnotiz und Form lassen sich ineinander umwandeln. Rechtsklick und „…“ öffnen das Kontextmenü. Nur eine ausdrückliche Auswahl im Menü öffnet rechts den Inspektor.
19. Hilfslinien sowie das Einrasten am Raster und an Objekten sind unabhängig einstellbar. Der Entwurf startet mit Objektfang und Hilfslinien. Alt erlaubt freies Platzieren.
20. „Form“ öffnet eine Palette. Eine Form lässt sich auf die Zeichenfläche ziehen oder auswählen und mit einem zweiten Klick platzieren.
21. Ein aktives Element hat acht quadratische Griffe. Vier verändern Höhe oder Breite, vier ziehen an den Ecken. Die runden Anschlüsse liegen außen. Im Entwurf erhält Umschalt beim Ziehen an einer Ecke das Seitenverhältnis. Bei Rahmen verändern die Griffe die Begrenzung, die separate Rahmenaktion skaliert den Inhalt mit.
22. Text steht als Markdown-Absatz oder Überschrift frei auf der Fläche. Bilder zeigen nur das Bild. Beide haben weder Kopfzeile noch Kartenrand oder Hintergrund. Auswahl und Bearbeiten dürfen vorübergehend Griffe zeigen.
23. Die linke Formpalette zeigt Grundformen, C4-Elemente, C4-Grenzen und C4-Deployment als Abschnitte einer gemeinsamen Ansicht. Die Suche filtert alle Abschnitte nach Namen und Begriffen. Die Iconleiste am Element zeigt die Typen und Formen als kompakte Liste neben dem Auslöser.
24. Projektinhalte kommen aus einer gemeinsamen durchsuchbaren Auswahl. „+ Inhalt“, das Linksymbol und die Taste I öffnen dieselbe Liste. Das Einfügen einer bestehenden Quelle erfordert keine weiteren Dialoge.
25. Mehrfachauswahlen lassen sich in der schwebenden Leiste und im Kontextmenü gruppieren und wieder auflösen. Eine solche Gruppe umfasst genau die gewählten Elemente. Sie entsteht sofort ohne Titeldialog. Der optionale Titel lässt sich später per Doppelklick oder Kontextmenü ändern oder leeren. Die Gruppe selbst hat keinen Textinhalt.
26. Rechtsklick auf freie Fläche zeigt Aktionen zum Einfügen an dieser Stelle. Ein Klick außerhalb oder Escape schließt das Menü.
27. Freier Text bleibt standardmäßig transparent und rahmenlos. Rahmenart, Rahmenfarbe und Hintergrund lassen sich unabhängig ändern und zurücksetzen.
28. Im geöffneten Board stehen Lesezeichen in der Seitenleiste und über einen eigenen Zugang in der Fußzeile. Setzen und Entfernen geben sofort Rückmeldung.
29. Ein Klick auf ein Mitglied wählt nur dieses Element. Am Titel wählt und bewegt man die ganze Gruppe. Ziehen am aktiven Auswahlrand bewegt sie ebenfalls. Die acht Griffe und „Gruppengröße“ ändern nur die Begrenzung. Positionen, Maße, Abstände und Verbindungen der Mitglieder bleiben unverändert. Auch außerhalb der verkleinerten Begrenzung bleiben die Elemente Teil der Gruppe. Rahmenstil, Rahmenfarbe und Hintergrundfarbe sind unabhängig einstellbar.
30. Beim Entfernen fragt der Editor, ob nur die Gruppe oder auch der Inhalt vom Board entfernt werden soll. „Nur Gruppe entfernen“ ist vorausgewählt. Das gilt entsprechend für Rahmen. „Gruppierung aufheben“ behält die Elemente immer.

31. Rahmen können neutral oder als Terminal, Desktop und Browser dargestellt werden. Ein Wechsel der Fensterleiste lässt den Inhalt an seinem Ort. Die Leiste ist eine visuelle Hilfe für Entwürfe. Der Editor startet keine Anwendung.
32. Oben links stehen Boardname und „Inhalt“. Die Seitenleiste führt zur Bibliothek. Auf Projektboards bündelt „…“ → „Produktstudio“ oben rechts die Arbeit am Feature. Freie Boards bleiben ohne Zuordnung nutzbar. Auswahl, Fokusboard, verknüpfte Flow-Versionen und Abnahme sind im [Studio-Beispiel](../whiteboards/prototype/bibliothek/clickdummy.html#studio) durchspielbar.

33. Der Sparkle-Button oben rechts schaltet den Chat ein und aus. Entwurf, Verlauf und ein offener Vorschlag bleiben pro Profil und Board erhalten. Die Sichtbarkeit des Detailpanels ist unabhängig. Ein Actor hört zunächst zu. Vor dem Senden zeigt der Composer Empfänger, Modus und bearbeitbaren Kontext.
34. Im [Board-Chat](../whiteboards/prototype/bibliothek/clickdummy.html#chat) erscheint ein [Vorschlag](../whiteboards/prototype/bibliothek/clickdummy.html#vorschlag) direkt bei den Bezugsobjekten. Erst die Übernahme ändert das Board. Bei [geändertem Stand](../whiteboards/prototype/bibliothek/clickdummy.html#konflikt) führt „Neu prüfen“ mit dem ursprünglichen Auftrag zurück zur Kontextwahl.

35. Der vorhandene JSON-Canvas-Lese-, Schreib- und Mergeweg bleibt maßgeblich. Technische Vorgabe für die Übergabe ist eine versionierte Erweiterung unter `metadata.minimap` für Striche und explizite Gruppen sowie `minimap` am betroffenen Knoten oder an der Kante, dort `minimap.relation` für den Beziehungstyp. Standardfelder bleiben ohne Anwendung lesbar. Keine fremden Felder überschreiben. Unbekannte Versionen schützen, Konflikte melden und Öffnen ohne Änderung schreibfrei halten.
36. Der Board-Chat funktioniert mit dem bestehenden Anbieterzugang und einem Ersatzanbieter im Test unabhängig vom Produktstudio. Pro Beitrag nur den sichtbaren, prüfbaren Umfang übergeben. Weder beim Öffnen noch beim bloßen Zeichnen einen Auftrag starten. Vorschläge vor Übernahme lokal prüfen. Änderungen an Tickets, Dateien oder Sessions verlangen jeweils eine eigene Bestätigung mit aktuellem Ausgangsstand. Verlauf, Entwürfe und Freigaben bleiben profilbezogen und gelangen nicht in eine Boardkopie.
37. Bei mehreren vollständig umschließenden Rahmen gewinnt der kleinste nach Fläche, bei Gleichstand der vorderste gemäß Zeichenreihenfolge. Für Unterrahmen muss der Elternrahmen strikt größer sein. Explizite Gruppen bleiben erhalten. Bei Bewegung jedes Objekt genau einmal berücksichtigen. Präsentation in Baumreihenfolge, Geschwister in Dokumentreihenfolge. Ansichten und Lesezeichen sind persönlich.
38. Übergaben starten manuell. Regeln bleiben lokal. Automatik ohne Einzelfreigabe erfordert eine Bestätigung beim Einrichten. Bedingungen sind Abschluss oder Abschluss mit bestandener Prüfung. Bei mehreren Eingängen müssen alle Voraussetzungen erfüllt sein. Ein manueller Eingang belässt den Start bei der Person. Nach Ablehnung ist eine erneute Freigabe erforderlich.
39. Die [Studio-Integration](specs/produktstudio.md) für gemeinsame Objekte, Flows, Actors und Abnahme wartet auf die gemeinsame Freigabe. Der freigegebene Editor verwendet keine vorläufigen Studio-IDs oder eine zweite Actor-Laufzeit. Der Composer ist in 31 unabhängig umsetzbar. Das Uhrsymbol klappt den Verlauf oberhalb der Eingabe auf und zu. Der Sparkle-Button oben rechts ist der einzige Schalter für den gesamten Chat. Es gibt keinen zweiten Ausblende-Chevron.
40. Über der Fläche stehen links Boardname und „Inhalt“. Die Seitenleiste führt zur Bibliothek. Der rechte Inspektor zeigt je nach Auswahl Inhalt, Position, Größe, Darstellung, Verbindungen und passende Aktionen. Für den Chat wird kein Panel geöffnet.

41. Freihandstriche liegen beim Zeichnen und danach über Karten, Bildern, Rahmen und Verbindungen. Außerhalb des Zeichenmodus lassen sie Klicks durch. Stift, Pinsel und Textmarker merken sich ihre Einstellungen getrennt. Die Palette zeigt den Strich mit Farbe, Dicke, Deckkraft und Spitze vorab. Der Radierer entfernt ganze Freihandstriche. Rückgängig stellt die entfernten Striche mit ihrem Stil wieder her.

42. „Exportieren …“ ist für Whiteboards über die Kachel und „…“ im Editor erreichbar. PNG und PDF enthalten den vollständigen Boardinhalt unabhängig von Zoom und Ausschnitt. Die Vorschau zeigt den Klappzustand und bietet bei Bedarf das Öffnen aller Rahmen nur für den Export an. Die PDF hat eine Seite im Seitenverhältnis des Inhalts. Private Session-Ausgaben, Chat, Vorschläge und Bedienelemente bleiben außerhalb der Datei.

## Bedienung

[Maus und Tastatur ausprobieren](../whiteboards/prototype/bibliothek/clickdummy.html#bedienung) · [Webrecherche und Abgleich mit dem Vue-Editor](research/bedienung/webrecherche.md) · [Impeccable-Review des Ausgangsstands](research/bedienung/impeccable.md)

## Bestand und Abgrenzung

Die [Bestandsprüfung auf main](specs/bestand.md) zeigt die vorhandenen Editorfunktionen und die verbleibenden Erweiterungen.

Die ursprünglichen Tickets behalten Nummer, Prüfstand und Blocker. Die folgenden Verweise bündeln die Vorarbeiten.

- [dateien/21 · Unit-Test „meldet höchstens 50 Dateien“ schwankt unter Last](../dateien/issues/21-canvas-watch-test-schwankt.md)
- [technik/49 · Rückfrage in der App statt `window.confirm` beim Verlassen einer Canvas](../technik/issues/49-rueckfrage-in-der-app-beim-verlassen-einer-canvas.md)
- [technik/122 · Vorschauen der Canvas nicht mehr in einem Ereignis](../technik/issues/122-canvas-vorschauen-nicht-in-einem-ereignis.md)
- [technik/142 · Canvas und Konfigurationsdialoge nachladen; Startzeit messen; Budget](../technik/issues/142-nachladen-startzeit-und-budget.md)
- [codebase-quality/15 · Komplexität in Explorer und Canvas senken](../codebase-quality/issues/15-komplexitaet-explorer-canvas.md)
- [codebase-quality/23 · CRAP: Komponententests für CanvasView](../codebase-quality/issues/23-crap-komponenten-canvas.md)
- [codebase-quality/58 · Canvas-Logik aus den Komponenten herausziehen und prüfen](../codebase-quality/issues/58-canvas-logik-aus-komponenten.md)
- [workflows/02 · Canvas-Bedienung gemeinsam nutzen](../workflows/issues/02-canvas-bedienung-gemeinsam-nutzen.md)
- [workflows/08 · Workflow-Modus im Canvas modellieren](../workflows/issues/08-workflow-modus-im-canvas-modellieren.md)

Die gemeinsame Bedienung wird wiederverwendet. BPMN, Ausführung und Überwachung bleiben bei Workflows.

[Abnahme und Übergabe des Epics](../whiteboards/specs/uebergabe.md)

## Tickets

- [01 · Bestehende Canvas öffnen](issues/01-bestand.md)
- [02 · Leeres Whiteboard erstellen](issues/02-erstellen.md)
- [03 · Zeichnen und strukturieren](issues/03-zeichnen.md)
- [04 · Minimap-Inhalte verknüpfen](issues/04-verknuepfungen.md)
- [05 · Mit einem Agenten am Whiteboard arbeiten](issues/05-agent.md)
- [06 · Projektaktionen aus dem Whiteboard](issues/06-projektaktionen.md)
- [07 · Zeichenfläche bis an den App-Rahmen](issues/07-zeichenflaeche.md)
- [08 · Auf großen Whiteboards navigieren](issues/08-navigation.md)
- [09 · Verschachtelte Rahmen bearbeiten](issues/09-rahmen.md)
- [10 · Rahmen präsentieren](issues/10-praesentieren.md)
- [11 · Beziehungen zwischen Karten](issues/11-beziehungen.md)
- [12 · Epics und Features visualisieren](issues/12-backlog-ansicht.md)
- [13 · Tickets und Blocker abgleichen](issues/13-backlog-abgleich.md)
- [14 · Backlog aus Karten entwerfen](issues/14-backlog-entwurf.md)
- [15 · Sessions im Rahmen bedienen](issues/15-sessionkarten.md)
- [16 · Aufgaben verteilen und Ergebnisse übergeben](issues/16-uebergaben.md)
- [17 · Übergaben je Verbindung steuern](issues/17-uebergaberegeln.md)
- [18 · Auswahl und Bearbeitung im Canvas](issues/18-bedienung.md)
- [19 · Schnellaktionen und Kontextmenü](issues/19-schnellaktionen.md)
- [20 · Formpalette und präzises Platzieren](issues/20-formpalette.md)
- [21 · Größe an acht Griffen ändern](issues/21-groesse.md)
- [22 · Freier Markdown-Text](issues/22-markdown-text.md)
- [23 · Bilder ohne Kartenrahmen](issues/23-bilder.md)
- [24 · C4-Architekturdiagramme](issues/24-c4.md)
- [25 · Projektinhalte direkt einfügen](issues/25-projektinhalte.md)
- [26 · Ausgewählte Elemente gruppieren](issues/26-gruppieren.md)
- [27 · Studio-Inhalte als gemeinsame Objekte platzieren](issues/27-studio-bezuege.md)
- [28 · Von der Auswahl zum User-Flow](issues/28-flow-auswahl.md)
- [29 · Mit einem Actor auf dem Board arbeiten](issues/29-actor-freigabe.md)
- [30 · Fixierte Flow-Schritte bis zur Abnahme verfolgen](issues/30-flow-abnahme.md)
- [31 · Board-Chat und Verlauf am Canvas](issues/31-board-chat.md)
- [32 · Freigegebene Übergaben genau einmal ausführen](issues/32-automatische-uebergabe.md)
- [33 · Terminal, Desktop und Browser als Rahmen](issues/33-fensterrahmen.md)
- [34 · Whiteboard als PNG oder PDF exportieren](issues/34-export.md)

[Abgleich mit dem Produktstudio](specs/produktstudio.md)

[Erweiterung `minimap` im Dateiformat](specs/erweiterung.md)

[Editor im Clickdummy](../whiteboards/prototype/bibliothek/clickdummy.html#editor)
