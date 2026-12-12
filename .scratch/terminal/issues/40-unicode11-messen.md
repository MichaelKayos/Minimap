# 40: Unicode-11-Breiten messen

**What to build:** Messen, ob das Addon unicode11 von xterm.js Emoji und andere breite Zeichen in Sessions und Shells richtiger darstellt als die Standardbreiten, und danach entscheiden, ob Minimap es lädt.

**Type:** research

**Status:** ready-for-agent

Research: [Terminals einbetten](../research/terminal-einbettung-best-practices.md), Abschnitt 4, Nr. 15 (VS Code lädt unicode11 als Standard).

## Frage

Verbessert unicode11 die Darstellung in Shells, ohne die Oberfläche von Claude Code in Sessions zu verschieben?

## Abnahmekriterien

- [ ] Messung mit Emoji, CJK und Zeichen mit Variantenwählern in einer Session und einer Shell, mit und ohne unicode11, auf Windows und macOS; Bildschirmfotos im Ticket.
- [ ] Entscheidung steht im Ticket. Geladen wird nur, wenn Shells besser und Sessions nicht schlechter werden; dann ein Folgeticket.
- [ ] Es gibt ein Breitenmodell für alle Terminals im Fenster, nicht eins je Art (entschieden 2026-12-10).


## Comments
