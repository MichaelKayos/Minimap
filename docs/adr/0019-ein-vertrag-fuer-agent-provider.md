# Ein Vertrag für Agent-Provider

Fortgeschrieben durch [ADR 0020](0020-agent-provider.md) für die Aufteilung des Session-Ports und die Reihenfolge der Codex-Integration.

Entscheidung aus [Agent Inbox Q33 und Q34](../../.scratch/agent-inbox/spec.md) und dem [Spike](../../.scratch/agent-inbox/research/agent-inbox/spike-03.md). Ergänzt [ADR 0007](0007-claude-einmal-ueber-die-login-shell-aufloesen.md) zur Auflösung von `claude` und [ADR 0015](0015-hauptprozess-als-duenne-schicht.md) zu den Ports des Hauptprozesses.

- **Sessions** sind langlebig, sichtbar und übernehmbar. Der Provider startet, setzt fort, übernimmt, listet, stoppt und entfernt sie und liefert ihren Verlauf. Claude nutzt dafür die vorhandenen CLI- und Datenadapter. Die bisherigen Wege für Start-Rückfragen, Status und Verlauf bleiben an der Oberfläche erhalten.
- **Turns** laufen kurz im Arbeitsordner der Umgebung. Die Eingabe bindet den Lauf an eine neue oder vorhandene Session und ein festes Rechteprofil. Der Aufrufer kann abbrechen. Der Provider liefert Ereignisse und genau einen Abschluss mit strukturierter Entscheidung oder einem Grund aus einer geschlossenen Menge.
- Der Provider meldet seine Fähigkeiten über die vorhandenen Teile des Ports und den Anmeldezustand über einen separaten Status. Claude liefert Sessions, seine Turns kommen mit Ticket 09. Codex soll zuerst Turns liefern. Die Anmeldung selbst bleibt Sache des Providers.
- Der Port verwendet Typen und Valibot-Schemas von Minimap. Das Agent SDK liest weiter die Metadaten hinter dem Claude-Datenadapter. Claude-Turns verwenden die vom Nutzer installierte CLI direkt. TanStack AI erforderte im Spike eine zusätzliche Sandbox-Schicht und enthielt einen Freigabe-Fallback, der Q9 widerspricht. Bibliotheken und ihre Typen bleiben in ihrem Adapter.

Die Rechteprofile `read-only`, `edit` und `full` begrenzen Lesewerkzeuge, Änderungen im Arbeitsordner und Nutzung der eigenen Freigaberegeln. Auch `full` behält die Freigabeprüfung. Die Anmeldung über den Provider gibt dem Port weder Schlüssel noch Tokens. Der Zusammenbau übergibt den Provider aus den Host-Teilen und kann ihn in Tests ersetzen.
