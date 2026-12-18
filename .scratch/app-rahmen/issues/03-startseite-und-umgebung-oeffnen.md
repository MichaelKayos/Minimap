# 03: Startseite und Umgebung öffnen

**Früher:** `session-app/20`

**What to build:** Der Nutzer öffnet einen Projektordner als **Umgebung**. Auf der Startseite stehen die zuletzt geöffneten Umgebungen als Karten. Jede Umgebung öffnet ein eigenes Fenster mit dem Grundaufbau: links Platz für den Explorer, rechts das (noch leere) Raster mit der Kachel „＋ Neue Session“. [Spezifikation](../../sessions/specs/session-app.md) Abschnitt 5.1 und 5.2.

**Blocked by:** infrastructure/02 (Gerüst und Installation)

**Status:** resolved

- [x] Knopf „＋ Ordner öffnen“ oben rechts wählt einen Ordner und öffnet ihn als Umgebung
- [x] Karten zeigen Name, Pfad und Zeitpunkt; die Liste bleibt nach einem Neustart erhalten
- [x] Klick auf eine Karte öffnet die Umgebung
- [x] Ein Fenster pro Umgebung; eine schon offene Umgebung wird nur nach vorn geholt
- [x] Das Umgebungs-Fenster hat links eine Spalte für den Explorer und rechts das Raster; die letzte Kachel ist „＋ Neue Session“ (noch ohne Funktion)

## Comments

### Beim Abschluss nachgetragen (2026-12-01)

- Geprüft beim Bau in der gebauten App. Den nativen Ordner-Dialog hat ein Skript ersetzt.
