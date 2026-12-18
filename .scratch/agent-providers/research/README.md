# Technischer Zwischenstand

12. Dezember 2026 · Windows x64 · Stand der Anwendung 92ec2dfb. Die Versuche nutzten künstliche Datensätze, isolierte Profile und lokale Programme. Kein Modellauftrag, keine persönliche Anmeldung und keine Paketfreigabe. Die verlinkten Berichte enthalten die Wiederholungsbefehle und Grenzen.

| Ticket | Ergebnis | Konsequenz für die nächsten Tickets |
| --- | --- | --- |
| [01 · Messbasis](basis/README.md) | 10.000 native Sessions benötigen beim ersten Laden rund 821 ms im Median, bei bereits geladenem Register rund 12 ms. | 08 und 14 lesen zuerst die Übersicht und erst beim Öffnen die zugehörigen Verläufe. Das 250-ms-Ziel separat im echten Fenster messen. |
| [02 · SQLite](sqlite/README.md) | Zwei isolierte gepackte Electron-Durchläufe mit WAL, FTS5, exklusiver Reservierung, Backup und Wiederanlauf nach Prozessabbruch. Unter Last bleiben Verzögerungen. | 08 testet einen langlebigen Worker und seitenweise Abfragen. Ausgeliefertes Minimap, macOS und Linux separat prüfen. |
| [03 · Codex-Terminal](codex/README.md) | Ein benannter Thread überstand den Neustart ohne ersten Turn. Die echte PTY öffnete ihn per ID. Ein leerer unbenannter Thread war nach Neustart nicht lesbar. | 16 und 18 prüfen den expliziten Startweg weiter. Vor dem Warten reservieren. Keine automatische Übernahme aus einem scheinbar inaktiven Zustand. |
| [04 · Lesezugriff](codex/README.md) | Ein zweiter Server sah trotz belegtem Thread notLoaded. CLI 0.175.0 verstand thread/turns/list, aber kein thread/items/list. | 17 prüft Methoden einzeln und behandelt unbekannte Herkunft konservativ. Gemeinsame Anmeldung, echte externe Clients und sicherer Wechsel bleiben offen. |

**Entscheidung für den Clickdummy.** Lesender Zugriff bleibt auch bei unklarem Besitz sichtbar. Die simulierte erfolgreiche Übergabe zwischen Chat und Terminal ist keine Behauptung über heutige CLI-Fähigkeiten.
