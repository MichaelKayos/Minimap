# 12: Abnahme auf macOS, Windows und Linux

**What to build:** Den durchgängigen Ablauf mit echtem Ollama auf allen drei Systemen prüfen und in der Kompatibilitätsmatrix festhalten.

**Type:** review

**Blocked by:** 08, 09, 10

**Status:** needs-triage

[Spec](../spec.md) · [ADR 0029](../../../docs/adr/0029-ollama-als-eigener-anbieter.md)

## Abnahmekriterien

- [ ] Erkennen, Start, Werkzeug mit Freigabe, Unterbrechen, Fortsetzen nach Neustart und Absturz bei Speichermangel sind je System mit Ollama-Version belegt (G25).
- [ ] Startdialog und Chat mit echtem Modell gegen den Clickdummy bei 1280 und 1030 px (G31), MCP-Server mit `npx` unter macOS aus dem Finder gestartet.
- [ ] `.scratch/agent-providers/specs/kompatibilitaet.md` nennt Versionen, Systeme, Belege und Grenzen.

## Comments
