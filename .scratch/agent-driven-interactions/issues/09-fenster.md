---
stage: verify
---

# 09: Fokusmodus und Fensterwechsel erhalten den Entwurf

**What to build:** Übertrage eine Gastansicht zwischen Kachel, Fokusmodus und Fenster über den gesicherten Checkpoint. Teste Besitzwechsel und Gastverlust getrennt.

**Type:** task

**Blocked by:** 07, 08

**Status:** needs-triage

Plan: [Q13, Q33, Q39, Q57, Q81](../specs/entscheidungen.md) · [Auftrag 09](../specs/uebergabe.md#auftrag-09) · [Systemgrenzen](../specs/architektur.md) · [Abnahme](../specs/umsetzung.md#gemeinsame-abnahme)

## Abnahmekriterien

- [x] Auslagern, Andocken, Fokusmodus und Gastverlust erhalten Schritt, Formularwerte und Fokusanker über SDK-Checkpoints.
- [x] Der vorherige Fensterbesitzer kann nicht mehr senden. Eine hängende Seite kann unabhängig beendet werden.
- [x] Messungen begründen Größen- und Aktivitätsgrenzen. Entladen startet keinen Agenten.

## Comments

**2026-12-21, Übergabe (implement-feature):** Kriterien geprüft, Ticket in der Prüfspalte. Belege: (1) Besitzwechsel zwischen Fenstern (Auslagern, Andocken) in `tests/unit/main/interaction-frame/owner-change.test.ts`, Gastverlust und Checkpoint jeder offenen Frage auch veröffentlichter Seiten in `guest-loss.test.ts` (B7), Fokusmodus ohne Neuladen des Gastes in `DecisionsView.focus.test.ts`. (2) Vorheriger Besitzer kann nicht senden, bestätigen oder Checkpoints schreiben (`owner-change.test.ts`); „Seite beenden“ auch nach Antwort oder Veröffentlichung (B15, `InteractionFrame.vue`, `InteractionFrame.guest-life.test.ts`), hängende Seite endet nur im eigenen Fenster (`guest-loss.test.ts`); Besitzprüfung `shownTo` auch für Architektur, Bericht und Übergabe (B16, `src/main/ipc/routes/interaction-owned.ts`). (3) Messwerte begründen `GUEST_IDLE_MS`/`MAX_LIVE_GUESTS` (`src/main/interaction-frame/activity.ts`) und `GUEST_CHECKPOINT_MAX` (`src/shared/interactions/guest-checkpoint.ts`); Entladen ohne Agentenstart in `guest-loss.test.ts`. Entscheidungen: Knöpfe sind gesperrt, solange ein anderes Fenster die Frage zeigt (Nutzerentscheidung), jetzt auch die Folgeauftrag-Knöpfe im Bericht. Grenzen: Die Messungen stammen nur von Windows (B26); eine beantwortete Frage behält nach „Seite beenden“ keinen Checkpoint (B7, ohne offenen Entwurf ohne Folgen). Endstand auf feature/agent-driven-interactions (9e84d00a5): npm run check — Tests 25473 grün, Typecheck/Lint grün, Einstiegsbudget nach Fix 948945 von 960203 Bytes; npm run quality grün (dead-code, Zyklen, Grenzen, Duplikate, Komplexität/CRAP mit frischer Coverage); E2E fake parallel bis auf Zwischenablage-Fälle grün (Windows-Zwischenablage auf dem Rechner gesperrt, Get-Clipboard scheitert ebenfalls; im Lauf davor grün), Lastfälle einzeln grün, E2E real 32/32.
