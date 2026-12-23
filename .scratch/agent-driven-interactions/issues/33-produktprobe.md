---
stage: verify
---

# 33: Leselast und Entscheidungsqualität vergleichen

**What to build:** Vergleiche mit freiwilligen Teilnehmern Chat, kompakte Liste und geführte Ansicht anhand desselben Nutzungsprotokolls. Dokumentiere Grenzen und beobachtete Fehler getrennt.

**Type:** research

**Blocked by:** 16, 29, 30

**Status:** needs-triage

Plan: [E1–3, Q81](../specs/entscheidungen.md) · [Auftrag 33](../specs/uebergabe.md#auftrag-33) · [Fachregeln](../specs/fuehrung.md) · [Abnahme](../specs/umsetzung.md#gemeinsame-abnahme)

## Abnahmekriterien

- [ ] Reihenfolge, Unterbrechung, abhängige Frage und schwache Empfehlung sind im Testplan enthalten. Die Teilnahme erfolgt bewusst und ohne Mitschnitt privater Inhalte.
- [ ] Der Bericht erfasst neben Zeit auch Fehlentscheidungen, übersehene Risiken, Wiederaufnahme und Belegsuche. Quizwissen wird mit Abstand geprüft.
- [ ] Ergebnisse trennen Beobachtung und Interpretation. Mehr übersehene Folgen werden bei kürzerer Dauer nicht als Verbesserung gewertet.

## Comments

**2026-12-21, Übergabe (implement-feature):** Kriterien geprüft, Ticket in der Prüfspalte. Kein Kriterium abgehakt: alle drei brauchen eine Person (freiwillige Teilnehmer, Durchführung und Auswertung). Vorhanden ist nur die Skizze im [Fachplan](../specs/fuehrung.md#produktprobe) mit Reihenfolge, Unterbrechung, abhängigem Zweig und schwacher Empfehlung; ein ausgearbeiteter Testplan, Einwilligung ohne Mitschnitt privater Inhalte, Bericht und Trennung von Beobachtung und Interpretation fehlen. Die Bausteine aus 16, 29 und 30 sind dafür auf dem Branch vorhanden (30/3 bleibt dort offen). Kriterien 1–3 offen, braucht eine Person. Endstand auf feature/agent-driven-interactions (9e84d00a5): npm run check — Tests 25473 grün, Typecheck/Lint grün, Einstiegsbudget nach Fix 948945 von 960203 Bytes; npm run quality grün (dead-code, Zyklen, Grenzen, Duplikate, Komplexität/CRAP mit frischer Coverage); E2E fake parallel bis auf Zwischenablage-Fälle grün (Windows-Zwischenablage auf dem Rechner gesperrt, Get-Clipboard scheitert ebenfalls; im Lauf davor grün), Lastfälle einzeln grün, E2E real 32/32.
