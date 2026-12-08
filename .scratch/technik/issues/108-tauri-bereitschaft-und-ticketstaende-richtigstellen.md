# 108: Review „Tauri-Bereitschaft“ und Ticketstände richtigstellen

**What to build:** Der Review vom 8. Dezember 2026 fand überholte Angaben in `docs/review/tauri-readiness.md` und widersprüchliche Stände in vier Tickets.

**Type:** task

**Status:** ready-for-agent

Bezug: [Review](../../../docs/review/foundation-review.md), Abschnitt 8. Plan: [Fundament](../specs/fundament.md), Welle 1.

## Entwurf

- `docs/review/tauri-readiness.md`: 131 Vertragseinträge (58 Anfragen, 30 Nachrichten, 43 Ereignisse) statt 121; 14 Änderungsarten statt 15; Abschnitt F: `-webkit-app-region` steht an 12 Stellen, `structuredClone` an 3, Anchor Positioning auch in `TicketStatusMenu.vue`. Oben einen Verweis auf `docs/review/foundation-review.md`.
- `81` und `93`: umgesetzt (`61144a7`, `983494c`), aber ohne `stage`; je ein Kriterium ist offen. Unter `## Comments` festhalten, was fehlt; nicht in die Prüfspalte schieben, solange ein Kriterium offen ist.
- `94`: Das Kriterium „Ursache benannt“ ist abgehakt, der eigene Kommentar sagt „nicht bewiesen“; `Status: needs-triage` widerspricht `stage: verify`. Das Häkchen zurücknehmen und `stage` entfernen.
- `76`: Der Kommentar nennt 55 Fälle, es sind 51.

## Abnahmekriterien

- [ ] Die genannten Angaben in `tauri-readiness.md` stimmen mit dem Code überein (je mit dem Befehl geprüft, der sie zählt; die Befehle stehen unter `## Comments`).
- [ ] Die vier Tickets sind berichtigt.
- [ ] `npm run check` grün.

## Comments

- 2026-12-08, angelegt aus dem Review `docs/review/foundation-review.md`, Abschnitt 8.
