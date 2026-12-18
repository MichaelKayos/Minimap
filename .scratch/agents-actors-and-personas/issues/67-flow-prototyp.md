# 67: Aus einem verzweigten User Flow einen spielbaren Prototyp erstellen

**What to build:** Können Beteiligte aus einer gespeicherten Fassung direkt einen Prototyp erzeugen, Entscheidungen unter gleichen Bedingungen wiederholen und frühere Fassungen vergleichen?

**Type:** prototype

**Status:** needs-info

[Flow-Editor](66-flow-verzweigungen.md) · [Elementfeedback](62-elementfeedback.md) · [Browserprobe](../../design-studio/prototype/produktstudio-gesamt/README.md#vom-flow-zum-spielbaren-prototyp)

## Abnahmekriterien

- [ ] Ein Klick übernimmt alle erreichbaren Schritte, Verzweigungen, gemeinsamen Ziele und Rücksprünge in eine spielbare Fassung.
- [ ] Der Prototyp verweist auf den richtigen Flow mit Variante und Version. Erneutes Öffnen derselben Quelle dupliziert den Prototyp nicht.
- [ ] Die Oberfläche erlaubt Scannen, Bearbeiten einer Notiz und Ändern der Warenkorbmenge. Freie Schritte zeigen Texte und Aktionen aus dem Flow.
- [ ] „Wege“ zeigt Verlauf, aktuellen Schritt, offene und gespielte Ausgänge. Ein Sprung zu einer besuchten Entscheidung stellt Eingaben und Zustand wieder her, auch aus einem anderen Zweig.
- [ ] Eine geänderte Flow-Fassung erzeugt eine weitere Prototyp-Version. Die ältere bleibt mit Spielstand und Quellverweis erreichbar.
- [ ] Kommentare am Prototyp referenzieren das gewählte Element im richtigen Schritt. Die Vorschau verändert den laufenden Test nicht.
- [ ] „Im Flow testen“ bleibt im Diagramm. „Anderen Weg ausprobieren“ führt im Spiel zur letzten Entscheidung. Ein Neustart bleibt in der Werkzeugleiste erreichbar.
- [ ] „Zum Flow“ und zurück erhält genau die gewählte Prototyp-Version samt Spielstand, auch wenn mehrere Versionen dieselbe Quelle haben.
- [ ] Freigegebene Anpassungen an unveränderten Elementen folgen dem Element bei Positionswechseln. Unklare Änderungen erscheinen zur Prüfung und werden nicht still angewendet.

## Vor der App-Umsetzung klären

- Welche stabilen Element-IDs und fachlichen Kriterien braucht die produktive Zuordnung über mehrere Revisionen?
- Welche Spielstände, Variablen und Testdaten bleiben nach einem Neustart erhalten?
- Wie lässt sich für eigene Screens festlegen, welche Eingaben ein Schritt braucht und welche Systemreaktion er auslöst?

## Comments

17.12.2026 · I35 ist im gemeinsamen Clickdummy erprobbar. Die Browserprobe hält die erzeugten Versionen im Tab und verwendet für die Demos lokale Zustände. Ein produktiver Generator und ein gemeinsamer Projektspeicher stehen noch aus.

17.12.2026 · [Unabhängige Impeccable-Review und Nachprüfung](../research/flow-prototyp-review.md). Die Browserprobe vergleicht beim Übertragen freigegebener Beschriftungen auch die Ziele. Änderungen an dynamischen Inhalten erfordern im Zweifel eine neue Zuordnung.
