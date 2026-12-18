---
stage: build
---

# 05: Markdown mit Medien und internen Links lesen

**What to build:** Der Lesebereich zeigt vollständige Markdown-Artikel mit lokalen Bildern und verlinkt weitere Handbuchseiten.

**Type:** task

**Blocked by:** 04

**Status:** ready-for-agent

## Ausgangslage

Die bestehende Markdown-Vorschau unter `src/renderer/src/preview/` maskiert HTML und ersetzt Bilder durch Platzhalter. Für das Handbuch sind ausschließlich die mitgelieferten Medien aufzulösen.

[Feature-Spezifikation](../spec.md) · [Abgenommener Clickdummy](../prototype/handbuch/README.md)

## Abnahmekriterien

- [ ] Überschriften, Hervorhebungen, Listen, Tabellen, Inline-Code, Codeblöcke und die bekannten Hinweisboxen nutzen die Lesestile der App. Breite Inhalte bleiben im Lesebereich bedienbar.
- [ ] Screenshots passen in die Lesespalte, GIFs animieren offline, Alternativtexte bleiben zugänglich. Der Artikel lädt keine fremden Bilder und greift nicht auf Dateien der Umgebung zu.
- [ ] Ein interner Link öffnet die stabile Ziel-ID im Handbuch, aktualisiert Auswahl und Titel und berücksichtigt den Sprachersatz. Die Zielseite beginnt ohne Suchsprung oben.
- [ ] Tests prüfen die Darstellung, den Wechsel über einen relativen Link und die unveränderten Schutzregeln der normalen Dateivorschau.

## Comments

- 41821e6c2, gebaut in Welle 4, Prüfung am Ende.
- 18.12.2026 · Lokale Medien, interne Links und die Schutzregeln der Vorschau sind geprüft. 44d0a2e38 hält den Artikelanfang beim Folgen eines Links trotz aktiver Suche sichtbar. [PR-Prüfungen auf 03a1e2a73](https://github.com/MichaelKayos/Minimap/actions/runs/50227744405) bestanden. Für die Prüfspalte fehlt ein erfolgreicher lokaler Lauf von `npm run check`. [Fehlerausgabe des lokalen Laufs](01-manifest.md#gemeinsames-prüfprotokoll-für-01-bis-10).
