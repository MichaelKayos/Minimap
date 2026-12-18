---
stage: build
---

# 02: Die ersten sechs Handbuchartikel veröffentlichen

**What to build:** Die vier Diátaxis-Einstiege erhalten die sechs fachlich geprüften Artikel aus dem Prototyp.

**Type:** task

**Blocked by:** 01

**Status:** ready-for-agent

## Ausgangslage

Ausgangspunkt sind die Markdown-Dateien in `prototype/handbuch/articles/`. Die produktiven Dateien und Bilder gehören ins Repo außerhalb von `.scratch/`.

[Feature-Spezifikation](../spec.md) · [Abgenommener Clickdummy](../prototype/handbuch/README.md)

## Abnahmekriterien

- [ ] Das Manifest enthält Tutorial `first`, Anleitungen `move` und `review`, Referenzen `fields` und `sessions` sowie Erklärung `board`. Die Titel stammen aus der jeweiligen ersten H1.
- [ ] Das Tutorial führt vom Anlegen eines Tickets über die Triage bis zur Prüfung. Anleitungen und Referenzen stimmen mit den tatsächlichen Befehlen, Statuswerten und Bewegungsregeln des Boards überein.
- [ ] Alle sechs Artikel liegen auf Englisch vor, die fünf im Entwurf übersetzten Artikel auch auf Deutsch. `review` bleibt das Beispiel für die englische Ersatzfassung.
- [ ] Screenshot und animiertes GIF mit Beispieldaten haben aussagekräftige Alternativtexte. Die Anleitung erklärt die im GIF sichtbare Sperre vor der Triage. Tabellen, Code, Hinweisboxen und Querverweise sind enthalten.
- [ ] Eine kurze Pflegeanleitung erklärt neue Artikel, stabile IDs, Übersetzungen, relative Links, Medien und lokale Build-Prüfung. Das echte Manifest besteht die Prüfung aus 01.

## Comments

- d462bce55, gebaut in Welle 2, Prüfung am Ende.
- 18.12.2026 · Sechs Artikel in elf Sprachfassungen. Der Übergabeartikel ist bewusst nur auf Englisch verfügbar. Die Abbildungen zeigen das deutsche Beispielprojekt. [PR-Prüfungen auf 03a1e2a73](https://github.com/MichaelKayos/Minimap/actions/runs/50227744405) bestanden. Für die Prüfspalte fehlt ein erfolgreicher lokaler Lauf von `npm run check`. [Fehlerausgabe des lokalen Laufs](01-manifest.md#gemeinsames-prüfprotokoll-für-01-bis-10).
