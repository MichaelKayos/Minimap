---
stage: verify
---

# 02: ADR: Agenten sehen und steuern Minimap nur mit Zugriff

**What to build:** Eine ADR, die Stufen, Bindung, Fristen, geschlossene Aktionsmenge und den neuen Server `minimap` festhält und ADR 0024 (Nachtrag MCP-Endpunkt) und 0028 (Namensliste) ergänzt.

**Type:** task

**Blocked by:** 01

**Status:** ready-for-agent

## Abnahmekriterien

- [x] ADR unter `docs/adr/` mit Ausgangslage, Entscheidung, Verworfenem (beliebige Klicks, Token als Zugriff, Bild ohne Frist) und Folgen.
  - Prüfung: review · Deckt sich mit den Antworten aus 01 · manual
  - Beleg: manuell · [ADR 0034](../../../docs/adr/0034-agenten-api-nach-anwendungsfaellen.md); Nummer 0034, weil 0029–0033 in offenen PRs vergeben sind
- [x] ADR 0028 nennt `minimap` in der Liste der eigenen Namen, oder die neue ADR begründet, warum nicht (E8).
  - Prüfung: standard · Liste und Text stimmen überein · manual
  - Beleg: manuell · ADR 0034 „Folgen“: ADR 0028 nimmt `minimap` auf, sobald 12 die Einrichtung baut
- [x] `PRODUCT.md` und `docs/architecture.md` („Was wohin gehört“) verweisen auf die ADR.
  - Prüfung: standard · Verweise vorhanden · manual
  - Beleg: manuell · Verweis in `docs/architecture.md` („Was wohin gehört“) und `PRODUCT.md`

## Comments
- 2026-12-20: `npm run check` (mit `MINIMAP_TEST_WORKERS=4`) scheiterte am ersten Schritt (Abhängigkeiten): In diesem Worktree fehlt `node_modules`, `npm error missing: happy-dom@21.0.4 … vue@3.5.47`, Exitcode 1. Die Änderung ist nur Markdown; die Kriterien sind manuell belegt. Kein CI-Lauf, nichts gepusht.
