# Vorschau, Chat und Design Studio

Stand 13. Dezember 2026. Abgleich mit [Studio #36](https://github.com/MichaelKayos/Minimap/pull/36#issuecomment-7669466302) bei `32739c3f0` und [Anbietern #41](https://github.com/MichaelKayos/Minimap/pull/41) bei `ce47649ba`. Der Anbieterstand ist bereits in #34 enthalten. Die Browserdateien stammen aus #36 bei `e9435a6ed`. Beim erneuten Abgleich mit `a787205b5` wurde auch der Schutz vor frühen JavaScript-Dialogen aus #36 samt Test übernommen. Durch die neue Basis von #36 sind zusätzlich die Session-Kopfzeile und die Session-Kachel gemeinsam zu prüfen.

## Was heute im Chat geht

Im Menü der Session „App-Vorschau“ wählen. Entweder eine laufende lokale HTTP-Adresse öffnen oder das angezeigte npm-Skript im Arbeitsordner der Session prüfen und ausdrücklich starten. Minimap zeigt auch die zugehörigen Vor- und Nachskripte. Das Skript läuft mit den Rechten des Benutzers. Die Isolation der Webseite schränkt ein Projektskript nicht ein. Ein gestarteter Server läuft nach Schließen des Dialogs weiter. Er endet über „Server beenden“ oder mit dem Fenster. Einen schon vorhandenen Server beendet Minimap nicht.

Die Vorschau verwendet die Navigation, Ansichtsgrößen und Markierungen des Studios. Eine Auswahl, eine Aufnahme oder ausdrücklich ausgewählte Ausgabe gelangt in den Entwurf der Ausgangssession. Der Benutzer kann ihn bearbeiten oder verwerfen. URL-Parameter und Fragmente entfallen in der Seitenangabe. Vor dem Senden Bilder und Ausgaben auf vertrauliche Inhalte prüfen. Die letzte lokale Adresse und Ansichtsgröße bleiben für die erneute Prüfung im Fenster verfügbar.

## Beim Zusammenführen

Die lokale Git-Probe mit #36 meldet Konflikte bei gemeinsam hinzugefügten Dateien. Die Zweige bleiben getrennt. Für die spätere Integration gelten diese Übergabepunkte.

1. Einen Host, eine Quellpolicy, eine Registrierung von `browser.*` und einen Satz Seitenschutzregeln in der App-Komposition verwenden. Die Konsolenausgabe dem aktuellen Gast zuordnen. Den Schutz gegen verspätetes Öffnen nach Schließen des Fensters erhalten.
2. Die regulären Quellen und gespeicherten Tabs aus #36 behalten. `preview-guests.ts` beschränkt **nur** temporäre Chat-Gäste auf die bestätigte Herkunft, Session und das besitzende Fenster. Für Studio-Tabs weiter den Studio-Resolver und dessen Aufnahmeablage verwenden. Der Chat verwirft seine temporären Bilder beim Schließen. Die Bindung einer Aufnahme umfasst die konkrete Tab-Instanz und Dokumentgeneration.
3. `openCheckTab` übernimmt den temporären Prüftab. Er darf weder eine laufende Prüfung ersetzen noch eine Markierung abbrechen. Beim Schließen zum vorher aktiven Tab zurückkehren. Die Studio-Seitennavigation nur beim Öffnen eines Studio-Tabs auslösen. Im Chat bleibt die Vorschau im Dialog.
4. In `GuestSurface` die Studio-Marker über den Slot einhängen. Bei der Navigation die Studio-Seitenleiste über den Slot anbieten. `BrowserModeBar` und Elementliste verwenden für das Studio die normale Kommentar-Aktion. Im Chat übernimmt `NativePreview` dieselbe Auswahl über `commentRequest`. Beim Einfrieren nur den eigenen Vorschau-Dialog ausnehmen. Weitere Dialoge verdecken den Gast wie im Studio.
5. Die vollständigen Studio-Typen und Verträge aus #36 erhalten. Die Chat-Teilmenge ersetzt keine Studio-Verträge. Beim Auflösen auch die Session-Erstellung, Sprachkataloge, Suchtests und Workflow-Zeitgrenze prüfen.

Die Auswahl im Chat erzeugt keine Rückmeldung und bestätigt keine Zustellung. Die nummerierten Chips, Auftragsdateien, Zustellbestätigung, Ergebniszuordnung und Freigabe bleiben bei [Studio-Ticket 23](https://github.com/MichaelKayos/Minimap/blob/32739c3f05fcdf3a4e9ad7e191eb004f8a462708/.scratch/design-studio/issues/23-zustellung-im-agenten-chat.md). Der [Übergabeplan](arbeitsprodukte-und-studio.md) beschreibt den späteren Rückweg.

## Anbieter und Arbeitsordner

M9 und M10 verwenden die Ziele und Richtlinien aus #41. Ein Wechsel zu einem anderen Anbieter oder in dessen Terminal ist eine ausgewählte Übergabe. Ein Zielchat erhält einen Entwurf. Der direkte Terminalstart verlangt eine Bestätigung. Bei unklarem Start erfolgt keine automatische Wiederholung. Die Rückverknüpfung eines Terminals verweist auf den Ursprungschat. Beliebige externe Threads werden nicht automatisch importiert.

Teamaufträge arbeiten in eigenen Sessions. Für parallele Schreibaufträge vorher getrennte Arbeitskopien wählen. Eine unabhängige Prüfung erhält ausgewählte und erneut geprüfte Belege und läuft nur lesend. Wiederkehrende Aufgaben werden bei geöffnetem Projekt geprüft. Verpasste Intervalle werden zusammengefasst. CI-Prüfungen brauchen eine offene Pull Request zum lokalen Stand. Weder CI-Ausgabe noch Tickettext wird automatisch als Schreibauftrag versandt.
