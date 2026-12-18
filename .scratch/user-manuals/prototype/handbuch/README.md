# Clickdummy zum Handbuch

Mit `npm run clickdummy -- user-manuals/handbuch` starten. Für eine einzelne
offline lesbare Datei `npm run clickdummy:build -- user-manuals/handbuch`
ausführen und [dist/clickdummy.html](dist/clickdummy.html) öffnen.

## Ausprobieren

1. Im Tutorial „Dein erstes Ticket“ rechts einen Abschnitt auswählen. Unter 786 px Lesebereich öffnet das Listensymbol die Gliederung.
2. Links nach „Ticket“ suchen. Ein Treffer öffnet den Artikel. Mit den Pfeilen oder Enter und Umschalt+Enter im Suchfeld die Fundstellen wechseln. Mit dem Kreuz die Suche leeren.
3. Am Ende des Tutorials „Ein Ticket verschieben“ öffnen. Das GIF zeigt eine vor der Triage gesperrte Spalte. Die Checkliste am Ende führt zum englischen Artikel.
4. Über Zurück zu den Sessions wechseln. Einen Statusfilter wählen, das Fragezeichen neben Sessions öffnen und zurückgehen. Der Filter bleibt gesetzt. Auch im Feature Backlog und im Board „Anmeldung“ gibt es kontextsensitive Hilfe.
5. Unten im Ribbon über den Einstellungen das Handbuch öffnen. Im schmalen Fenster öffnet die Lupe die Artikelsuche.

## Direkteinstiege

- [Start](dist/clickdummy.html#start) und [Tutorial](dist/clickdummy.html#artikel)
- [Treffer](dist/clickdummy.html#suche) und [leere Suche](dist/clickdummy.html#suche&leer)
- [Englischer Ersatz](dist/clickdummy.html#fallback) und [englische Oberfläche](dist/clickdummy.html#artikel&lang=en)
- [Arbeitsbereich](dist/clickdummy.html#app) und [lange Liste mit wiederholten Anleitungen](dist/clickdummy.html#start&last)

## Umfang

Die Werkbank lädt das echte App-Fenster, RibbonButton, AppIcon, Markdown-Renderer
und Lesestile mit den Beispieldaten von Nordlicht. Bildschirmfoto und GIF stammen
aus diesem Beispielprojekt. Die Abbildungen bleiben in beiden Sprachen deutsch.

Handbuch, Artikel, Manifest und Texte liegen nur im Prototyp. Die Werkbank simuliert
den Verlaufseintrag über die Knöpfe in der Titelzeile und hält den Arbeitsbereich
im Hintergrund offen. Alle Artikelwechsel gehören zu einem Besuch. Es gibt keine
Änderungen an der App, keinen produktiven Manifestprüfer und keine echten Sessions.
Die Suche arbeitet mit zusammenhängenden Textstellen und ohne Wortstammerkennung.
