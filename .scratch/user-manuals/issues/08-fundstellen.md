---
stage: build
---

# 08: Zwischen Fundstellen im Artikel wechseln

**What to build:** Lesende sehen alle Treffer im geöffneten Artikel und wechseln zwischen ihnen, während die Suche handbuchweit bleibt.

**Type:** task

**Blocked by:** 06, 07

**Status:** ready-for-agent

## Ausgangslage

Die Treffersteuerung gehört in die Kopfzeile des Lesebereichs. Die Gliederung rechts folgt dem angesprungenen Abschnitt.

[Feature-Spezifikation](../spec.md) · [Abgenommener Clickdummy](../prototype/handbuch/README.md)

## Abnahmekriterien

- [ ] Alle Vorkommen des Suchbegriffs sind markiert. Der aktuelle Treffer hebt sich zusätzlich ab. Die Anzeige nennt Position und Gesamtzahl des aktuellen Artikels.
- [ ] Vorheriger und nächster Treffer sowie Eingabe und Umschalt+Eingabe im Suchfeld wechseln in beide Richtungen mit Umlauf. Bei null Treffern im Artikel sind die Pfeile deaktiviert.
- [ ] Der Sprung zeigt die Fundstelle und markiert den zugehörigen Abschnitt rechts. Beispiel aus dem Tutorial ist die Suche nach „Prüfkriterium“.
- [ ] Eine geänderte Suche oder ein Artikelwechsel berechnet Markierungen und Zähler neu. Leeren entfernt beides ohne Lesesprung. Links und Formatierungen bleiben bedienbar.
- [ ] Tests prüfen mehrere Vorkommen, die Grenzen des Umlaufs, einen Artikel ohne Treffer und die Übereinstimmung von Suchergebnis, Hervorhebung und Gliederung.

## Comments

- b7f3bb1f2, gebaut in Welle 6, Prüfung am Ende.
- 18.12.2026 · Die Navigation per Eingabe und Umschalt+Eingabe wurde geprüft. Escape bleibt seit 44d0a2e38 im Handbuch. [PR-Prüfungen auf 03a1e2a73](https://github.com/MichaelKayos/Minimap/actions/runs/50227744405) bestanden. Für die Prüfspalte fehlt ein erfolgreicher lokaler Lauf von `npm run check`. [Fehlerausgabe des lokalen Laufs](01-manifest.md#gemeinsames-prüfprotokoll-für-01-bis-10).
