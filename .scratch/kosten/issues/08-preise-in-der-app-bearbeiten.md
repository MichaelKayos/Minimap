---
stage: verify
---

# 08: Preise in der App bearbeiten

**What to build:** Der Knopf „Preise konfigurieren“ der Übersicht „Kosten“ öffnet einen Dialog mit der Preistabelle je Modell. Dort lassen sich eigene Werte eintragen; sie landen in `prices.json` im Benutzerdatenordner.

**Type:** task

**Blocked by:** 03, 06

**Status:** ready-for-agent

## Abnahmekriterien

- [x] Der Dialog zeigt je Modell die Preise je Million Tokens für Eingabe, Ausgabe, Cache schreiben (5 min und 1 h) und Cache lesen. Er nennt Stand und Quelle der eingebauten Tabelle und markiert eigene Werte und Modelle mit unbekanntem Preis.
- [x] „Übernehmen“ schreibt nur die geänderten Werte nach `prices.json` und rechnet die offenen Seiten neu. „Eingebaute Werte“ nimmt eigene Werte eines Modells zurück.
- [x] Ungültige Eingaben (keine Zahl, negativ) und halb ausgefüllte Zeilen zeigen eine Meldung, die Felder sind als ungültig markiert, und „Übernehmen“ ist dann gesperrt. Komma und Punkt gelten beide als Dezimalzeichen.
- [x] Öffnet man den Dialog über „Preis eintragen“, ist die Zeile dieses Modells hervorgehoben und ihr erstes Feld fokussiert.
- [x] Der Knopf „Preise konfigurieren“ steht im Kopf der Übersicht „Kosten“, ruhig gestaltet wie „Workflow konfigurieren“ der Feature-Liste. Die Links „Preis eintragen“ auf allen Kostenseiten öffnen denselben Dialog.
- [x] Deutsch und Englisch, Komponententests.

## Comments

- 2026-12-19: Gebaut in Welle 4 (implement-feature), Commits `24e374568`, `b8836b2df` auf `worktree-kosten-felder`. Zusätzlich die lesende Anfrage `costs.prices`. „Eingebaute Werte“ je Zeile statt eines Knopfs für alle (das Ticket verlangt das Zurücknehmen je Modell). Knopf und Links auf der Seite setzt 06. Prüfung am Ende.

- 2026-12-08: Ersetzt „Verbrauch der Session an Kachel und Session-Baum“. Der Nutzer will an Kacheln und im Session-Baum keine Kosten.
- 2026-12-08: Entschieden: Preise werden in der App per Dialog bearbeitet, nicht nur in `prices.json`. Die Kostenseite bekommt dafür den Knopf „Preise konfigurieren“.

- 2026-12-19: Fertig gebaut (implement-feature). CI grün: Lauf [50486303561](https://github.com/MichaelKayos/Minimap/actions/runs/50486303561) auf `0017f429c`. Nach dem Review: Texte des Preisdialogs geglättet, Feinschliff (`5d4ae8b5a`, `b3cc85b2b`); dieselbe Wahl im Kopf statt zweier gleicher Komponenten (`f67968f43`). Bekannte Grenzen: „Eingebaute Werte“ je Zeile statt eines Knopfs für alle; Duplikat `CostMachineDialog.vue` und `ShellRenameDialog.vue` (fallow zeigt es, blockiert nicht). Von Hand prüfen: Preise-Dialog mit einer eigenen `prices.json`, „Preis eintragen“ von einer Kostenseite.
- 2026-12-19, Review: zurückgeben — Über „Preise konfigurieren“ zeigt der Dialog nur eingebaute und eigene Modelle, Modelle der Sessions ohne Preis (etwa claude-neu-1) fehlen und sind nicht als „Preis unbekannt“ markiert (price-form.ts:60-76, CostPricesDialog.vue:53), anders als im Kriterium und im Klickdummy, und erscheinen nur einzeln über „Preis eintragen“.
- 2026-12-19: Nach der Rückgabe behoben (`bf789e557`): „Preise konfigurieren“ listet jedes Modell der aktuellen Kosten ohne Preis einmal als Zeile „Preis unbekannt“ (`unpricedModels` in `money.ts`). CI grün: Lauf [50495083253](https://github.com/MichaelKayos/Minimap/actions/runs/50495083253) auf `89ec08605`. Bekannte Grenze (aus 03): Der Dialog kennt keinen Provider; ein eigener Wert gilt für alle Provider.
- 2026-12-19, Review: abnehmen — „Preise konfigurieren“ listet jetzt jedes Modell der Kosten ohne Preis einmal als Zeile „Preis unbekannt“ (`unpricedModels` in `money.ts`, `priceRows` je `modelKey`), „Preis eintragen“ hebt weiter seine Zeile hervor und fokussiert sie ohne doppelte Zeile, und die übrigen Kriterien sind mit Komponententests in Deutsch und Englisch belegt.
