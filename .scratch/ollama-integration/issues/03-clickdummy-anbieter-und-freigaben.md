# 03: Clickdummy: Ollama in Startdialog, Chat und Werkzeugfreigaben

**What to build:** Einen Clickdummy der entschiedenen Oberfläche bauen: Ollama in der Anbieterauswahl mit Modell und Fähigkeiten, Zustände von Ollama als Wort, der Chat mit Werkzeugaufrufen und ihren Freigaben.

**Type:** prototype

**Blocked by:** 02

**Status:** resolved

## Abnahmekriterien

- [x] Clickdummy unter `.scratch/ollama-integration/prototype/ollama/` aus den echten Komponenten, gebaut mit `npm run clickdummy:build`.
- [x] Er zeigt die Zustände „nicht installiert“, „läuft nicht“, „kein Modell mit Werkzeugen“ und „bereit“, jeweils auch als Wort.
- [x] Die Abnahme durch den Nutzer steht in der Spec.

## Comments
- 2026-12-19: Runde 1 gebaut, [Clickdummy und Hash-Links](../prototype/ollama/README.md). Dialog und Chat aus echten Komponenten, Freigabe mit „Für diese Session erlauben“ durchgeklickt; Absturz- und Kontextgrund noch allgemein.
