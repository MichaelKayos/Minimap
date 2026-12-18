---
stage: build
---

# 10: Hilfe aus Sessions, Feature Backlog und Board öffnen

**What to build:** Drei Hilfe-Symbole öffnen direkt den passenden Artikel und führen mit Zurück an die Ausgangsstelle.

**Type:** task

**Blocked by:** 02, 08, 09

**Status:** ready-for-agent

## Ausgangslage

Vorbild sind die Fragezeichen im Clickdummy. Die Zuordnung erfolgt in den jeweiligen Komponenten über stabile Artikel-IDs.

[Feature-Spezifikation](../spec.md) · [Abgenommener Clickdummy](../prototype/handbuch/README.md)

## Abnahmekriterien

- [ ] Das Fragezeichen neben Sessions öffnet `sessions`, neben Feature Backlog `first` und am Workflow-Board `move`. Der Einstieg überspringt die Handbuchstartseite und ist frei von früheren Suchfiltern.
- [ ] Alle drei Symbole sind per Tastatur erreichbar, haben lokalisierte funktionsbezogene Namen und lassen die übrigen Aktionen in der Kopfzeile bedienbar. Ein Test prüft die Ziel-IDs gegen das ausgelieferte Manifest.
- [ ] Nach Artikellink und Suchsprung genügt einmal Zurück. Ein zuvor gesetzter Sessionfilter oder eine Board-Suche bleibt erhalten, der Fokus kehrt zum Auslöser zurück.
- [ ] Eine E2E-Journey nach der Teststrategie prüft Hilfe, Suche, Artikellink, Zurück und den englischen Ersatz offline mit Beispieldaten. Die Ansicht bei 1280, 1030 und 700 px mit dem abgenommenen Entwurf vergleichen.

## Comments

- d657e2892, gebaut in Welle 7, Prüfung am Ende.
- 18.12.2026 · Die Offline-Journey prüft die Rückkehr zum gefilterten Board mit Tastaturfokus. Sie bestand nach fdea83558 im zweiten Linux-Teillauf. [PR-Prüfungen auf 03a1e2a73](https://github.com/MichaelKayos/Minimap/actions/runs/50227744405) bestanden. Für die Prüfspalte fehlt ein erfolgreicher lokaler Lauf von `npm run check`. [Fehlerausgabe des lokalen Laufs](01-manifest.md#gemeinsames-prüfprotokoll-für-01-bis-10).
