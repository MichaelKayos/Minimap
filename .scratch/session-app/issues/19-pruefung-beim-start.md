# 19: Prüfung beim Start

**What to build:** Beim Start prüft Minimap, ob `claude` passt. Fehlt etwas, sieht der Nutzer eine Hinweisseite statt der App. [Spezifikation](../spec.md) Abschnitt 4.

**Blocked by:** 18 (Gerüst und Installation)

**Status:** ready-for-agent

- [ ] In der Login-Shell laufen nacheinander `command -v claude`, `claude agents --json` und `claude attach --help`; kein Versionsvergleich
- [ ] Schlägt ein Schritt fehl, zeigt die App die Hinweisseite: was fehlt und der Befehl zum Installieren oder Aktualisieren
- [ ] Knopf „Erneut prüfen“ wiederholt die Prüfung; bis sie klappt, ist die App gesperrt
- [ ] Klappt alles, geht es direkt weiter zur Startseite
