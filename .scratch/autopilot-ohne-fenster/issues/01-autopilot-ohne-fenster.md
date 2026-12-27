# 01: Autopilot ohne offenes Fenster

**Früher:** `always-on-agents/09`

**What to build:** Der Wächter läuft weiter, wenn kein Fenster des Ordners offen ist, etwa über ein Symbol im Tray oder in der Menüleiste.

**Type:** task

**Blocked by:** always-on-agents/04, app-rahmen/79

**Status:** needs-triage

Plan: [spec.md](../../always-on-agents/spec.md), Q10 (später).

## Abnahmekriterien

- [ ] Entschieden, wie Minimap ohne Fenster weiterläuft (Tray unter Windows und Linux, Menüleiste unter macOS) und wie man den Autopilot dort sieht und ausschaltet.
- [ ] Der Wächter läuft ohne offenes Fenster weiter und hält dieselben Regeln ein.

## Comments

2026-12-15: Entschieden im Grilling zu ADR 0024/0025: Schließen verbirgt das Fenster, ein Tray hält die App; ein verborgenes Fenster zählt als offener Ordner, der Autopilot beobachtet weiter. Umsetzung in [app-rahmen/78–81](../../app-rahmen/spec.md), siehe [ADR 0025](../../../docs/adr/0025-schliessen-legt-das-fenster-in-den-tray.md). Ein Ordner ohne Fenster wird weiter nicht beobachtet.

2026-12-19: Ein Ordner ganz ohne Fenster läuft jetzt über `minimap autopilot <Ordner>` ([ADR 0030](../../../docs/adr/0030-minimap-ohne-fenster.md), `the-minimap-cli/01–05`).
