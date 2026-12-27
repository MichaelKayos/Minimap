# 12: Werkzeuge einzeln abschalten

**What to build:** Im Abschnitt *Server* der Gruppe „MCP-Server“ ein Schalter je Werkzeug; ein abgeschaltetes Werkzeug fehlt in der Werkzeugliste des Endpunkts.

**Type:** task

**Blocked by:** 07

**Status:** needs-triage — Backlog, nach Bedarf (Q5)

Plan: [spec.md](../spec.md), Q5.

## Abnahmekriterien

- [ ] Ein Schalter je Werkzeug unter der aufgeklappten Zeile eines Servers; gespeichert je Rechner in den Einstellungen der App.
  - Prüfung: standard · Komponententest · manual
- [ ] Ein abgeschaltetes Werkzeug fehlt in `tools/list` über HTTP; ein Aufruf liefert einen Grund aus der geschlossenen Menge (etwa `tool-disabled`). Der stdio-Weg eigener Sessions bleibt unberührt (Q6).
  - Prüfung: critical · Unit-Test über HTTP; Test, dass stdio die volle Liste behält · manual
- [ ] Verbundene Clients bekommen die geänderte Liste (`notifications/tools/list_changed`).
  - Prüfung: standard · Unit-Test · manual

## Comments
