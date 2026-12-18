# 53: Leseposition und Eingaben im Stream erhalten

**What to build:** Sichere Lesepunkt, Entwurf und Fokus pro Gespräch. Prüfe mit reproduzierbaren Ereignisfolgen und Tastaturtests.

**Type:** task

**Blocked by:** 47, 48, 49

**Status:** needs-triage

Plan: [E4, E6, Q81](../../agent-driven-interactions/specs/entscheidungen.md) · [Auftrag N53](../../agent-driven-interactions/specs/uebergabe.md#chat-53) · [Chat und Composer](../../agent-driven-interactions/specs/chatverlauf.md) · [Abnahme](../../agent-driven-interactions/specs/umsetzung.md#gemeinsame-abnahme)

## Abnahmekriterien

- [ ] Hochscrollen und Textauswahl bleiben bei langem Stream stabil. Suche und Rückkehr zum neuesten Beitrag sind bedienbar.
- [ ] Anzeigepause und Unterbrechung lösen unterschiedliche Aktionen aus. Statusänderungen werden gebündelt und nicht pro Token gemeldet.
- [ ] Sessionwechsel und Wiederöffnung ordnen Entwürfe, Treffer und wartende Aktionen richtig zu und senden nichts von selbst.

## Comments
