# 47: Interaktionen im Chat und Composer bedienen

**What to build:** Verbinde den bestehenden Composer und den nativen Verlauf über eine gemeinsame Interaktions-ID und eine geprüfte Fassung. Verwende repräsentative Testblöcke je Zweck, solange die vollständigen Ansichten fehlen.

**Type:** task

**Blocked by:** 46, agent-driven-interactions/07

**Status:** needs-triage

Plan: [E4, Q7, Q12, Q81](../../agent-driven-interactions/specs/entscheidungen.md) · [Auftrag N47](../../agent-driven-interactions/specs/uebergabe.md#chat-47) · [Chat und Composer](../../agent-driven-interactions/specs/chatverlauf.md) · [Abnahme](../../agent-driven-interactions/specs/umsetzung.md#gemeinsame-abnahme)

## Abnahmekriterien

- [ ] Geführte Schritte, Quiz, Bericht und Entscheidung verwenden dieselbe ID und Revision wie die Übersicht. Kein Pflichtwechsel aus dem Chat. Die Großansicht erhält Auswahl, Markierung und Rücksprung.
- [ ] Plus-Menü und Rückfrage unterscheiden Nachricht, eigenen Antwortentwurf und Interaktionsauftrag. Escape stellt den alten Entwurf samt Anhängen wieder her. Enter vergibt niemals Rechte.
- [ ] Nur ausdrücklich freigegebene Felder erreichen die Session. Tests prüfen veraltete Bindungen, Beobachter, unterbrochene Verbindung, Warteschlange und zwei gleichzeitig offene Seiten.
- [ ] Die Aktion „Interaktiv darstellen“ ist im bestehenden Composer erreichbar. Eine neu eingetroffene Seite bleibt im Gespräch und übernimmt den Fokus nicht während einer Eingabe.

## Comments
