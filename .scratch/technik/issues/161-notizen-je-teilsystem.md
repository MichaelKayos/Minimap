# 161: Notizen je Teilsystem: Regeln und bekannte Fallen bei Sessions, Terminal, Vertrag

**What to build:** Kurze `CLAUDE.md` in `src/main/sessions/`, `src/main/terminal/` und `src/shared/contract/` mit Regeln und bekannten Fallen, je höchstens 40 Zeilen.

**Type:** task

**Blocked by:** codebase-quality/71

**Status:** ready-for-agent

Plan: [Politur](../../technik/specs/politur.md), Paket 0.7. Belege im [Review](../../../docs/review/foundation-review-2.md).

## Entwurf

Bezug: Review 8.3. **Was:** Kurze `CLAUDE.md` neben dem Code, die Claude Code beim Arbeiten im Ordner lädt: `src/main/sessions/` und `src/main/terminal/` (die Regel „nie zwei Prozesse an einer Session“, wer sie heute durchsetzt, die bekannten Fallen: Anhängen über ein Neuladen, `/clear`, Start-Terminal, Absturz des Helfers), `src/shared/contract/` (Verweis auf das Rezept, Anfrage oder Nachricht). Je Datei höchstens 40 Zeilen; Regeln und Fallen, keine Beschreibung des Codes.

## Abnahmekriterien

- [ ] Drei Dateien; jede Falle nennt Ticket oder Commit, aus dem sie stammt.
- [ ] Nichts darin wiederholt `GLOSSARY.md` oder einen ADR; es verweist.

## Comments

- 2026-12-09, angelegt aus dem Plan Politur, Welle 0.
