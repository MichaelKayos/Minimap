# 33: Später: Abschnitt „Wenn Minimap läuft“

**What to build:** Ein freiwilliger Abschnitt im Workflow-Skill meldet Fortschritt und Rückfragen über die Agenten-API, wenn Minimap läuft; ohne Minimap bleibt der Skill unverändert ausführbar.

**Type:** task

**Blocked by:** 32, agenten-zugriff/14, agenten-zugriff/24, agenten-zugriff/26

**Status:** needs-info — zurückgestellt (S18), wartet auf Fortschritt und Rückfragen im Katalog der Agenten-API (agenten-zugriff/24, agenten-zugriff/26).

Plan: [workflows-als-skills](../specs/workflows-als-skills.md) · S6, S18 · ADR 0034

## Abnahmekriterien

- [ ] Der Abschnitt ist im Dialog wählbar, ist nicht vorbelegt und nennt nur Operationen des Katalogs; ohne erreichbares Minimap überspringt der Agent ihn.
  - Prüfung: review · Skill mit und ohne laufende App ausführen · manual

## Comments

20.12.2026 · Nicht an den Autopilot übergeben: zurückgestellt (S18), wartet auf die Agenten-API (agenten-zugriff/14).

21.12.2026 · Aus dem Umfang von PR 276 genommen (Entscheidung des Nutzers): eigener PR #297 (`pr-feature-workflows-skill-agenten-a6b0d39`, Stufe ideation), blockiert durch #280 (Agenten-API, agenten-zugriff/14) und #276.

23.12.2026 · agenten-zugriff/14 ist mit #280 gemergt, der Katalog nennt aber nur `view.show`, `view.capture` und `view.windows`. Fortschritt und Rückfragen liegen noch im Server `minimap-interactions`; erst agenten-zugriff/24 (Operationen aus Kern-Erweiterungen) und agenten-zugriff/26 (Interaktionen als Operationen) bringen sie in den Katalog. Entscheidung des Nutzers: PR #297 bleibt bis dahin blockiert, der Abschnitt nennt keine Werkzeuge von `minimap-interactions`.
