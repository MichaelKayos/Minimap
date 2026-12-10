# 178: Navigation an einer Stelle; Ansichten aus einem Register

**What to build:** Navigation an einer Stelle; Ansichten aus einem Register.

**Type:** task

**Blocked by:** –

**Status:** ready-for-agent

Plan: [Politur](../../technik/specs/politur.md), Paket 4.3, Größe L, Modell `opus`. Belege im [Review](../../../docs/review/foundation-review-2.md).

## Entwurf

Bezug: Ausblick 3.3; Review 6, 8.2. **Was:** `navigate(event)` in `stores/view.ts`: erst die Wächter (ungespeicherte Änderungen), dann der Reducer, dann Eintritt und Austritt je Art. Ein Register `Art → { Komponente (nachgeladen), Titel, Symbol, resolves }`; `EnvironmentView.vue` rendert aus `view.kind`. Die vier Watcher mit `flush: 'sync'` (heute 5), das `setTimeout(0)` im Verlauf und das Abfolgen von Aufrufen beim Wiederherstellen entfallen. Dateinavigation (`showFile`, `showFileBeside`, `closeDeletedFiles`, `closeHalf`) verlässt den Store der Terminals. In `docs/architecture.md`: was zum Verlauf gehört (dauerhaft) und was nicht (Scrollen, Schreibmarke, Teiler).

## Abnahmekriterien

- [ ] Kein Aufrufer ändert die Ansicht an `navigate` vorbei (Lint oder Suche); jeder Weg läuft durch die Wächter (Test je Wächter).
- [ ] Eine neue Ansicht braucht drei bis fünf Dateien (im Rezept nachgezählt).
- [ ] Die Tests des Verlaufs laufen ohne echte Zeitgeber.

## Comments

- 2026-12-10, angelegt aus dem Plan Politur, Welle 4. Zahlen auf `1d08ee9e` (nach dem Merge der Felder) nachgezählt, siehe Spalte „Nach Welle 3“ der Messlatte.
