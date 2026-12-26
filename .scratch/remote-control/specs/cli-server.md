# Remote Control per CLI

Entwurf vom 26.12.2026 auf [#372](https://github.com/MichaelKayos/Minimap/pull/372). Ein lokaler Rechner stellt ausgewählte Projekte bereit. Die Arbeit findet im verbundenen Client statt. Der Server benötigt zum Starten, Koppeln, Arbeiten und Beenden keine Bedienung der Desktop-App.

## Vom Terminal zum ersten Auftrag

Vorgeschlagene Syntax für die installierte Anwendung, noch nicht ausführbar.

~~~sh
minimap remote serve --project ./Minimap --project ./Website
~~~

1. **A1 · Start.** Der Befehl läuft im Vordergrund. Er prüft die angegebenen Projektordner und meldet erst nach erfolgreichem Start die lokale Netzwerkadresse, die freigegebenen Projektnamen und „Bereit“. Bei fehlendem Projekt, ungültigem Pfad, belegtem Port oder bereits genutztem Profil endet er mit verständlichem Fehler und Exitcode ungleich null. Keine stillschweigende Freigabe aller zuletzt besuchten Ordner.
2. **A2 · Verbinden.** Bereits gekoppelte Geräte des Profils verbinden sich wie bisher. Für ein neues Gerät fordert die Person am interaktiven Terminal ausdrücklich mit der Option **--pair** beim Start einen einmaligen Code an. Bestehende Ablaufzeit, Versuchslimit und Geräterecht gelten. Kein Code im normalen Startprotokoll, in Prozessargumenten oder umgeleiteten Logs. Geräte am Terminal auflisten und entkoppeln können. Entzug beendet auch den laufenden Zugriff.
3. **A3 · Arbeiten.** Auf dem Handy „Website“ wählen, eine Session mit einem freigegebenen Agenten beginnen und eine Rückfrage beantworten. Ein zweiter berechtigter Client sieht den neuen Stand. Auch nach einem Netzwechsel lässt sich die Session wiederfinden. Die letzte Trennung beendet weder den Server noch laufende Arbeit.
4. **A4 · Begrenzen.** Nur die angegebenen Projekte erscheinen. Das gilt auch für laufende Sessions, Suche, zuletzt geöffnete Ordner, Inbox, Agenten und Pull Requests. Der Server prüft jede Anfrage und jedes gestreamte Update. Fremde Projekt-IDs und Pfade außerhalb der Auswahl bleiben gesperrt. Kein Client kann den Umfang erweitern. Rechte, Vertrauensprüfung und exklusiver Schreibzugriff gelten wie am Desktop.
5. **A5 · Beenden.** Strg+C oder ein reguläres Stoppsignal sperrt neue Starts, beendet Freigabe und Abonnements und gibt Port und Profil geordnet frei. Laufende Arbeit nicht kommentarlos abbrechen. Falls eine Session den Prozess braucht, den Grund anzeigen und bis zum sicheren Ende warten. Ein erneuter Start erzeugt keine zweite Session.

## Was bereits vorhanden ist

- [CLI-Einstieg](../../../src/main/index.ts) wie beim [Autopilot](../../../docs/autopilot-cli.md) vor dem normalen Fensterstart wählen. Der erste Entwurf lässt einen fensterlosen Electron-Hauptprozess zu. Ob ein schlankerer Prozess nötig ist, sollen Messungen zeigen.
- [Freigabe](../../../src/main/remote-control/shares.ts) und [Server](../../../src/main/app/remote-host.ts) wiederverwenden. Kopplung, Chat und Client bleiben kompatibel mit [Remote Control](../../../docs/remote-control.md). Kein zweites Netzwerkprotokoll.
- [Projektwechsel](../../../src/main/remote-control/projects.ts) braucht einen Weg, ein Projekt ohne Fenster als aktiv zu führen. Im CLI-Betrieb die Projektgrenze vor der Auflistung und vor jedem Zugriff anwenden. Heute können gekoppelte Geräte auch Sessions geschlossener Projekte lesen. Der vorgeschlagene engere Umfang gilt nur für den CLI-Start.
- Die Anbindung von Projekten an die Laufzeit vor der Umsetzung als Architekturentscheidung prüfen. Desktop und CLI dürfen kein Profil gleichzeitig beschreiben. Desktop-Start und gespeicherter Autostart bleiben unverändert.

## A6 · Ressourcen messen

Kein Desktopfenster, kein versteckter UI-Renderer und kein vorsorglich gestarteter Agent. Teure Projektdienste erst bei Bedarf laden. Ohne Clients und laufende Arbeit nur die für Erreichbarkeit nötigen Dienste aktiv halten. Nach dem Trennen verwaiste Abonnements entfernen. Laufende Sessions und erforderliche Statusmeldungen weiter bedienen.

| Versuch mit demselben Build und denselben Projekten | Nachweis |
| --- | --- |
| Desktop mit Freigabe und CLI einzeln starten | Zeit bis „Bereit“, Prozessbaum und Speicher der gesamten Prozessgruppe |
| Nach einer Minute Aufwärmen zehn Minuten ohne Clients | CPU-Zeit, typische und maximale Speicherbelegung, Zahl der Projektabfragen |
| Zwei Clients, ein Auftrag, zehnmal trennen und verbinden | Antwortzeit, genau ein Start, offene Verbindungen und Abonnements nach dem Trennen |
| Nach Abschluss erneut zehn Minuten Leerlauf | Keine wachsende Anzahl von Prozessen oder Abonnements, Speicher und CPU wieder nahe dem ersten Leerlauf |

Erfolgskriterium für den ersten Vergleich ist weniger Speicher im Leerlauf als bei der offenen Desktop-App mit Freigabe, ohne höhere CPU-Zeit oder zusätzliche regelmäßige Projektabfragen. Messwerte je Plattform dokumentieren. Absolute Grenzwerte erst nach der Ausgangsmessung festlegen.

## A7 · Live-Updates ohne Unterbrechung

Der Server übernimmt eine neue Version von Remote Control im laufenden Betrieb. Er stellt die Aktualisierung im Hintergrund vollständig bereit und prüft, dass die neue Fassung startbereit ist. Die bisherige Fassung bleibt für laufende Clients nutzbar. Es ist kein manueller Eingriff am Rechner nötig. Erst nach erfolgreicher Bereitstellung erhalten verbundene Geräte über die bestehende Verbindung einen kurzen Hinweis.

> Remote Control wurde aktualisiert. Bitte starte die App neu, um die neue Version zu nutzen.

Der Hinweis lässt sich schließen. Es gibt keinen Installationsdialog, keine erzwungene Aktualisierung der Seite und keinen Countdown. Die Person wählt selbst, wann sie die App neu startet. Bis dahin bleiben Eingabe, Navigation und laufende Aufträge erhalten. Ein Neustart des Clients darf keine Session beenden und keinen Auftrag erneut senden. Im Browser genügt ein bewusstes Neuladen.

Der Server teilt die bereitgestellte Version auch beim Wiederverbinden mit. Nur Clients auf einer älteren Fassung zeigen den Hinweis, höchstens einmal pro Zielversion und Gerät. Nach dem Neustart öffnet sich die aktuelle Fassung ohne erneute Kopplung. Bei fehlgeschlagener Bereitstellung bleibt die letzte funktionierende Version aktiv. Eine bloß verfügbare oder fehlgeschlagene Aktualisierung löst keine Erfolgsmeldung aus.

## Gates

- A1–A2 mit installiertem Paket aus einem Terminal und auf Linux ohne Display erproben. Zweitstart, ungültiges Projekt und abgelaufenen Code testen.
- A3–A5 mit zwei Clients und einem dritten, ausgeschlossenen Projekt prüfen. Auch direkte Abrufe und laufende Streams nach Rechteentzug testen. Neustart nach Strg+C nachweisen.
- A6 vor und nach der Umsetzung messen. Vorab offen sind die Bedienung der Geräteverwaltung im Terminal und die Lebensdauer prozessgebundener Sessions beim Stoppen.
- A7 während einer laufenden Session mit ungesendetem Text aktualisieren. Ein zweites Gerät erst danach wieder verbinden. Beide erhalten den Hinweis einmal und starten unabhängig neu. Einen fehlerhaften Updateversuch ohne Erfolgsmeldung prüfen.
- Kein Betriebssystemdienst, kein Cloud-Relay und keine Abhängigkeit vom Watcher-PR im ersten Schritt.
