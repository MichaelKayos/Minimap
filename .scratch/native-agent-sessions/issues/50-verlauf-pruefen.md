---
stage: verify
---

# 50: Wiederaufnahme und barrierearme Bedienung des Chats prüfen

**What to build:** Prüfe die fertigen Chatabläufe mit realen Hilfsmitteln auf Windows und macOS. Dokumentiere Bedienweg und verbleibende Barrieren je Plattform.

**Type:** task

**Blocked by:** 51, 52, 53

**Status:** needs-triage

Plan: [E4, E6, Q81](../../agent-driven-interactions/specs/entscheidungen.md) · [Auftrag N50](../../agent-driven-interactions/specs/uebergabe.md#chat-50) · [Chat und Composer](../../agent-driven-interactions/specs/chatverlauf.md) · [Abnahme](../../agent-driven-interactions/specs/umsetzung.md#gemeinsame-abnahme)

## Abnahmekriterien

- [ ] Tastatur, schmale Kachel, Vergrößerung, erzwungene Farben, NVDA und VoiceOver prüfen. Statusmeldungen werden ohne Tokenflut angekündigt. Einschränkungen je Plattform dokumentieren.
- [ ] Prüfe die in 53 automatisierten Pfade auf beiden Plattformen mit gespeicherten Testverläufen. Halte Hilfsmittelversion, Resultat und Barrieren im Prüfprotokoll fest.
- [ ] Eine neue Freigabe während der Texteingabe lässt den Fokus im Entwurf. Die Testperson findet die Aktion per Tastatur und bestätigt, dass Enter im Composer keine Rechte erteilt.

## Comments

**2026-12-21, Übergabe (implement-feature):** Kriterien geprüft, Ticket in der Prüfspalte. Alle drei Kriterien offen, braucht eine Person (NVDA auf Windows, VoiceOver auf macOS, Prüfprotokoll mit Hilfsmittelversion je Plattform; es gibt noch keins). Automatisch schon belegt: gebündelte Ansagen ohne Tokenflut (`native-reading.node.test.ts:88`, `NativeChat.reading.test.ts:191`), neue Interaktionsseite nimmt der Eingabe den Fokus nicht (`NativeChat.interactions.test.ts:260`), Enter auf eigene Antwort vergibt keine Rechte (:219). Für die echte Werkzeugfreigabe (`NativeDecision.vue:74-76` fokussiert die Karte bei neuer Anfrage) fehlt ein Test, der eine Freigabe während der Texteingabe eintreffen lässt; das sollte die Person gezielt prüfen. Endstand auf feature/agent-driven-interactions (9e84d00a5): npm run check — Tests 25473 grün, Typecheck/Lint grün, Einstiegsbudget nach Fix 948945 von 960203 Bytes; npm run quality grün (dead-code, Zyklen, Grenzen, Duplikate, Komplexität/CRAP mit frischer Coverage); E2E fake parallel bis auf Zwischenablage-Fälle grün (Windows-Zwischenablage auf dem Rechner gesperrt, Get-Clipboard scheitert ebenfalls; im Lauf davor grün), Lastfälle einzeln grün, E2E real 32/32.
