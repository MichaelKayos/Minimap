# 20: Stufe 3: Prüftab mit Freigabe

**What to build:** Einen isolierten Prüftab, den die Session des Prototyps nach Freigabe beobachten oder bedienen darf, über den MCP-Server aus 06 (Q19).

**Type:** task

**Blocked by:** 06, 17

**Status:** needs-triage

Bezug: [Spec](../spec.md), [Konzept](../specs/design-studio.md)

## Abnahmekriterien

- [ ] Dialog „Prüftab freigeben“ mit „Nur beobachten“ und „Lesen und testen“; neuer Umfang braucht neue Freigabe.
- [ ] Widerruf, Ablauf (höchstens 15 Minuten), Crash und Wechsel der Umgebung beenden die Freigabe; danach keine Eingaben mehr.
- [ ] App-geprüfte Belege zeigen Herkunft, Zeit und Viewport.
- [ ] Entfällt, wenn 06 nicht grün ist; je Anbieter nur, wenn er einen MCP-Server anhängen kann (N15).

## Comments
