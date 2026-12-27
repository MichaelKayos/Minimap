# 02: Prüfung beim Start

**Früher:** `session-app/19`

**What to build:** Beim Start prüft Minimap, ob `claude` passt. Fehlt etwas, sieht der Nutzer eine Hinweisseite statt der App. [Spezifikation](../../sessions/specs/session-app.md) Abschnitt 4.

**Blocked by:** infrastructure/02 (Gerüst und Installation)

**Status:** resolved

- [x] In der Login-Shell laufen nacheinander `command -v claude`, `claude agents --json` und `claude attach --help`; kein Versionsvergleich
- [x] Schlägt ein Schritt fehl, zeigt die App die Hinweisseite: was fehlt und der Befehl zum Installieren oder Aktualisieren
- [x] Knopf „Erneut prüfen“ wiederholt die Prüfung; bis sie klappt, ist die App gesperrt
- [x] Klappt alles, geht es direkt weiter zur Startseite

## Comments

### Beim Abschluss nachgetragen (2026-12-01)

- Geprüft beim Bau in der gebauten App. Die Fehlerfälle liefen mit nachgebautem `claude`; die angezeigten Befehle zum Installieren und Aktualisieren wurden nicht ausgeführt.
