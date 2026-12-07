# 02: Explorer-Baum

**Früher:** `session-app/33`

**What to build:** Links im Umgebungs-Fenster steht immer ein Dateibaum wie in VS Code, nur zum Lesen, live aktualisiert. [Spezifikation](../../sessions/specs/session-app.md) Abschnitt 8.1 und 8.3.

**Blocked by:** app-rahmen/03 (Startseite und Umgebung öffnen)

**Status:** resolved

- [x] Kopf „EXPLORER“ mit dem Namen der Umgebung, Lupe (Funktion in Ticket 35) und „Alle zuklappen“
- [x] Ordner auf- und zuklappbar, Ordner vor Dateien, Hilfslinien, Symbol je Dateityp
- [x] Alles sichtbar, auch `.git`, `.DS_Store`, `node_modules`; `.gitignore` spielt keine Rolle; Namen mit Punkt am Anfang blass
- [x] Neue, gelöschte und umbenannte Dateien erscheinen sofort (chokidar); keine Markierung für geänderte Dateien
- [x] Rechtsklick: „Im Standardprogramm öffnen“, „Im Finder zeigen“, „Pfad kopieren“ (relativ zur Umgebung)
- [x] Bleibt flüssig bei großen Ordnern wie `node_modules`

## Comments

### Beim Abschluss nachgetragen (2026-12-01)

- Geprüft beim Bau in der gebauten App. „Im Standardprogramm öffnen“ und „Im Finder zeigen“ liefen mit abgefangenen Systemaufrufen, per Code ausgelöst; ein echter Rechtsklick ist ungeprüft.
- Bekannte Grenzen: Ein Fehler des Datei-Wächters wird nur protokolliert, der Ordner kann dann veralten. Keine Steuerung mit Pfeiltasten im Baum.
