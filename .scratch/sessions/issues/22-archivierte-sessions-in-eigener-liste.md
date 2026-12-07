# 22: Archivierte Sessions in eigener Liste

**Früher:** `session-app/37`

**What to build:** Archivierte Sessions stehen nicht im Raster. Ein Button „Archiv“ im Umgebungs-Fenster öffnet eine eigene, einfache Liste mit ihren Namen (kein Raster, keine Kacheln). [Spezifikation](../specs/session-app.md) Abschnitt 3.2 und 5.7. Wie sich der Archiv-Zustand erkennen lässt: [Recherche archivierte Sessions](../research/session-app/archivierte-sessions.md).

**Blocked by:** 11 (Status und Ort live)

**Status:** resolved

- [x] Als archiviert gilt eine Session, wenn das Agent SDK sie als `archived` meldet **oder** die Claude-Desktop-App sie als archiviert führt (`isArchived` oder `archivedInTerminalAtMs`, zugeordnet über `cliSessionId`). Widersprechen sich beide Quellen, gilt sie als archiviert
- [x] Aus den Datensätzen der Desktop-App liest die App nur diese drei Felder; ihr Ort ist im Baustein „Plattform“ gekapselt
- [x] Fehlen die Datensätze oder sind sie kaputt, läuft die App weiter; für diese Sessions zählt dann nur das Agent SDK
- [x] Das Raster zeigt keine archivierten Sessions
- [x] Ein Button „Archiv“ im Umgebungs-Fenster öffnet die Liste; von dort kommt man zurück zum Raster
- [x] Die Liste zeigt je archivierter Session der Umgebung nur den Namen (den Titel); ein Klick auf einen Namen hat in diesem Ticket noch keine Funktion
- [x] Wird eine Session außerhalb der App archiviert oder zurückgeholt, wechselt sie ohne Neustart zwischen Raster und Liste
- [x] Archivierte Sessions zählen weder in der Zählzeile noch auf der Startseiten-Karte (Zahl und Farbe)
- [x] Das gilt auch für laufende archivierte Sessions: Sie stehen nur in der Liste. In Kauf genommen: Dort sieht man nicht, wenn eine davon *braucht dich*
- [x] Die App liest den Archiv-Zustand nur und ändert ihn nie

## Comments

### Beim Abschluss nachgetragen (2026-12-01)

- Geprüft beim Bau mit erfundenen Daten in der gebauten App; mit echten Daten nur lesend gezählt. Wie die Desktop-App ihre Datensätze beim Archivieren schreibt, wurde nicht beobachtet.
