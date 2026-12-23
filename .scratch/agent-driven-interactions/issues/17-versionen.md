---
stage: verify
---

# 17: Teilupdates und Versionshistorie verbinden

**What to build:** Veröffentliche ganze Fassungen und Teiländerungen mit Versionsprüfung. Zeige den Vergleich und ermögliche die Wiederherstellung als neuen Stand.

**Type:** task

**Blocked by:** 16

**Status:** needs-triage

Plan: [Q4, Q18–19, Q34, Q81](../specs/entscheidungen.md) · [Auftrag 17](../specs/uebergabe.md#auftrag-17) · [Systemgrenzen](../specs/architektur.md) · [Abnahme](../specs/umsetzung.md#gemeinsame-abnahme)

## Abnahmekriterien

- [x] Ein Teilupdate ersetzt nur den adressierten Bereich. Andere Eingaben und Leseposition bleiben erhalten.
- [x] Versionsvergleich und Wiederherstellung erzeugen nachvollziehbare Stände. Konflikte verlangen erneute Prüfung.
- [x] Ein fehlgeschlagener Entwurf lässt die veröffentlichte Seite weiterlaufen.
- [x] Neue Quellenstände und geänderte Empfehlungen markieren betroffene Antworten zur erneuten Prüfung. Frühere Versuche und Belege bleiben ihrer Version zugeordnet.

## Comments

**2026-12-21, Übergabe (implement-feature):** Kriterien geprüft, Ticket in der Prüfspalte. Belege: K1 `src/shared/interactions/sections.ts` mit `tests/unit/shared/interactions/sections.test.ts:13`, `tests/unit/main/interaction-frame/versions.test.ts:65` und `ComposeBlock.test.ts:193` (Schritt und Werte bleiben); K2 `src/main/interaction-frame/version-history.ts`, `versions.test.ts:134/146/175`, Konflikt als Wort in `InteractionVersions.test.ts:64`; K3 `tests/unit/main/interaction-frame/next-version.test.ts:51` und `tests/unit/main/interaction-mcp/publication.test.ts:172`; K4 `src/shared/interactions/draft-carry.ts`, `draft-carry.test.ts:96/144`, Versuche je Fassung `versions-quiz.test.ts:46`, Berichtsauswahl je Befund `ReportFollowUp.test.ts`. Abweichungen: Der Checkpoint einer Custom-Seite wandert bewusst nicht in die neue Fassung (f8cd28720, `guest-states.ts` `settle`); die Leseposition bleibt nur für Quick und Compose erhalten, Teilersetzungen treffen Custom-Seiten nicht (B12). Speicherformat 2 mit begrenzter Historie, Format 1 bleibt lesbar (Q91). Offen ohne eigenes Kriterium: Ein geänderter Befund eines Berichts bleibt gewählt, ohne zur erneuten Prüfung markiert zu werden (Review G5, 17/4); Quellenstände und Empfehlungen markieren wie verlangt. Endstand siehe unten.

Endstand auf feature/agent-driven-interactions (9e84d00a5): npm run check — Tests 25473 grün, Typecheck/Lint grün, Einstiegsbudget nach Fix 948945 von 960203 Bytes; npm run quality grün (dead-code, Zyklen, Grenzen, Duplikate, Komplexität/CRAP mit frischer Coverage); E2E fake parallel bis auf Zwischenablage-Fälle grün (Windows-Zwischenablage auf dem Rechner gesperrt, Get-Clipboard scheitert ebenfalls; im Lauf davor grün), Lastfälle einzeln grün, E2E real 32/32.
