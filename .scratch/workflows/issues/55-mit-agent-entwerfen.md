# 55: „Mit Agent entwerfen“ aus dem Editor

**What to build:** Im Editor eines Entwurfs startet „Mit Agent entwerfen“ eine Session nach Wahl (Minimap-Agent, Terminal mit Claude Code, Codex oder Gemini CLI, nativ) mit Verweis auf den Entwurf, Gliederung und Bild. Der Canvas zeigt die Session als Teilnehmer und die Änderungen des Agenten mit Wort.

**Type:** task

**Blocked by:** 54

**Status:** ready-for-agent

Plan: [Workflows mit Agenten entwerfen](../specs/workflows-mit-agenten-entwerfen.md) · W9, W12 · Einstieg Editor-Werkzeugleiste, Sessionstart (`src/main/sessions/`), Canvas-Store

## Abnahmekriterien

- [ ] Der Start nimmt den Anbieter wie andere Sessionstarts und gibt Entwurf, Gliederung und Bild als Kontext mit; der Agent kennt die Operationen `workflows.*`.
  - Prüfung: standard · Komponententest des Starts · manual
- [ ] Während die Session läuft, zeigt der Editor ihren Namen und „ändert …“, nach einer Änderung „geändert von <Agent> · vor n Min.“ an den Knoten.
  - Prüfung: standard · Komponententest · manual
- [ ] Ein Klick auf den Teilnehmer öffnet die Session; der Mensch kann den Entwurf weiter selbst bearbeiten (Revisionsregel aus 52).
  - Prüfung: standard · E2E-Journey · manual
- [ ] Veröffentlichen bleibt ein Klick des Menschen; die Session hat dafür keine Operation.
  - Prüfung: standard · Katalogtest · manual

## Comments

20.12.2026 · Aus dem Wunsch „Workflows mit Agenten entwerfen“; abgestimmt mit agenten-zugriff (Session „Agent access to Minimap“). Anbieterwahl wie beim übrigen Sessionstart (zuletzt genutzter vorgewählt), keine eigene Regel. Prüftiefen sind Vorschläge.

20.12.2026 · Grilling: Empfehlungen O1–O5 angenommen.

20.12.2026 · Übergabe an den Autopilot.
