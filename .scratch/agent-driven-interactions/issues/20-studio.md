---
stage: verify
---

# 20: Austausch mit Design Studio ermöglichen

**What to build:** Erlaube den beidseitigen Austausch einer konkreten Fassung mit dem Design Studio. Teste Herkunft und Entzug aller Prüfrechte beim Kopieren.

**Type:** task

**Blocked by:** 18

**Status:** needs-triage

Plan: [Q46, Q81](../specs/entscheidungen.md) · [Auftrag 20](../specs/uebergabe.md#auftrag-20) · [Systemgrenzen](../specs/architektur.md) · [Abnahme](../specs/umsetzung.md#gemeinsame-abnahme)

## Abnahmekriterien

- [x] Eine gewählte Fassung öffnet sich als Studio-Prototyp mit nachvollziehbarer Herkunft.
- [ ] Ein Studio-Stand wird als neue Interaktion angeboten. Die Ausgangsfassung bleibt unverändert.
- [x] Prüfzugänge und Berechtigungen wechseln nicht mit dem Inhalt.

## Comments

**2026-12-21, Übergabe (implement-feature):** Kriterien geprüft, Ticket in der Prüfspalte. Belege: K1 `src/main/interaction-frame/studio-exchange.ts`, `tests/unit/main/ipc/plugins/interactions/studio-exchange.test.ts:13`, Herkunft mit Version, Zeit und Titel der Ausgangsfrage `studio-rows.node.test.ts:107/118` (B18, 9b0040066); K2 `studio-exchange.test.ts:65` und `studio-roundtrip.test.ts:33` (Paket mit mehreren Dateien kommt vollständig zurück, B6/9aeec6f3d, 6bd56aae9); K3 `studio-exchange.test.ts:13/65`, ohne Session oder Bindung `unauthorized` (`:98`). Entscheidungen: Die Paketregel ist eng gelockert, `imports/<Prototyp>` unter dem Punktordner gilt nur bei `answer: frame` als Paket, sonst geht der Stand als Inline-HTML (`tests/unit/shared/interactions/studio-exchange.test.ts:56/61`); das bestätigt der Nutzer noch. Offen: K2 nur teilweise, weil der Rückweg bei Worktree-Sessions scheitert: Die Kopie ins Studio landet in der Umgebung, das Angebot liest den Stand im Arbeitsordner der Session (B6, `studio-exchange.ts:262–264`). Endstand siehe unten.

Endstand auf feature/agent-driven-interactions (9e84d00a5): npm run check — Tests 25473 grün, Typecheck/Lint grün, Einstiegsbudget nach Fix 948945 von 960203 Bytes; npm run quality grün (dead-code, Zyklen, Grenzen, Duplikate, Komplexität/CRAP mit frischer Coverage); E2E fake parallel bis auf Zwischenablage-Fälle grün (Windows-Zwischenablage auf dem Rechner gesperrt, Get-Clipboard scheitert ebenfalls; im Lauf davor grün), Lastfälle einzeln grün, E2E real 32/32.
