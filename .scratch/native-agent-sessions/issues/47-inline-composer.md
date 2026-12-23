---
stage: verify
---

# 47: Interaktionen im Chat und Composer bedienen

**What to build:** Verbinde den bestehenden Composer und den nativen Verlauf über eine gemeinsame Interaktions-ID und eine geprüfte Fassung. Verwende repräsentative Testblöcke je Zweck, solange die vollständigen Ansichten fehlen.

**Type:** task

**Blocked by:** 46, agent-driven-interactions/07

**Status:** needs-triage

Plan: [E4, Q7, Q12, Q81](../../agent-driven-interactions/specs/entscheidungen.md) · [Auftrag N47](../../agent-driven-interactions/specs/uebergabe.md#chat-47) · [Chat und Composer](../../agent-driven-interactions/specs/chatverlauf.md) · [Abnahme](../../agent-driven-interactions/specs/umsetzung.md#gemeinsame-abnahme)

## Abnahmekriterien

- [x] Geführte Schritte, Quiz, Bericht und Entscheidung verwenden dieselbe ID und Revision wie die Übersicht. Kein Pflichtwechsel aus dem Chat. Die Großansicht erhält Auswahl, Markierung und Rücksprung.
- [x] Plus-Menü und Rückfrage unterscheiden Nachricht, eigenen Antwortentwurf und Interaktionsauftrag. Escape stellt den alten Entwurf samt Anhängen wieder her. Enter vergibt niemals Rechte.
- [x] Nur ausdrücklich freigegebene Felder erreichen die Session. Tests prüfen veraltete Bindungen, Beobachter, unterbrochene Verbindung, Warteschlange und zwei gleichzeitig offene Seiten.
- [x] Die Aktion „Interaktiv darstellen“ ist im bestehenden Composer erreichbar. Eine neu eingetroffene Seite bleibt im Gespräch und übernimmt den Fokus nicht während einer Eingabe.

## Comments

**2026-12-21, Übergabe (implement-feature):** Kriterien geprüft, Ticket in der Prüfspalte. Belege: K2 `NativeChat.interactions.test.ts:155` (Escape stellt Entwurf samt Anhängen wieder her), :219 (Enter gibt nur den lokalen Entwurf weiter, keine Rechte), :243 (Plus-Menü), `composer-intent.node.test.ts:14,20`. K3 `chat-binding.ts`; `chat-binding.node.test.ts:37,42,47,60,74,83` (veraltete Bindung, Beobachter, getrennte Verbindung, Warteschlange, zwei offene Seiten, nur freigegebene Felder). K4 `NativeComposer.vue:88`; `NativeChat.interactions.test.ts:243,260` (Interaktiv darstellen; neue Seite nimmt der Eingabe den Fokus nicht). Abweichung: Die Knöpfe der Karte sind gesperrt, wenn ein anderes Fenster die Frage zeigt (Nutzerentscheidung). K1 offen: gleiche ID und Fassung wie die Übersicht und Rücksprung aus der Großansicht sind belegt (`NativeChat.interactions.test.ts:115,271,310`, `DecisionsView.return.test.ts:47`), aber kein Test beantwortet oder lehnt eine Interaktion aus der Chat-Karte ab, und dass die Großansicht die Markierung behält, prüft kein Test. Endstand auf feature/agent-driven-interactions (9e84d00a5): npm run check — Tests 25473 grün, Typecheck/Lint grün, Einstiegsbudget nach Fix 948945 von 960203 Bytes; npm run quality grün (dead-code, Zyklen, Grenzen, Duplikate, Komplexität/CRAP mit frischer Coverage); E2E fake parallel bis auf Zwischenablage-Fälle grün (Windows-Zwischenablage auf dem Rechner gesperrt, Get-Clipboard scheitert ebenfalls; im Lauf davor grün), Lastfälle einzeln grün, E2E real 32/32.
- 2026-12-21, Nachtrag: Kriterium 1 erfüllt (`tests/unit/renderer/src/components/sessions/NativeChat.interactions.test.ts:274` Senden und Ablehnen aus der Chat-Karte über den Vertrag, mit ID und Fassung, ohne Wechsel und ohne Nachricht an die Session; `tests/unit/renderer/src/components/interactions/DecisionsView.return.test.ts:90` die aus dem Chat geöffnete Großansicht zeigt Auswahl in der Vorschau und die Markierung neben „Zur Session“).
