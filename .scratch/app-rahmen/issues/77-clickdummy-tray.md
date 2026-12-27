# 77: Clickdummy: Tray-Menü und Hinweis beim ersten Schließen

**What to build:** Clickdummy im echten Stil der App für das Menü des Trays (Ordner zeigen, Autopilot als Wort, Inbox im Hintergrund, Beenden), den Tooltip und den einmaligen Hinweis beim ersten Schließen, auf Deutsch und Englisch.

**Type:** prototype

**Status:** wontfix — kein Clickdummy nötig (Product Owner, 2026-12-15)

Plan: [ADR 0025](../../../docs/adr/0025-schliessen-legt-das-fenster-in-den-tray.md).

## Abnahmekriterien

- [ ] Clickdummy unter `prototype/tray/` mit dem Skill `ui-clickdummy`.
- [ ] Zeigt das Menü mit zwei Ordnern (einer verborgen), Autopilot an und aus, Inbox im Hintergrund mit Notstopp, und das Menü unter macOS in der Menüleiste.
- [ ] Zeigt den Hinweis beim ersten Schließen, ruhig, mit Tastatur zu schließen.
- [ ] Texte de und en vom Product Owner abgenommen.

## Comments

2026-12-15: Der Product Owner braucht keinen Clickdummy. Menü und Hinweis entstehen direkt nach ADR 0025 in 78 und 79; die Texte de/en nimmt er dort ab.
