# Laufzeiten, Werkzeugfreigaben und Chat-Arbeitsbereich

## Laufzeit vor dem Start

Der Chat bezieht Anbieter, Konto, Ziel und Richtlinie weiter aus der Registrierung von [#41](https://github.com/MichaelKayos/Minimap/pull/41). Die lokale Diagnose zeigt die erkannte Version und den geprüften Umfang. Der Codex-Adapter prüft die lokal ausgegebenen App-Server-Schemata. Claude Code wird über seine CLI geprüft und angemeldet. Ein passendes Protokoll allein belegt keine Schreibrechte. Das [Abnahmeprotokoll](../../agent-providers/specs/kompatibilitaet.md) nennt die geprüften Kombinationen. Bei einem Versionswechsel die laufende Arbeit sichern und die Diagnose wiederholen.

## Werkzeuge und Projektanweisungen

Das Kontextmenü trennt aktive Fähigkeiten von lokalen Einstellungen. Die Auswahl von Projektanweisungen und Skills prüft die Fassung vor dem Senden erneut. Eine gefundene Plugin-Konfiguration belegt noch keine Ausführung.

Für einen MCP-Aufruf im freien Chat das Profil mit einzelnen Datei- und Befehlsfreigaben wählen. Zuerst Programm, Argumente und Arbeitsordner oder lokale Adresse prüfen und das Auflisten der Werkzeuge erlauben. Die Verbindung zu einem lokalen Programm startet bereits Code mit den Rechten des Benutzers. Für die Parameter kann der Agent einen Entwurf vorschlagen. Erst nach Prüfung des konkreten Aufrufs erfolgt die einmalige Ausführung. Das Ergebnis bleibt lokal, bis der Benutzer es gezielt in einen Entwurf übernimmt und sendet.

Unterstützt werden direkte lokale Programme, ausgewählte Node- und Python-Skripte sowie lokale HTTP-Endpunkte unter `/mcp`. Für entfernte oder authentifizierte Server, Paketstarter und weitere Plugins bleibt die Original-CLI zuständig. Der Chat übernimmt keine Anmeldung und verändert keine Benutzerkonfiguration.

## Vorschau mit einem Agenten prüfen

1. Im Chat die App-Vorschau öffnen und die lokale Adresse bestätigen. Bei Bedarf das angezeigte Entwicklungsskript prüfen und starten.
2. Im Prüftab den Zugriff zum Beobachten oder zum Interagieren auswählen. Eine Freigabe gilt bis zu 15 Minuten für dieses Fenster, diese Session, diesen Gast und diese lokale Herkunft. Interaktionen können Daten der Anwendung ändern. Vor der Prüfung private Inhalte schließen.
3. Das Ziel formulieren und die Prüfung ausdrücklich starten. Sie verwendet bis zu acht Leseaufträge mit dem ausgewählten Modell. Die Antwort jedes Schritts wird als strukturierter Auftrag geprüft. Freier Text aus einem gewöhnlichen Chat löst keine Seitenaktion aus.
4. Zum Vergleich zweier Zustände zwei Aufnahmen anfordern. Bei der zweiten Aufnahme erhält das Modell das vorherige Bild und den aktuellen Stand. Die Bildschirmdaten bleiben innerhalb der Prüfung und werden nicht als Bilder in den Verlauf geschrieben. Ein ausgewähltes Bild im normalen Entwurf ist eine eigene Anlage.
5. Die Anwendung prüft Erwartungen an Route oder sichtbare Elemente selbst. Nach einer Eingabe wird eine neue Erwartung benötigt. Bei ungültigen oder unterbrochenen Antworten wird angehalten. Der Benutzer kann die Freigabe jederzeit entziehen. Nach dem Wechsel in eine andere Begleitfläche oder dem Schließen ist eine neue Freigabe nötig.

Der Prüftab verwendet den vorhandenen Browser-Host, die Quellprüfung, die Ansichtsgrößen und die Prüfschritte von [Design Studio #36](https://github.com/MichaelKayos/Minimap/pull/36#issuecomment-7671015394). Der Browserbericht ist keine Freigabe einer Studio-Rückmeldung. Beim Zusammenführen die [gemeinsamen Schnittstellen](studio-integration.md) erhalten. Für die zusätzlichen Schritte die aufgelöste Elementreferenz und die Dokumentgeneration zusammen prüfen. Das Studio behält seine eigenen Auftragsdateien, Rückmeldungen und Zustellnachweise.

## Anordnung

Im breiten Feld stehen Chat und Begleitfläche nebeneinander. In schmalen Feldern führt die Schaltfläche zum Einklappen zurück zum Chat. Der Arbeitsbereich merkt die zuletzt gewählte Fläche je Session über die Einstellungen. Die Wiederherstellung startet weder Server noch Browserprüfung noch Terminal. Terminal und Arbeitskopien verwenden die vorhandene rechte Seitenleiste und die geprüften Startordner. Die Planung bleibt an den Chatentwurf gebunden. Die Schaltfläche für Änderungen und die Flächenauswahl verwenden dieselbe Änderungsprüfung.
