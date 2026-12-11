---
stage: build
---

# 55: Letzte gültige Anordnung bei Lade- und Schreibfehlern erhalten

**What to build:** Bei fehlgeschlagenem oder unvollständigem Laden sowie fehlgeschlagenem Schreiben bleibt die letzte gültige gespeicherte Anordnung erhalten.

**Type:** task

**Status:** ready-for-agent

Priorität P3. [Bestätigter Plan](../../terminal/research/terminal-session-p3-wiederherstellung.md).

## Entwurf

Den vorhandenen Layout-Store und AppData verwenden. Fehlt ein Ergebnis oder ist es noch nicht autoritativ, darf es kein leeres Speichern auslösen. Eine fehlgeschlagene Revision zählt intern nicht als bestätigt. Bezug: `app-rahmen/43`, `app-rahmen/46`, `terminal/48`.

## Abnahmekriterien

- [ ] Renderer- und Main-Tests unterscheiden fehlendes, ausstehendes, beschädigtes, erfolgreich geladenes und ausdrücklich geleertes Layout. Nur ein gültiger Leerstand darf den bisherigen Eintrag löschen.
- [ ] Fehler beim Schreiben, verspätete Revision und Scope-Dispose erhalten die letzte lesbare Fassung. Der bestehende Quit bleibt zeitlich begrenzt.
- [ ] Die vorhandene Anordnung, gespeichertes Dateiformat und Auflösung aktueller Shell-Referenzen bleiben kompatibel. Ein Kaltstart erzeugt keine Shell aus alten Layoutdaten.

## Comments

- 2026-12-11, aus dem bestätigten Grilling zur technischen Terminal- und Session-Integration. Die bestehende Oberfläche ist der Abnahmestand.

- 2026-12-11, Triage im Integrations-Worktree: Entscheidung P3.1 Nr. 1–3; Abnahmekriterien geprüft. Abhängigkeiten innerhalb dieses Laufs werden vor dem jeweiligen Schreibauftrag integriert.

- 2026-12-11, gebaut in Welle 4 (bbd39389), Prüfung am Ende.
