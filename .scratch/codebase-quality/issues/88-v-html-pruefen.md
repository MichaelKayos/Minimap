# 88: `v-html` nur für abgesichertes HTML

**What to build:** `vue/no-v-html` aus `eslint-plugin-vue` einschalten und die drei vorhandenen `v-html` prüfen: Ist jedes HTML abgesichert, bevor es ins DOM geht?

**Type:** task

**Status:** ready-for-agent

Bezug: Entscheidung vom 10. Dezember 2026 (Nebenbefund der Prüfung von `eslint-plugin-obsidianmd`, Welle 4 der [Politur](../../technik/specs/politur.md)).

## Entwurf

Stand 10.12.: `components/preview/FilePreviewCode.vue:44` und `:58` (Hervorhebung von Code) und `components/preview/MarkdownView.vue:30` (Markdown aus Dateien der Umgebung, `preview/markdown.ts` mit markdown-it). Fremde Dateien sind nicht vertrauenswürdig: Zu klären ist, ob markdown-it mit `html: false` läuft oder Roh-HTML durchlässt, ob Links (`javascript:`) und Bilder abgefangen sind, und ob der Hervorheber nur escapten Text ausgibt. Die Regel ist ein Fehler; jede geprüfte Stelle bekommt eine Ausnahme in der Tabelle mit Begründung (wie `allowed` in `allowedCalls`), kein `eslint-disable`.

## Abnahmekriterien

- [ ] Für jede der drei Stellen steht im Ticket, woher das HTML kommt und wie es abgesichert ist (mit Test, der ein `<script>`, ein `onerror=` und einen `javascript:`-Link einspeist).
- [ ] `vue/no-v-html` ist ein Fehler in `src/renderer/src`; die geprüften Stellen sind ausdrücklich erlaubt.
- [ ] Eine Lücke, falls gefunden, ist geschlossen oder als eigenes Ticket angelegt.

## Comments

- 2026-12-10, angelegt (Koordinator).
- 2026-12-10, in den Plan Politur aufgenommen als Paket 5.14 (Welle 5).
