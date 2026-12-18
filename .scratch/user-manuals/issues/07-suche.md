---
stage: build
---

# 07: Alle Handbuchartikel offline durchsuchen

**What to build:** Das Suchfeld über der Artikelliste findet Text in allen Kategorien und öffnet die erste passende Stelle.

**Type:** task

**Blocked by:** 05

**Status:** ready-for-agent

## Ausgangslage

Die Trefferliste folgt dem abgenommenen Beispiel `#suche`. Suchtext und Fundstellen beziehen sich auf den sichtbaren Artikeltext.

[Feature-Spezifikation](../spec.md) · [Abgenommener Clickdummy](../prototype/handbuch/README.md)

## Abnahmekriterien

- [ ] Die Suche durchsucht unabhängig von Auswahl und eingeklappten Kategorien Titel, Überschriften und vollständigen sichtbaren Inhalt einschließlich Tabellen, Code und Hinweisboxen. Groß- und Kleinschreibung spielen keine Rolle.
- [ ] Aktive Sprachfassungen einschließlich englischer Ersatztexte werden genau einmal durchsucht. Beim Sprachwechsel aktualisieren sich die Ergebnisse.
- [ ] Während der Eingabe ersetzen Treffer die Kategorien. Die Liste zeigt Artikelzahl, je Artikel Kategorie, Titel und Textausschnitt mit hervorgehobener Fundstelle. Ohne Treffer erscheint eine verständliche Meldung.
- [ ] Klick oder Tastaturauswahl öffnet die erste Fundstelle. Der Suchtext bleibt stehen. Leeren stellt den vorherigen Aufklappzustand wieder her und lässt den Artikel an der Leseposition.
- [ ] Tests decken einen reinen Fließtexttreffer in einer geschlossenen Gruppe, englischen Ersatz, Sonderzeichen als Suchtext, leere Eingabe und null Treffer ab.

## Comments

- fc7e3c1b5, gebaut in Welle 5, Prüfung am Ende.
- 18.12.2026 · Die gezielten Tests decken unter anderem eingeklappte Gruppen, Formatgrenzen, Ersatzsprache und das Leeren der Suche ab. [PR-Prüfungen auf 03a1e2a73](https://github.com/MichaelKayos/Minimap/actions/runs/50227744405) bestanden. Für die Prüfspalte fehlt ein erfolgreicher lokaler Lauf von `npm run check`. [Fehlerausgabe des lokalen Laufs](01-manifest.md#gemeinsames-prüfprotokoll-für-01-bis-10).
