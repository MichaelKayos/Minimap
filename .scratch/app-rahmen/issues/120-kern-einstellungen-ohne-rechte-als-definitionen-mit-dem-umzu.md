# 120: Kern-Einstellungen ohne Rechte als Definitionen, mit dem Umzug der alten Schlüssel

**What to build:** Die 22 Einstellungen des Kerns aus `CORE_SETTINGS`, die keine Rechte tragen, werden Definitionen der Schicht. Das Ticket baut den Umzug, der alte Schlüssel einmal vorwärts in den Namensraum ihres Besitzers bringt; die Folgetickets hängen ihre Schlüssel als Schritte an.

**Type:** task

**Blocked by:** 118, 116

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 7 · Entscheidungen 82, 106, 131

**Anforderungen:** A14, A15, A28

Zeilen der Einordnung (22 von 67): `markdownSelection`, `markdownLinkPreview`, `markdownShortCode`, `markdownDoubleClick`, `markdownHistory`, `markdownReader`, `autoSave`, `language`, `ribbonExpanded`, `ribbonOrder`, `ribbonHidden`, `defaultProvider`, `preferredSessionKind`, `providerActions`, `claudeSafeMode`, `setupAutoOffer`, `contextThresholds`, `closeButton`, `mcpEndpointPort`, `ollamaPort`, `ollamaModel`, `ollamaContexts`. Tabelle: [Einordnung der Profildateien](../../architecture/research/einordnung/d-profildateien.md). `defaultProvider` und `preferredSessionKind` bleiben zwei Definitionen; ob sie im Standardziel der Anbieter aufgehen, ist nicht entschieden (Frage 15 der Einordnung). Die übrigen Schlüssel von `settings.json`: 133 (9 mit Rechten), 136 (`ollamaFolderModels`), 134 und 135 (27 Schlüssel, die keine Einstellung sind), erweiterungen/94 (4 der Kern-Erweiterungen).

## Abnahmekriterien

- [ ] Jeder der 22 Schlüssel aus dem Hinweis hat eine Definition mit Geltung `app` und mit Art, Vorgabe und Grenzen aus `CORE_SETTINGS`.
  - Prüfung: standard · Test gegen Tabelle A der Einordnung · manual
- [ ] Der Umzug läuft einmal, mit Sicherung der alten Datei; ein zweiter Lauf ändert nichts, und ein Abbruch mittendrin lässt die alte Datei gültig (A28).
  - Prüfung: critical · Test mit Profilen alter Form unter `fixtures/` und einem Abbruch · manual
- [ ] Kein Wert geht verloren: Jeder Schlüssel des alten Profils hat danach denselben Wert unter seinem neuen Namen.
  - Prüfung: critical · Test vergleicht vor und nach dem Umzug · manual
- [ ] Der Umzug besteht aus Schritten je Gruppe von Schlüsseln, jeder mit eigener Fassung; ein Folgeticket fügt einen Schritt hinzu, ohne einen gelaufenen zu ändern.
  - Prüfung: standard · Test: Ein Profil alter Form durchläuft zwei Schritte nacheinander und jeden einzeln · manual

## Comments
