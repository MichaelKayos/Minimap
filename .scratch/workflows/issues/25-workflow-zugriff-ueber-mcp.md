# 25: Workflow-Zugriff über MCP

**What to build:** Der gemeinsame MCP-Zugang bietet Liste, Einsicht, Entwurf, autorisierten Start, Fortschritt, Ergebnis und Rückfrage mit denselben Regeln wie die Oberfläche.

**Type:** task

**Blocked by:** 20, 21, agent-inbox/31

**Status:** needs-triage

[Entscheidungen](../spec.md) · Q43, Q66–68, Q80 · [Lieferplan](../specs/umsetzung.md) · [Freigegebener Entwurf](../prototype/workflows/clickdummy.html)

## Abnahmekriterien

- [ ] Der gemeinsame MCP-Zugang bietet Liste, Einsicht, Entwurf, autorisierten Start, Fortschritt, Ergebnis und Rückfrage mit denselben Regeln wie die Oberfläche.
- [ ] Authentisierte Herkunft, Widerruf und Projektgrenzen gelten für jede Aktion. Doppelte Aufträge starten keinen zweiten Lauf.
- [ ] Ein autorisiertes Inbox-Ereignis kann einen freigegebenen Workflow auslösen. Ohne Aktivierung bleibt es eine Nachricht.
- [ ] Automatisierte Tests belegen den Erfolgsfall und mindestens einen Fehler- oder Grenzfall der beschriebenen Funktion.

## Comments

12.12.2026 · Zurückgestellt. Die benötigte Integration agent-inbox/31 ist im Ausgangsstand noch nicht freigegeben.

20.12.2026 · Der Teil „Entwurf“ geht an [54](54-agenten-api-bereich-workflows.md) (Bereich `workflows` der Agenten-API nach ADR 0034, auch ohne App). Hier bleiben autorisierter Start, Fortschritt, Ergebnis und Rückfrage; sie gehören in denselben Katalog statt in einen eigenen MCP-Zugang. Plan: [Workflows mit Agenten entwerfen](../specs/workflows-mit-agenten-entwerfen.md).
