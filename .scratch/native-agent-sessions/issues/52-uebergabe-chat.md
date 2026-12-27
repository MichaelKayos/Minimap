---
stage: verify
---

# 52: Übergabe im Gespräch vorbereiten

**What to build:** Biete aus dem Verlauf eine Vorschau für die Übergabe ausgewählter Ergebnisse und Belege an. Nutze einen Testempfänger ohne echten Versand.

**Type:** task

**Blocked by:** 49

**Status:** needs-triage

Plan: [E6, Q81](../../agent-driven-interactions/specs/entscheidungen.md) · [Auftrag N52](../../agent-driven-interactions/specs/uebergabe.md#chat-52) · [Chat und Composer](../../agent-driven-interactions/specs/chatverlauf.md) · [Abnahme](../../agent-driven-interactions/specs/umsetzung.md#gemeinsame-abnahme)

## Abnahmekriterien

- [x] Die Vorschau enthält nur gewählte Inhalte und Quellen mit Ziel und Versionsbezug.
- [ ] Abbrechen verändert weder Dokument noch Empfänger. Ein geänderter Stand verlangt erneute Prüfung.
- [x] Ein Fake bestätigt den gewählten Umfang genau einmal. Private Quizantworten bleiben ausgeschlossen.

## Comments

**2026-12-21, Übergabe (implement-feature):** Kriterien geprüft, Ticket in der Prüfspalte. Belege: K1 `native-handoff-scope.ts:166-181`, `NativeHandoff.vue`; `NativeHandoffScope.test.ts:119` (nur gewählte Blöcke mit Fassung, Quelle mit Revision, Ziel), `native-handoff-scope.node.test.ts:74,99` (Medienquellen mit Revision und Ort, d536591ab). K3 `NativeHandoffScope.test.ts:53,112,119` (Testempfänger bestätigt genau einmal, kein Quiz angeboten), `native-handoff-scope.node.test.ts:111`; Umfangserkennung unabhängig von der Sprache (675a90efa, :157). Echter Versand mit einem echten Konto ist ungeprüft. K2 offen: Empfänger und Verlauf bleiben beim Abbrechen unverändert und ein geänderter Stand verlangt neue Prüfung (`NativeHandoffScope.test.ts:146,167,187`), aber „Prüfen“ speichert die Übergabe schon vor der Bestätigung beim Quelleintrag (`use-native-handoff.ts:379` → `src/main/sessions/native-handoff.ts:120`), und der Eintrag bleibt nach dem Abbrechen (Review-Fund N7, Test pinnt den Ist-Stand :161). Offen bis Nutzerentscheidung oder Fix. Endstand auf feature/agent-driven-interactions (9e84d00a5): npm run check — Tests 25473 grün, Typecheck/Lint grün, Einstiegsbudget nach Fix 948945 von 960203 Bytes; npm run quality grün (dead-code, Zyklen, Grenzen, Duplikate, Komplexität/CRAP mit frischer Coverage); E2E fake parallel bis auf Zwischenablage-Fälle grün (Windows-Zwischenablage auf dem Rechner gesperrt, Get-Clipboard scheitert ebenfalls; im Lauf davor grün), Lastfälle einzeln grün, E2E real 32/32.
