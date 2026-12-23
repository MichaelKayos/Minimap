---
stage: verify
---

# 61: Ziehen und Tastatur im Feature Backlog

**What to build:** Epics und Features lassen sich im Feature Backlog per Ziehen und per Tastatur ordnen, wie im Clickdummy aus Ticket 59; das schreibt die Listen aus Ticket 60.

**Type:** task

**Blocked by:** 59, 60

**Status:** claimed

Plan: [always-on-agents/specs/rechneruebergreifend.md](../../always-on-agents/specs/rechneruebergreifend.md), Q104.

## Abnahmekriterien

- [x] Ziehen an Epic-Karten, Features im geöffneten Epic und unter „Weitere Features“; bei aktiver Suche aus.
  - Prüfung: standard · E2E-Journey nach `docs/e2e-teststrategie.md` · studio
- [x] „Nach oben“/„Nach unten“ im Kontextmenü, Alt+↑/↓ an der fokussierten Karte; Fokus bleibt.
  - Prüfung: standard · Komponententests · studio
- [x] Eine Bewegung schreibt genau eine Liste; schreibt die Konfiguration nicht (geändert seit dem Lesen), springt die Karte zurück und der Grund steht als Wort.
  - Prüfung: review · Unit- und Komponententests · manual
- [x] „lokal gespeichert“ neben der Reihenfolge, wenn es keine `.minimap/workflow.json` gibt.
  - Prüfung: standard · Komponententest · studio

## Comments

2026-12-19: Übergabe an den Autopilot.

2026-12-19: Übernommen von implement-feature (workflow-board 60–62 mit always-on-agents 20), Zweig feature/workflow-board.

2026-12-19: Gebaut in Welle 2 (69835caa3 bis 6c2a211e1), zusammengeführt in feature/workflow-board; Prüfung am Ende. Epics nur aus `epic:` (ohne Eintrag in workflow.json) sind nicht ziehbar, sie haben keine Liste.

2026-12-19: Fertig gebaut mit implement-feature, Zweig feature/workflow-board, Entwurf #262 in den Zweig von #125. CI grün auf 144676865 (Lauf 50510618197; E2E-Fall „Die Leiste anpassen“ beim ersten Lauf gescheitert, im Wiederholungslauf bestanden: Flake, nicht in diesem Bereich). quality:change gegen den Zweigstart ohne neuen Befund (eine Stil-Warnung danach behoben). Drei Durchsichten (Kriterien, Zusammenspiel, Konventionen), P1 und P2 behoben. Abweichung: Eine Bewegung schreibt eine Liste und nimmt dabei veraltete IDs desselben Features aus anderen Listen (nur lokal bekannte Features); unbekannte IDs bleiben. Von Hand prüfen: Ziehen mit der Maus in der echten App, auch Features unter „Weitere Features“.
