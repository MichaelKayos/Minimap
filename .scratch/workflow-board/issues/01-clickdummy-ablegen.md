# 01: Workflow-Board als Clickdummy ablegen

**Früher:** `ai-workflow/01`

**What to build:** Den gemeinsam iterierten Clickdummy beim Vorhaben ablegen und aus der Workflow-Doku verlinken. [Spezifikation](../specs/ai-workflow.md) und [Bedienhinweise](../prototype/ai-workflow/README.md) halten fest, welche Abläufe sich darin prüfen lassen.

**Type:** prototype

**Status:** resolved

## Abnahmekriterien

- [x] Die eigenständige HTML-Datei liegt unter `prototype/ai-workflow/`. Die Workflow-Doku verweist auf den neuen Ort.
- [x] Die Ordnerauswahl liest die Tracker-Dateien ein, einschließlich Tickets ohne Frontmatter. Die Links aus dem Explorer und aus den Ticket-Details zeigen nach dem Umzug auf die richtigen Dateien.
- [x] Der Clickdummy behält eine gespeicherte Ordnerauswahl, sofern der Browser sie am neuen Speicherort bereitstellt. Eine erneute Freigabe lässt sich aus der Konfiguration starten.
- [x] Die Abläufe für neues Feature, Kartenbewegung, Dateireferenz und Session-Start sind beschrieben und geprüft.

## Comments

- In Electron gelesen und geprüft mit 11 Features und 139 Dateien unter `.scratch/`. Dazu gehörten der Status eines Tickets ohne Frontmatter, Explorer- und Referenzlinks, Kartenbewegung, Datei-Drop, der simulierte Session-Start und der Rücksprung zum Ticket.
- Die Ordnerauswahl vom alten HTML-Pfad wurde im Testprofil nachgestellt und beim Wiederöffnen übernommen. Das erneute Freigeben und das Anlegen einer `spec.md` samt Beschreibung und `issues/` wurden mit einem separaten Testordner geprüft.
- Die Prüfung lief im eigenständigen HTML-Prototyp. Die Integration in Minimap und produktive Ticket- und Session-Änderungen gehören zur späteren [Abnahme](09-integrierte-abloeufe-pruefen.md).
