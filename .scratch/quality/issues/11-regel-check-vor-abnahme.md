---
stage: verify
---

# 11: Regel: KI-Sessions führen `npm run check` vor dem Abhaken aus

**Früher:** `codebase-quality/04`

**What to build:** `CLAUDE.md` und `docs/agents/issue-tracker.md` verlangen, dass eine Session `npm run check` ausführt, bevor sie Abnahmekriterien abhakt.

**Type:** task

**Status:** ready-for-agent

## Abnahmekriterien

- [x] `docs/agents/issue-tracker.md` nennt unter „Closing implementation tickets“ `npm run check` als Voraussetzung zum Abhaken; ein fehlgeschlagener Lauf kommt mit Ausgabe unter `## Comments`.
- [x] `CLAUDE.md` verweist im Abschnitt zum Issue-Tracker kurz auf diese Regel.
- [x] Die Regel gilt bewusst ohne Hook (Entscheidung in `../spec.md`, „Nutzer“).

## Comments

Umgesetzt 2026-12-08 (e07a0d7): Regel als erster Punkt unter „When implementing“ in `docs/agents/issue-tracker.md`, ein Satz im Issue-Tracker-Abschnitt von `CLAUDE.md`. Die generischen Vorlagen der Projekt-Einrichtung (`src/shared/setup/content/`) bleiben ohne die Regel, weil `npm run check` Minimap-eigen ist. `npm run check` grün.
