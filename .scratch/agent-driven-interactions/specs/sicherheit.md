# Vertrauensgrenzen und Berechtigungen

Auch lokale Teamvorlagen und importierte Artefakte sind fremder Code. Der Hauptprozess entscheidet und protokolliert Freigaben ohne Inhaltsdaten. Die Gastseite kontrolliert weder Herkunftsanzeige noch Bestätigungsschaltfläche. Die Sandbox begrenzt die generierte Seite. Sie ersetzt nicht die Berechtigungen des Agenten selbst.

| Vorgang | Standard | Erlaubter Weg |
| --- | --- | --- |
| HTML, CSS, JS | eigener isolierter Gast | Sandbox, contextIsolation, kein Node, keine App-API, flüchtige Partition aus einem Vorrat: nie von zwei lebenden Gästen zugleich genutzt, wiederverwendet erst nach Leeren von Speicher und Cache, nach gescheitertem Leeren nie wieder vergeben |
| Dateien und Bibliotheken | keine direkten Pfade | unveränderlicher Stand des Pakets je Frage und Fassung in den App-Daten (mit Digest), kuratierte Versionen mit Integritätsprüfung |
| Netz | blockiert einschließlich eingebetteter Ressourcen | Host vermittelt konkrete freigegebene Anfrage mit Methode, Ziel und sichtbaren Daten |
| Lokaler Zustand | nur eigener Checkpoint | begrenzte serialisierbare Daten, keine Tokens oder Zugangsdaten |
| Kommunikation | kein allgemeines IPC | schmale Nachrichten nach Besitzer-, Frame-, Schema-, Versions- und Größenprüfung |
| Downloads, Pop-ups, Navigation, OS, fremde Sessions | gesperrt | explizite App-Aktionen für Export und Übergabe |
| Live-Modus | aus | sichtbare Feldliste, Ziel und Stoppen-Aktion |
| Prüfung und historische Ansicht | keine echte Zustellung | synthetischer Kanal oder statische, schreibgeschützte Momentaufnahme |

## Durchsetzung

- Default-Deny in der Gast-Session vor dem ersten Laden. Eigener lokaler Ursprung, CSP mit gesperrten Verbindungen und Frames, keine unkontrollierten Navigationen, Downloads, Berechtigungsdialoge, Worker oder neuen Fenster. Keine Freigabe über Renderer-Flags allein. Fremde Nachrichten, alte Gastgenerationen und Unterframes verwerfen.
- Der vertrauenswürdige Rahmen zeigt Ursprung, Zweck, Daten und Reichweite. Ablehnen, einmalig erlauben oder bis Widerruf für die Interaktion. Eine einmalige Freigabe atomar verbrauchen. Bei geänderten Inhalten, Besitzerwechsel oder Wiederherstellung erneut prüfen. Bereits abgeflossene Daten kann Widerruf nicht zurückholen.
- Netzwerkvermittlung ohne App-Cookies oder implizite Zugangsdaten. Ziele, Weiterleitungen, lokale Adressen, Größe, Zeit und Antwortformat begrenzen. Keine freien Proxy-Aufrufe. Ohne Netz bleibt der letzte Stand lesbar.
- Arbeitsverzeichnis isolieren. Pfade kanonisch auf Zugehörigkeit prüfen, Symlinks und Ausbruch aus dem Paket ausschließen. Ressourcen vor Veröffentlichung in unveränderlichen Stand kopieren. Umgesetzt (v1): Das erste Öffnen einer Fassung kopiert das Paket aus dem kanonischen Arbeitsordner nach `interaction-packages/<Frage>/v<Fassung>/` in den App-Daten, mit SHA-256 über Pfade und Inhalte. Kopiert werden nur normale Dateien mit genau einem harten Link, ohne Verweis auf dem Weg. Der Gast lädt nur aus diesem Stand, auch nach Neustart und in einem anderen Fenster. Eine Antwort gilt so dem gezeigten Inhalt. Die Veröffentlichungsprüfung und das Aufräumen alter Stände folgen mit Ticket 12. Prüfrechte getrennt von Nutzerrechten. Keine Diagnose mit Nutzdaten.
- Eingaben, CPU-Zeit, Seitengröße und Anzahl aktiver Gäste messen. Inaktive Gäste sichern und entladen. Bei Hänger Gast beenden und Wiederherstellung anbieten. Konkrete Budgets mit Messungen je Plattform festlegen. Schlägt die Isolation fehl, keine Custom-Ausführung.
- Für HTML-Export nur eigenständige Ressourcen ohne App-Brücke, Rechte oder Geheimnisse bündeln. Vor aktivem Fremdcode warnen. PDF und PNG zeigen den ausgewählten Stand. JSON exportiert nur gewählte Daten. Vorlagen brauchen eine Vorschau der entfernten und verbleibenden Inhalte, inklusive eingebetteten Codes. Ohne sichere Bereinigung keine automatische Weitergabe.

## Freigabetests

Negativtests für fremde Sessions, gefälschte Antworten, widerrufene Rechte, verschachtelte Navigation, ungeprüfte Ressourcen und manipulierte Importe. Separate Tests für simulierte Antworten und App-Neustart nach Speicherung vor Empfang. Keine Produktivsession als Testziel.


## Quiz und Berichte

Ein lokaler Versuch bleibt auch bei eingeschaltetem Live-Modus privat. Vor dem Teilen zeigt der App-Rahmen die konkret übermittelten Felder und den Empfänger. Ein aggregiertes Ergebnis enthält keine Einzelantworten. Eine Quelle in einem Bericht ist ein Verweis, keine Leseberechtigung. Der Host löst Projektpfade für die angegebene Revision auf und behandelt Weblinks wie andere externe Ziele. Veraltete oder nicht zugängliche Belege bleiben gekennzeichnet. Bei einer Übernahme in die Projektdateien prüft die App Quelle, Ziel und Diff erneut.
