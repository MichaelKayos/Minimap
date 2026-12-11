# 54: Nativen Session-Menürückruf an seinen Fensterbereich binden

**What to build:** Die Wahl aus einem nativen Session-Menü kann nach dem Reload desselben Fensters eintreffen, obwohl der Menüaufruf zu dessen alter Seite gehört.

**Type:** bug

**Status:** needs-triage

Priorität P1. [Bestätigter Plan](../../terminal/research/terminal-session-p1-bedienung.md).

## Was passiert

Die Wahl aus einem nativen Session-Menü kann nach dem Reload desselben Fensters eintreffen, obwohl der Menüaufruf zu dessen alter Seite gehört.

## Was passieren sollte

Die Wahl gilt nur im ursprünglichen lebenden Fensterbereich und für die zur Auswahl gehörende Session-ID.

## Schritte zum Nachstellen

Natives Menü mit verzögerter Antwort öffnen, denselben WebContents in einen neuen WindowScope laden und die alte Wahl dann zustellen.

## Entwurf

Beim Aufruf den bestehenden Scope erfassen. Vor der Weitergabe aktuelle Eigentümerschaft und Sitzung prüfen. Der heutige Menü-, Tastatur- und Rückgabepfad bleibt erhalten.

## Abnahmekriterien

- [ ] Ein zunächst fehlschlagender Main-Test weist nach dem Reload sowie nach Fensterende keine Sessionaktion aus der alten Menüwahl nach.
- [ ] Ein gültiger Callback führt die vorhandene Aktion für die ursprüngliche Session-ID auch nach lokalem Fokuswechsel genau einmal aus.
- [ ] Menüeinträge, Texte, Reihenfolge, bestehende Tastaturöffnung und Esc-Fokusrückgabe bleiben unverändert.

## Comments

- 2026-12-11, aus dem bestätigten Grilling zur technischen Terminal- und Session-Integration. Die bestehende Oberfläche ist der Abnahmestand.
