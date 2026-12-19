---
stage: build
---

# 08: Preise in der App bearbeiten

**What to build:** Der Knopf „Preise konfigurieren“ der Übersicht „Kosten“ öffnet einen Dialog mit der Preistabelle je Modell. Dort lassen sich eigene Werte eintragen; sie landen in `prices.json` im Benutzerdatenordner.

**Type:** task

**Blocked by:** 03, 06

**Status:** ready-for-agent

## Abnahmekriterien

- [ ] Der Dialog zeigt je Modell die Preise je Million Tokens für Eingabe, Ausgabe, Cache schreiben (5 min und 1 h) und Cache lesen. Er nennt Stand und Quelle der eingebauten Tabelle und markiert eigene Werte und Modelle mit unbekanntem Preis.
- [ ] „Übernehmen“ schreibt nur die geänderten Werte nach `prices.json` und rechnet die offenen Seiten neu. „Eingebaute Werte“ nimmt eigene Werte eines Modells zurück.
- [ ] Ungültige Eingaben (keine Zahl, negativ) und halb ausgefüllte Zeilen zeigen eine Meldung, die Felder sind als ungültig markiert, und „Übernehmen“ ist dann gesperrt. Komma und Punkt gelten beide als Dezimalzeichen.
- [ ] Öffnet man den Dialog über „Preis eintragen“, ist die Zeile dieses Modells hervorgehoben und ihr erstes Feld fokussiert.
- [ ] Der Knopf „Preise konfigurieren“ steht im Kopf der Übersicht „Kosten“, ruhig gestaltet wie „Workflow konfigurieren“ der Feature-Liste. Die Links „Preis eintragen“ auf allen Kostenseiten öffnen denselben Dialog.
- [ ] Deutsch und Englisch, Komponententests.

## Comments

- 2026-12-19: Gebaut in Welle 4 (implement-feature), Commits `24e374568`, `b8836b2df` auf `worktree-kosten-felder`. Zusätzlich die lesende Anfrage `costs.prices`. „Eingebaute Werte“ je Zeile statt eines Knopfs für alle (das Ticket verlangt das Zurücknehmen je Modell). Knopf und Links auf der Seite setzt 06. Prüfung am Ende.

- 2026-12-08: Ersetzt „Verbrauch der Session an Kachel und Session-Baum“. Der Nutzer will an Kacheln und im Session-Baum keine Kosten.
- 2026-12-08: Entschieden: Preise werden in der App per Dialog bearbeitet, nicht nur in `prices.json`. Die Kostenseite bekommt dafür den Knopf „Preise konfigurieren“.
