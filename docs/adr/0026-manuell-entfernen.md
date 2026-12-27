# 0026 · Manuell aus der Git-Leiste entfernen

15.12.2026 · D27–D29. Zur Abnahme in Welle 3.

## Kontext

Die Git-Leiste soll neue Dateien verwerfen, Stashes anwenden und entfernen sowie einen Nebenbranch auf origin löschen können. Zwischen Anzeige, Rückfrage und Ausführung können andere Programme dieselbe Arbeitskopie oder dasselbe Repository ändern. Die Reservierung in Minimap koordiniert nur die eigenen Schreiber.

## Entscheidung

Der Hauptprozess prüft den angezeigten Stand erneut. Die Belege binden die Auswahl an den physischen Hauptordner und das Git-Verzeichnis. Sie ersetzen weder die Fensterbindung noch die verbindliche Belegungsprüfung. Alle Änderungen betreffen manuelle Bedienwege. Für Chat, Workflow und automatische Bereinigung gilt weiterhin ADR 0023.

### D27 · Verwerfen

Bei neuen Dateien ermittelt die Vorschau pro Pfad den Eintrag aus dem Git-Status, die Identität und den Inhalt. Der bestätigte Auftrag enthält die beiden Pfadlisten und einen Prüfwert. Erst nach erneuter Prüfung der gesamten Auswahl legt Minimap im Git-Verzeichnis einen eigenen Sicherungsordner mit dem Präfix `minimap-recovery-` an. Die relativen Pfade bleiben erhalten.

Neue reguläre Dateien werden einzeln verschoben. Ein vorhandenes reguläres Ziel verhindert das Verschieben eines untergeschobenen Ordners. Es gibt keinen rekursiven Löschbefehl. Bei abweichender Identität nach dem Verschieben versucht der Adapter, die Datei ohne Überschreiben zurückzulegen. Ist der Pfad bereits wieder besetzt, muss der Sicherungsordner geprüft werden. Der Ordner wird nicht automatisch geleert. Verknüpfungen, Mehrfachlinks und nicht sicher prüfbare Pfade werden abgelehnt. Eine Verschiebung über Dateisystemgrenzen kann scheitern.

Erst danach stellt Git die verfolgten Dateien einzeln aus dem Index wieder her. Ein Abbruch lässt sich nicht als Transaktion zurückrollen. Die Oberfläche zeigt gesicherte und wiederhergestellte Pfade und die noch zu prüfenden Pfade. Zur Rückholung die Sicherung an einen freien Platz im Arbeitsordner kopieren. Verwerfen einer ausschließlich verfolgten Auswahl behält das bisherige Verhalten.

### D28 · Stashes

Die angezeigte Liste wird als Ganzes gebunden. Minimap prüft vor der Wirkung erneut Position, Objekt und Liste. Für Pop ruft es zuerst Apply mit der vollständigen Objekt-ID auf. Nur ein erfolgreicher Lauf erlaubt die getrennte Entfernung. Drop nach Rückfrage und der zweite Schritt von Pop prüfen unmittelbar vor dem Start des nativen Befehls erneut. Ein Konflikt behält den Stash. Nach erfolgreicher Anwendung führt eine gescheiterte Entfernung zu einem eigenen Ergebnis. Bei unbekanntem Prozessende ist der tatsächliche Stand zu prüfen.

Git entfernt positionsbezogen. Das verbleibende Zeitfenster zwischen letzter Prüfung und nativem Zugriff ist ausschließlich für diese manuellen Aktionen akzeptiert. Ein anderer Worktree kann dieselbe Stash-Liste ändern.

### D29 · Remote-Branch

Eine explizite Lease sichert die bestätigte Spitze. Die Rolle als Standardbranch kann sich unabhängig davon ändern. Für einen direkt erreichbaren lokalen Bare-Remote mit identischem Lese- und Schreibziel prüft Minimap den symbolischen HEAD. Nach der Zustimmung hält es die Git-Sperre `HEAD.lock` während des Pushs. Eine vorhandene Sperre wird respektiert. Der Push enthält nur die zu löschende Referenz und deaktiviert das automatische Mitsenden von Tags. Der lokale Branch bleibt erhalten. Der Upstream kann anschließend als verschwunden erscheinen.

Der Schutz setzt die üblichen Git-Sperren und eine stabile lokale Git-Konfiguration voraus. Ein Absturz kann die Sperre zurücklassen. Manipulationen am Dateisystem außerhalb des Git-Protokolls sind nicht abgedeckt. Bei gehosteten Remotes fehlt ein verifizierter Schutz über die gesamte Operation. Für diese Ziele bleibt die Löschung beim Anbieter. Die Einschränkung liegt zur Produktentscheidung vor. Fetch, Checkout und andere Push-Wege bleiben verfügbar.

## Ergänzung D33–D35

Der letzte Startvergleich prüft die Identität der eigenen Sperre. Ein symbolisch weitergeleiteter Standardbranch ist kein unterstütztes Ziel. Geht der Terminalnachweis verloren, bleibt die Sperre zur Klärung stehen. Ein verbleibender Sperrpfad nach erfolgreichem Push wird gesondert gemeldet. Die Sperre einer anderen Instanz bleibt unberührt.

Bei gleichen, eindeutig erkennbaren Projektadressen führt ein ausdrücklicher Klick zur Branchverwaltung von GitHub, GitLab oder Bitbucket. Ein lokaler Tracking-Branch ist dafür nicht erforderlich. [Untersuchung zu GitHub](../../.scratch/git-integration/specs/korrekturen-2-3.md). Die direkte Löschung auf gehosteten Remotes bleibt bis zum Nachweis beider Garantien gesperrt.
