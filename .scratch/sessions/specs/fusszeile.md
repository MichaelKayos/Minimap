---
title: "Einzeilige Kopfzeile und Fußzeile eines Feldes"
description: "Die Kopfzeile eines Session-Feldes wird einzeilig; die Angaben der Session wandern in eine Fußzeile unter dem Terminal, aufgebaut wie die Statuszeile von Claude Code."
---

# Einzeilige Kopfzeile und Fußzeile eines Feldes

Tickets: [65](../issues/65-kopfzeile-einzeilig-fusszeile.md) (Kopfzeilen, erste Zeile der Fußzeile), [66](../issues/66-fusszeile-gespiegelte-zahlen.md) (gespiegelte Zahlen, Einklappen, Titelzeile). Clickdummy: [prototype/fusszeile/](../prototype/fusszeile/README.md).

## Entscheidungen

1. **Kopfzeile in einer Zeile** (2026-12-18): Zeichen, Titel, Status als Wort mit Punkt, rechts Raster-Popup, Vergrößern, ⋯ und ✕. Alles Übrige verlässt die Kopfzeile.
2. **Fußzeile unter dem Terminal** (2026-12-18): Sie zeigt die Angaben der Session wie eine Statuszeile, in Mono, mit `│` als Trenner.
3. **Was die Fußzeile zeigt** (2026-12-18): was Minimap weiß (Anbieter, Model, Worktree mit Zustand und Commits voraus, Subagents, verknüpftes Ticket) und gespiegelt Kontext mit Tokens, Kosten sowie Session- und Wochen-Limit.
4. **Ergänzen und spiegeln** (2026-12-18): Die Fußzeile ergänzt die Statuszeile von Claude Code im Terminal und spiegelt deren Zahlen. Minimap ändert weder die Statuszeile noch die Konfiguration von Claude Code.
5. **Keine Quelle, keine Angabe:** Fehlt eine Zahl (heute: Kontext, Tokens, Kosten, Limits), fällt ihre Angabe weg, ohne „–“. Kontext und Kosten kommen mit `kosten/02` und `kosten/03`; für die Limits klärt [kosten/11](../../kosten/issues/11-quelle-fuer-plan-limits.md) die Quelle.
6. **Balken neutral:** Farbe bleibt Status (DESIGN.md). Ein Limit ab 90 % zeigt ⚠, kräftigeren Balken und fette Zahl, keine Statusfarbe.
7. **Zwei Zeilen, je Feld gemerkt** (2026-12-18): Vorgabe sind zwei Zeilen. Klappt der Nutzer eine Fußzeile ein, merkt sich das Feld das über einen Neustart hinweg.
8. **Aufwand und Board in der Titelzeile des Fensters** (2026-12-18): Aufwand (des aktiven Feldes) und die Zahl zur Prüfung im Board stehen einmal rechts in der Titelzeile des Fensters, nicht in jeder Fußzeile.
9. **Limits erst nach Recherche** (2026-12-18): Woher Session- und Wochen-Limit kommen, klärt kosten/11; ohne zulässige Quelle fehlen sie.
10. **Alle Kopfzeilen einzeilig** (2026-12-18): Nicht nur die Session, auch Shell, Git-Diff, entfernte Branches, Worktree-Diff, leeres Feld und native Session haben eine einzeilige Kopfzeile in derselben Höhe. Die Herkunft der Session bleibt als Angabe in der Fußzeile.
