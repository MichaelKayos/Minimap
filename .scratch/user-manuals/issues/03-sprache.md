---
stage: build
---

# 03: Artikel in der App-Sprache auswählen

**What to build:** Ein gemeinsamer Artikelkatalog liefert Titel, Gruppe und Inhalt in der jeweils verfügbaren Sprache.

**Type:** task

**Blocked by:** 01

**Status:** ready-for-agent

## Ausgangslage

Navigation, Suche, interne Links und Hilfe greifen über dieselbe ID auf den Katalog zu.

[Feature-Spezifikation](../spec.md) · [Abgenommener Clickdummy](../prototype/handbuch/README.md)

## Abnahmekriterien

- [ ] Pro ID erscheint genau eine Fassung. Bei deutscher App hat Deutsch Vorrang, sonst gilt Englisch. Bei englischer App wird immer Englisch gewählt.
- [ ] Der Katalog liefert die tatsächliche Inhaltssprache und kennzeichnet den Sprachersatz. Titel und Abschnittstexte stammen aus derselben Fassung.
- [ ] Ein Sprachwechsel erhält die aktuelle ID und aktualisiert die Titelliste und den Inhalt. Ein Wechsel des Projektordners verändert das Angebot nicht.
- [ ] Unit-Tests prüfen beide Sprachen, einen rein englischen Artikel, die Reihenfolge je Gruppe und die Auflösung eines Links über eine anderssprachige Zieldatei.

## Comments

- 5a0ab4eee, gebaut in Welle 2, Prüfung am Ende.
- 18.12.2026 · Der Katalog wurde für beide Sprachen, die Ersatzfassung und die Reihenfolge geprüft. [PR-Prüfungen auf 03a1e2a73](https://github.com/MichaelKayos/Minimap/actions/runs/50227744405) bestanden. Für die Prüfspalte fehlt ein erfolgreicher lokaler Lauf von `npm run check`. [Fehlerausgabe des lokalen Laufs](01-manifest.md#gemeinsames-prüfprotokoll-für-01-bis-10).
