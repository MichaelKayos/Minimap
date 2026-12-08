# 08: Preise in der App bearbeiten

**What to build:** Der Knopf „Preise“ der Kostenseiten öffnet einen Dialog mit der Preistabelle je Modell. Dort lassen sich eigene Werte eintragen; sie landen in `prices.json` im Benutzerdatenordner.

**Type:** task

**Blocked by:** 03, 06

**Status:** needs-triage

## Abnahmekriterien

- [ ] Der Dialog zeigt je Modell die Preise je Million Tokens für Eingabe, Ausgabe, Cache schreiben (5 min und 1 h) und Cache lesen. Er nennt Stand und Quelle der eingebauten Tabelle und markiert eigene Werte und Modelle mit unbekanntem Preis.
- [ ] „Übernehmen“ schreibt nur die geänderten Werte nach `prices.json` und rechnet die offenen Seiten neu. „Eingebaute Werte“ nimmt eigene Werte eines Modells zurück.
- [ ] Ungültige Eingaben (keine Zahl, negativ) und halb ausgefüllte Zeilen zeigen eine Meldung, die Felder sind als ungültig markiert, und „Übernehmen“ ist dann gesperrt. Komma und Punkt gelten beide als Dezimalzeichen.
- [ ] Öffnet man den Dialog über „Preis eintragen“, ist die Zeile dieses Modells hervorgehoben und ihr erstes Feld fokussiert.
- [ ] Ob es diesen Dialog überhaupt gibt oder nur die Datei, entscheidet der Nutzer nach dem Klick-Dummy. Ohne Dialog wird dieses Ticket `wontfix`.
- [ ] Deutsch und Englisch, Komponententests.

## Comments

- 2026-12-08: Ersetzt „Verbrauch der Session an Kachel und Session-Baum“. Der Nutzer will an Kacheln und im Session-Baum keine Kosten.
