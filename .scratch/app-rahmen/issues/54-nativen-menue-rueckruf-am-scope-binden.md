---
stage: build
---

# 54: Nativen Session-Menürückruf an seinen Fensterbereich binden

**What to build:** Die Wahl aus einem nativen Session-Menü kann nach dem Reload desselben Fensters eintreffen, obwohl der Menüaufruf zu dessen alter Seite gehört.

**Type:** bug

**Status:** ready-for-agent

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

- [x] Ein zunächst fehlschlagender Main-Test weist nach dem Reload sowie nach Fensterende keine Sessionaktion aus der alten Menüwahl nach.
- [x] Ein gültiger Callback führt die vorhandene Aktion für die ursprüngliche Session-ID auch nach lokalem Fokuswechsel genau einmal aus.
- [ ] Menüeinträge, Texte, Reihenfolge, bestehende Tastaturöffnung und Esc-Fokusrückgabe bleiben unverändert.

## Comments

- 2026-12-11, aus dem bestätigten Grilling zur technischen Terminal- und Session-Integration. Die bestehende Oberfläche ist der Abnahmestand.

- 2026-12-11, Triage im Integrations-Worktree: Entscheidung P1.4, Abnahmematrix zur ursprünglichen Session und zum lebenden Fensterbereich; Abnahmekriterien geprüft. Abhängigkeiten innerhalb dieses Laufs werden vor dem jeweiligen Schreibauftrag integriert.

- 2026-12-11, gebaut in Welle 1 (`812cb481`), Prüfung am Ende.

- 2026-12-11, Geprüfter Stand f55ad96f. npm run check bestanden (7.940 Tests, 31 plattformabhängig übersprungen). quality:change gegen 10cf78cf ohne neue Befunde. Fake Electron 173/190 bestanden. Dieselben 17 Fehlschläge wurden auf der unveränderten Basis reproduziert. Der Routentest verwirft Menüantworten nach Reload und Fensterende. Die gültige Auswahl behält ihre ursprüngliche Session. Öffnung und Esc-Fokusrückgabe am nativen Menü sind noch von Hand zu prüfen.

- 2026-12-11, Windows-x64-Paket `4b0781fb`: UI Automation las die erwarteten Einträge und Kürzel des nativen App-Menüs. Für das getrennte native Session-Kontextmenü konnten Shift+F10 und die Esc-Fokusrückgabe nicht belegt werden. Das Testfenster erhielt im letzten Lauf keinen Windows-Vordergrund. `artifacts/windows-acceptance-4b0781fb/native-ui-stock.log` und `native-ui-final.log`.
