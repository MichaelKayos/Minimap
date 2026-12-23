# Bedienkonzept · Entscheidungen / Decisions

## Einstieg und Rückkehr

Der Ribbon zählt in dieser Umgebung alle offenen Entscheidungen, unabhängig von der Anzahl Sessions. „Später“ klappt ein, die Frage zählt weiter. Informationsseiten, abgelaufene Fragen und bereits abgegebene Antworten zählen nicht. „Zustellung ausstehend“ hat eine eigene Anzeige. Der Sessionstatus „braucht dich“ bleibt erhalten, solange mindestens ein Grund besteht. Die übrigen drei Sessionstatus folgen den bestehenden Regeln.

Im nativen Chat ist der [Inhalt im Verlauf](chatverlauf.md) der primäre Einstieg. Der Composer bleibt erreichbar. Der Terminal-Reiter „Entscheidung“ zeigt bei mehreren Fragen zuerst die kompakte Auswahl. Eine neue Seite kommt nie von selbst in den Vordergrund: Bei einer Terminal-Session bleibt die App im Terminal ([Q97](entscheidungen.md)); die Frage ist über den Eintrag im Sessionkopf und den Zähler „Entscheidungen · n offen“ erreichbar. Nie den Betriebssystemfokus stehlen. Der Wechsel zurück zum Terminal erhält den Entwurf. Die Kommunikationsleiste benutzt denselben Sessionkanal. Bei fehlendem Schreibrecht zeigt sie den Grund.

## Geführte Ansicht, Quiz und Berichte

„Entscheidungen“ zeigt zuerst offene Aufträge. Unter „Lernen und prüfen“ stehen Quiz und Berichte als eigene Listeneinträge. Sie sind nach Titel, Session und Typ auffindbar. Die native Karte und der Terminal-Reiter tragen „Quiz“ oder „Bericht“. Der normale Verlauf bleibt erreichbar. Die Komponentenbibliothek steht weiterhin am Ende der Liste.

Beim Grilling lässt „Pausieren“ den gesamten Entwurf in der Session. „Überspringen“ markiert nur die aktuelle Frage zur späteren Klärung. Jeder Schritt trägt einen Namen. Bei variabler Länge zeigt die App nur bekannte Schritte und die Anzahl beantworteter Fragen. Im Quiz mit festem Umfang darf sie „2 von 4“ anzeigen. Fehler erscheinen an der Eingabe. Bei der Auswahl bleiben Fokus und Leseposition erhalten. Erst der ausdrückliche Schrittwechsel führt zur nächsten Überschrift.

Im Bericht stehen auf breiten Flächen Befundliste und Beleg nebeneinander. In der schmalen Kachel wird der aktive Beleg unter der Auswahl sichtbar. Die Tastatur erreicht Quelle, Anmerkung und Übernahme in derselben Reihenfolge. Eine reine Informationsseite fordert keine Antwort an. [Fachregeln und Prüfszenarien](fuehrung.md).

## Direktlink in der Terminal-Session

Wenn der Agent den Verweis ausgeben kann, steht im Terminal ein unterstrichener Link mit dem Titel der Interaktion. Der Klick wechselt in derselben Session zur Seite oder nach dem Abschluss zur Antwort. Der Sessionkopf bleibt der zweite Einstieg, auch wenn der Provider den Verweis nicht anzeigt.

Für die Umsetzung den [Terminal-Linkhandler](../../../src/renderer/src/composables/use-terminal-links.ts) und die [Zielprüfung](../../../src/renderer/src/terminal/terminal-links.ts) um einen internen Zieltyp ergänzen. Ein vom Controller ausgegebener Verweis enthält keine Zugangsdaten. Die App prüft Umgebung, Session und Interaktions-ID beim Öffnen. Keine Weiterleitung an den Systembrowser, keine Eingabe in das Terminal und keine Aktion allein durch die Ausgabe des Links. Mit echter Provider-Ausgabe prüfen, ob OSC 8 oder ein eigener xterm-Linkanbieter für sichtbare Verweise nötig ist.

## Übersicht und Rahmen

Eine Session behält ihren Typ. Die Agenten-Session zeigt die Entscheidung direkt im Gespräch. Die Großansicht ist optional. In der Terminal-Session wechselt der Link zwischen Terminal und Entscheidung. Bei reinen Informationsseiten heißt der Reiter „Übersicht“. Der Sessionkopf bleibt erhalten. Der Sessionname im Bereich „Entscheidungen“ führt zur Quelle. Die native Frage ohne HTML bleibt im Gespräch und zählt nicht als Interaktionsseite.

Im Bereich „Entscheidungen“ sehen Nutzer, welche Antworten noch ausstehen. Agenten verwenden interaktive Komponenten für Fragen, Vergleiche und Erklärungen. Eine Vorlage kann mehrere Komponenten kombinieren. „Komponenten“ (englisch „Components“) steht deshalb als dezente Schaltfläche ganz unten im Sidepanel, nach allen Listeneinträgen. Die Kopfzeile bleibt frei davon.

An jeder Grilling-Frage öffnet „Kommentar“ ein Eingabefeld direkt an der Frage. „Fertig“ und Escape klappen den lokalen Entwurf zur bearbeitbaren Textvorschau ein. Erst der Versand der Runde übermittelt die Anmerkung.

Das Sidepanel zeigt Interaktionen ausschließlich als Liste. Sie durchsucht Titel und Session, filtert nach Status, Zeitraum und Session und zeigt angeheftete Einträge zuerst. Eine leere Suche bietet das Zurücksetzen der Filter an. Auf schmalen Flächen wechselt die Liste zur vorgeschalteten Ansicht mit Zurück-Aktion. Der Inhalt passt sich der Kachelbreite an.

Titel, Herkunft, Statuswort und Version stehen im App-Kopf. Hauptbereich maximieren, Fokusmodus und eigenes Fenster sind getrennte Aktionen. Im Fokusmodus bleiben Zurück, Herkunft, Versand und Rechte sichtbar. Beim Andocken bleibt ein Besitzer. Ein zweites Fenster darf keine zweite Entscheidung erzeugen.

Der Fuß zeigt nur passende Aktionen. Blockierende Fragen bieten Später, Ablehnen, eigene Antwort, Vorschau und genau eine Hauptaktion. Ein Informationsbericht braucht keinen Senden-Knopf. Der Agent darf Text und Aktionstyp vorschlagen. Freigaben für weitere Rechte erscheinen ausschließlich in einem gesonderten App-Dialog.

## Prüfen und überarbeiten

Vergleiche unterstützen horizontalen und vertikalen Aufbau, Größenverschiebung, synchrones Scrollen, Ausblenden und Markieren von Änderungen. Feedback legt einen von der App kontrollierten Marker mit Versionsbezug über die Seite. Nach einem Update bleibt ein nicht mehr zuordenbarer Marker im Verlauf. Das System verschiebt ihn nicht stillschweigend auf ein anderes Element.

Die Antwortvorschau zeigt Adressat, menschenlesbare Zusammenfassung und auf Wunsch die technischen Daten. Bei eigener Antwort ersetzt der Text die strukturierte Auswahl. Nach Versand steht „Gespeichert“ bis zur Zustellbestätigung. Bei Korrektur sind ursprüngliche Entscheidung und Folgen sichtbar. Bei Versionskonflikt beide Stände zeigen und neu bestätigen lassen. Wiederherstellung aus dem Verlauf erzeugt eine neue Fassung.

## Bedienung ohne Maus

Vorgesehen sind Ziffern für sichtbare Optionen, Strg+Enter bzw. Cmd+Enter für die Hauptaktion und Escape zunächst für den obersten Dialog, danach für Fokusmodus oder Zurückstellen. Globale Aktionen für nächste offene Frage und Fokusmodus in das bestehende Kürzelsystem einordnen. Belegung dort auf Konflikte prüfen. Keine Übernahme von Tastendrücken aus Textfeldern, während der Eingabekomposition oder bei belegten Gastaktionen. Fokus nach Dialogschluss zum Auslöser, bei neuem Schritt auf die Überschrift setzen. Statusmeldungen vorlesen lassen.

## Gemeinsame Prüfung

Im [Clickdummy](../prototype/auswahlseiten/index.html) prüfen, ob der Unterschied zwischen lokaler Auswahl, Versand und Übernahme ins Projekt verständlich ist. Zweiter Prüfpunkt ist der Wechsel zwischen Session und Übersicht bei mehreren offenen Fragen. Dritter Prüfpunkt ist, ob der App-Rahmen auch neben frei gestalteten Vorschauen als vertrauenswürdige Bedienung erkennbar bleibt.
