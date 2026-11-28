# 33: Explorer-Baum

**What to build:** Links im Umgebungs-Fenster steht immer ein Dateibaum wie in VS Code, nur zum Lesen, live aktualisiert. [Spezifikation](../spec.md) Abschnitt 8.1 und 8.3.

**Blocked by:** 20 (Startseite und Umgebung öffnen)

**Status:** ready-for-agent

- [ ] Kopf „EXPLORER“ mit dem Namen der Umgebung, Lupe (Funktion in Ticket 35) und „Alle zuklappen“
- [ ] Ordner auf- und zuklappbar, Ordner vor Dateien, Hilfslinien, Symbol je Dateityp
- [ ] Alles sichtbar, auch `.git`, `.DS_Store`, `node_modules`; `.gitignore` spielt keine Rolle; Namen mit Punkt am Anfang blass
- [ ] Neue, gelöschte und umbenannte Dateien erscheinen sofort (chokidar); keine Markierung für geänderte Dateien
- [ ] Rechtsklick: „Im Standardprogramm öffnen“, „Im Finder zeigen“, „Pfad kopieren“ (relativ zur Umgebung)
- [ ] Bleibt flüssig bei großen Ordnern wie `node_modules`
