---
stage: verify
---
# 60: Im Dialog „Neue Session“ mit Ticket oder Feature verknüpfen

**What to build:** Der Dialog „Neue Session“ hat ein Feld „Verknüpfen mit“, in dem man vor dem Start ein Feature oder ein offenes Ticket wählt; die neue Session hängt danach daran.

**Type:** task

**Blocked by:** 54, 55

**Status:** ready-for-agent

## Entscheidungen

Wunsch des Nutzers am 2026-12-10: „Beim Start einer neuen Session will ich im Dialog auch ein Feature oder Ticket verknüpfen können.“ Daraus (Lesart, nicht einzeln gefragt):

- **Feld:** „Verknüpfen mit (optional)“ unter der ersten Nachricht, ein Suchfeld wie der Startordner. Die Liste zeigt dieselben Einträge wie „Verknüpfen …“ (`linkGroups`): je Feature, das nicht eingestellt ist, das Feature selbst und seine offenen Tickets, nach Feature gruppiert. Pfeiltasten und Enter wählen, Esc schließt nur die Liste. Ein Knopf im Feld entfernt die Wahl.
- **Vorbelegt:** Aus dem Board eines Features (auch „Mit Optionen …“) steht das Feature schon im Feld und lässt sich ändern oder entfernen. Aus einem Ticket („Ticket-Vorgabe“) gibt es kein Feld; das Ticket bleibt wie bisher.
- **Nur verknüpfen:** Ein im Feld gewähltes Ticket wechselt nicht die Spalte, wie bei „Verknüpfen …“ (sessions/55).
- **Tippen ohne Wahl:** Wie beim Startordner meint, wer etwas tippt, den markierten Treffer; passt nichts, startet „Starten“ nicht und das Feld zeigt es.
- **Feature wählen:** Das Feature ist die Überschrift seiner Gruppe und wird mit einem Klick darauf gewählt wie ein Ticket, im Feld wie in „Verknüpfen …“; die eigene Zeile „Feature selbst“ entfällt (Wunsch des Nutzers am 2026-12-10, nach dem ersten Stand). Trifft der Filter nur Tickets eines Features oder hängt die Session schon daran, steht es als Überschrift ohne Wahl darüber.
- **Ohne laufendes Feature** im Ordner gibt es das Feld nicht.
- Der Schnellstart ohne Dialog bleibt, wie er ist.

## Abnahmekriterien

- [x] Ein reines Modul liefert die Treffer des Felds (aus `linkGroups`, ohne Session-ID) und den Text einer Wahl („Alpha“, „Alpha #03 Titel“); wie eine Suche endet, teilt das Feld mit der Ordnersuche; `linkGroups` nimmt die Session-ID ausdrücklich als optional.
- [x] Der Dialog ohne Ticket-Vorgabe zeigt das Feld, mit Ticket-Vorgabe nicht; ohne laufendes Feature fehlt es.
- [x] Die Wahl geht mit dem Start als `SessionLink` an `startNewSession` (Feature `{ feature }`, Ticket `{ path }` ohne `stage`); eine Vorgabe `link` steht vorab im Feld; entfernt man sie, startet die Session ohne Verknüpfung.
- [x] Esc bei offener Liste schließt nur die Liste; getippter Text ohne Treffer hält den Start auf.
- [x] Texte de/en; Unit-Tests für Modul und Dialog; `docs/agents/issue-tracker.md` nennt den Dialog beim Feld `sessions` (die Kopien unter `src/shared/setup/content/` nennen keine Wege und bleiben).

## Comments

- 2026-12-10, angelegt aus dem Wunsch des Nutzers.
- 2026-12-10, umgesetzt (Branch `worktree-new-session-link`). **Feld:** `LinkSearch.vue` (sessions) im Dialog unter der ersten Nachricht, nur ohne Ticket-Vorgabe und mit laufendem Feature (`anyLinkable`); Wahl als `v-model` (`SessionLink`), beginnt mit `preset.link`. **Regeln:** `linkRows`/`linkLabel` in `src/renderer/src/sessions/new-session-link.ts`; `linkGroups` nimmt `sessionId: string | undefined`. **Start:** `ticketLinkFor(preset, moveTicket, picked)`, der Rest des Wegs (`startNewSession`, „nicht verknüpft“/„Erneut verknüpfen“) ist der von sessions/54. **Gemeinsam mit der Ordnersuche:** Composable `use-combobox.ts` (Markierung, Enter, Esc nur für die Liste, `settle` vor dem Start); `resolution` in `folder-search-logic.ts` ist dafür generisch (`{ kind: 'pick', hit }`), `FolderSearch.vue` nutzt das Composable. Nebenbei: `pulse-sync.test.ts` importierte mit fünf `../` (Lint-Fehler auf dem Branch), jetzt `@src/…`.
- Geprüft: `npm run check` ohne den ersten Schritt `npm ls` (der scheitert im Worktree an der Junction auf `node_modules` und auch im Hauptcheckout, nicht an dieser Änderung): Format, Typecheck, Lint, 554 Testdateien grün, Build, Budget, Quality grün. `npm run quality:change -- --base origin/feature/new-areas-codebase-quality-session-templates` Exit 0; es bleiben Warnungen: die Vorlage von `NewSessionDialog.vue` war schon über der Schwelle und steigt um 1, drei Klon-Gruppen (Eingabefeld und CSS der Liste wie in `FolderSearch`, `.number`/`.status` wie in `LinkTicketDialog`) melden nur.
- Nicht geprüft: E2E und ein Blick in der laufenden App (Fokus, Lage der Liste über den Feldern darunter).
- 2026-12-10, nachgebessert: Feature als wählbare Überschrift statt Zeile „Feature selbst“, in `LinkSearch.vue` (`linkRows`: Zeile `kind: 'feature'`, `group` nur noch für eine Überschrift ohne Wahl) und `LinkTicketDialog.vue` (Knopf in der `h2`); Texte `wholeFeature` und `linkFeature` entfallen.
