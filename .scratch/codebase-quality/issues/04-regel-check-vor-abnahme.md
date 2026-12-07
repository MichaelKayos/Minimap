# 04: Regel: KI-Sessions führen `npm run check` vor dem Abhaken aus

**What to build:** `CLAUDE.md` und `docs/agents/issue-tracker.md` verlangen, dass eine Session `npm run check` ausführt, bevor sie Abnahmekriterien abhakt.

**Type:** task

**Status:** ready-for-agent

## Abnahmekriterien

- [ ] `docs/agents/issue-tracker.md` nennt unter „Closing implementation tickets“ `npm run check` als Voraussetzung zum Abhaken; ein fehlgeschlagener Lauf kommt mit Ausgabe unter `## Comments`.
- [ ] `CLAUDE.md` verweist im Abschnitt zum Issue-Tracker kurz auf diese Regel.
- [ ] Die Regel gilt bewusst ohne Hook (Entscheidung in `../spec.md`, „Nutzer“).

## Comments
