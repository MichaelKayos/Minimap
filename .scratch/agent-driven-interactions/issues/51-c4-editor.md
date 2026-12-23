---
stage: verify
---

# 51: Modelle erstellen und versionssicher bearbeiten

**What to build:** Ermögliche Modellstart, geprüften JSON-Import, Editor für Elemente, Beziehungen und Ansichten, Ableitung von Sichten und Vorschlagsprüfung.

**Type:** task

**Blocked by:** 17, 50

**Status:** needs-triage

Plan: [E10](../specs/entscheidungen.md) · [Zielbild](../specs/gestaltung-c4.md) · [MCP-Kurzformat](../specs/mcp/README.md) · [Auftrag 51](../specs/uebergabe.md#auftrag-51) · [Abnahme](../specs/umsetzung.md#gemeinsame-abnahme)

## Umfang und Prüfung

Änderungen betreffen eine geprüfte Modellkopie. Der Bearbeitungsschritt benötigt keinen Zugriff auf eine echte Session. Referenz mit `node .scratch/agent-driven-interactions/specs/mcp/quick.mjs architecture`. Das Beispiel ist eine Prüfhilfe, keine Laufzeitabhängigkeit.

## Abnahmekriterien

- [x] Ein Test erzeugt Person, System, zwei Container, eine Verbindung und eine neue Sicht. Die Reihenfolge eines Ablaufs lässt sich ändern.
- [x] Eine Umbenennung wirkt in allen referenzierenden Sichten. Ungültige Löschung und veraltete baseVersion werden mit sichtbarem Grund abgewiesen.
- [x] Vorschlag mit betroffenen Sichten prüfen, bearbeiten, ablehnen oder übernehmen. Versionsvergleich und Wiederherstellung bewahren frühere Stände.
- [x] Die Anlage einer Sicht aus vorhandenen Elementen und die Übernahme eines simulierten Patches sind bei Versionskonflikt atomar. Eine alte Antwort kann die neue Fassung nicht überschreiben.

## Comments

**2026-12-21, Übergabe (implement-feature):** Kriterien geprüft, Ticket in der Prüfspalte. Belege: 1 `tests/unit/shared/interactions/c4/edit.test.ts:81`, `:89`, `tests/unit/renderer/src/components/interactions/C4Editor.test.ts:192`. 2 `edit.test.ts:116`, `C4Editor.test.ts:60`, `:71`, `:147`, `tests/unit/main/interaction-frame/c4-revision.test.ts:68`. 3 Vorschlag prüfen, bearbeiten, ablehnen, übernehmen (`tests/unit/shared/interactions/c4/proposal.test.ts:58`, `:71`, `C4Editor.test.ts:103`, `:114`, `:133`; A11 und Ablehnen in 95cbfd5ad), Versionsvergleich und Wiederherstellung `c4-revision.test.ts:100`. 4 atomar und keine Überschreibung durch alte Antwort (`c4-revision.test.ts:39-82`). Kleine Lücke: `C4Editor.test.ts:109` prüft nicht, dass die Umbenennung im gesendeten Modell steht. Endstand auf feature/agent-driven-interactions (9e84d00a5): npm run check — Tests 25473 grün, Typecheck/Lint grün, Einstiegsbudget nach Fix 948945 von 960203 Bytes; npm run quality grün (dead-code, Zyklen, Grenzen, Duplikate, Komplexität/CRAP mit frischer Coverage); E2E fake parallel bis auf Zwischenablage-Fälle grün (Windows-Zwischenablage auf dem Rechner gesperrt, Get-Clipboard scheitert ebenfalls; im Lauf davor grün), Lastfälle einzeln grün, E2E real 32/32.
