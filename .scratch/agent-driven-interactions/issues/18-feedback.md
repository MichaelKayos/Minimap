---
stage: verify
---

# 18: Kommunikationsleiste und Annotationen einbauen

**What to build:** Verbinde versionsgebundene Annotationen und explizit freigegebene Live-Felder mit dem Sessionkanal aus dem Composer. Nutze den vorhandenen Agentenlauf.

**Type:** task

**Blocked by:** 17, native-agent-sessions/47

**Status:** needs-triage

Plan: [Q21, Q24–25, Q56, E4, Q81](../specs/entscheidungen.md) · [Auftrag 18](../specs/uebergabe.md#auftrag-18) · [Bedienkonzept](../specs/bedienung.md) · [Abnahme](../specs/umsetzung.md#gemeinsame-abnahme)

## Abnahmekriterien

- [x] Ein Marker mit Kommentar ist auch auf Custom-Seiten ohne deren Mithilfe möglich. Verwaiste Marker bleiben auffindbar.
- [x] Die Leiste nutzt denselben Sessionkanal. Ein expliziter Auftrag aktualisiert die richtige Version.
- [x] Live-Modus überträgt nur freigegebene Felder und endet bei Widerruf. Lokale Eingaben sind vorher unsichtbar.
- [x] Der native Composer referenziert die konkrete Frage, Version oder Fundstelle und erhält einen parallelen Nachrichtenentwurf. Die Rückfrage überträgt keine anderen lokalen Antworten.

## Comments

**2026-12-21, Übergabe (implement-feature):** Kriterien geprüft, Ticket in der Prüfspalte. Belege: K1 `tests/unit/main/interaction-frame/feedback.test.ts:145` (Custom-Seite eingefroren, ohne Mithilfe) und `:173` (verwaiste Markierung), `InteractionFeedback.test.ts:143`; K2 `src/renderer/src/stores/chat-channels.ts`, `use-chat-intent.test.ts:32`, `InteractionFeedback.test.ts:49/63/71`; K3 `feedback.test.ts:197–234` (nur freigegebene Felder, Ende bei Widerruf und neuer Fassung); K4 `NativeChat.interactions.test.ts:176/288/336`. Entscheidungen: Ohne offenen Chat gibt es keinen Kanal und die Leiste nennt den Grund; sie schreibt nie in ein Terminal (Q56, B28, vom Nutzer nicht eigens bestätigt). Höchstens 100 Markierungen je Fassung, die 101. wird mit `limit_exceeded` abgelehnt (B29, `feedback.test.ts:77`). Die Leiste verdeckte bei 2398×1600 das Senden (Fehler 4 der echten CLI-Probe); in G9 behoben, Liste der Markierungen mit eigener Höhe. Quizversuche geben über Live nie etwas frei (Ticket 29). Offen ohne eigenes Kriterium: Ein Anker ohne Baustein nennt im Bezug die ID statt eines Namens (Review G5, 18/4). Endstand siehe unten.

Endstand auf feature/agent-driven-interactions (9e84d00a5): npm run check — Tests 25473 grün, Typecheck/Lint grün, Einstiegsbudget nach Fix 948945 von 960203 Bytes; npm run quality grün (dead-code, Zyklen, Grenzen, Duplikate, Komplexität/CRAP mit frischer Coverage); E2E fake parallel bis auf Zwischenablage-Fälle grün (Windows-Zwischenablage auf dem Rechner gesperrt, Get-Clipboard scheitert ebenfalls; im Lauf davor grün), Lastfälle einzeln grün, E2E real 32/32.
