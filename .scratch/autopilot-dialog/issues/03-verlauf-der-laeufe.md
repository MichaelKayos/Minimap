---
stage: verify
---

# 03: Verlauf der Läufe

**Früher:** `always-on-agents/07`

**What to build:** Ein lokales Protokoll hält je Lauf Ticket, Session, Worktree, Start, Ende und Ergebnis als Wort fest.

**Type:** task

**Blocked by:** always-on-agents/04

**Status:** ready-for-agent

Plan: [spec.md](../../always-on-agents/spec.md), Q21, Q22, Q33.

## Abnahmekriterien

- [x] Ergebnis als Wort aus einer geschlossenen Menge: *läuft*, *in Prüfung*, *Check rot*, *braucht dich*, *hängengeblieben*, *Vorbereitung gescheitert*, *Start gescheitert* (Q21, Q33).
- [x] Gespeichert im Benutzerdatenordner je Ordner, gelesen mit einem Valibot-Schema; begrenzt auf die letzten Einträge.
- [x] Lesbar für `dreaming-and-agentic-improvement` über eine beschriebene Struktur; kein Zeitplan in diesem Bereich (Q22).
- [x] Unit-Tests für Schreiben, Lesen und Begrenzen.

## Comments

**2026-12-11:** gebaut in Welle 3 auf `feature/always-on-agents` (Commits `d17c31bd`, `d1c9db4c`, `99af872c`, `86dee98c`), Prüfung am Ende.

**2026-12-11, Prüfung am Ende (implement-feature):** auf `feature/always-on-agents` `npm run check` grün (668 Dateien, 8079 Tests, Coverage, Build, Budget, quality); `npm run quality:change -- --base 3a6a769d` ohne neue Befunde; Fake-E2E 182 bestanden, die zwei roten Fälle (14 Anordnung, 15 Tastatur) zählten den neuen Knopf „Autopilot“ nicht mit, angepasst und einzeln grün. Reviews (Spec, Integration, Standards) ohne P0, alle P1 behoben; Verbesserungs- und Polierdurchgang gemacht. Von Hand prüfen: Autopilot in der echten App einschalten, ein Ticket aus Ready bis in die Prüfspalte laufen lassen, Vertrauensabfrage von Claude im neuen Worktree-Ordner beobachten.

**2026-12-11:** Kriterium *Check rot* erfüllt seit Ticket 10 (Q41); abgehakt nach der Review.
