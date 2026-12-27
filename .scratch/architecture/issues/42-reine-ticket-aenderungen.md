---
stage: verify
---
# 42: Reine Ticket-Änderungen

**Früher:** `technik/76`

**What to build:** Was eine Änderung an einem Ticket bewirkt, entscheidet eine reine Funktion in `src/shared/workflow`. `workflow/write.ts` holt nur noch die nötigen Fakten und schreibt.

**Type:** task

**Blocked by:** 25

**Status:** ready-for-agent

Bezug: [Review](../../../docs/review/tauri-readiness.md), Abschnitt D2. Plan: [Tauri-Bereitschaft](../specs/tauri-readiness.md).

## Entwurf

- `factsNeeded(change): { reference?: string; board?: true; sunset?: true }`: welche Fakten eine Änderung braucht. Das hängt nur an der Art der Änderung und ihrem Pfad; es gibt keine Schleife „lesen nach dem Entscheiden“.
- `applyTicketChange(ticket, text, change, facts: { reference?: string | null; boardTickets?: readonly Ticket[]; featureSunset?: boolean }, config, language): { text: string } | { refused: RefusalReason }`.
- Aus `write.ts`: die Handler :202-218 und `applyChange` :220; Fakten heute aus `checkReference` (:94-110, :157-165), `readWorkflow` (:173-178) und `isFeatureSunset` (:112-115, :183). `newTicketText` (:369) ist schon rein und zieht mit.
- Die Wiederholung bei `changed` (`SUNSET_TRIES` :635, `rewrite` :738) bleibt in der Hülle. `today()` (:677) wird ein Parameter.

## Dateien

- `src/shared/workflow/apply-change.ts` (neu, + Test, + Fixtures)
- `src/main/workflow/write.ts` (+ Test)

## Risiken

- `quality/20` (Prüfspalte) hat `applyChange` schon zerlegt, `testarchitektur/27` (ready-for-agent) plant Tests dafür: abgleichen.

## Abnahmekriterien

- [x] Fixtures `src/shared/workflow/fixtures/changes/*.json` (Ticket-Text, Änderung, Fakten → Text oder Ablehnung) für alle 15 Arten von Änderungen; der Test liest sie.
- [x] `write.ts` enthält keine Entscheidung mehr über den Inhalt eines Tickets, nur Fakten holen, die reine Funktion rufen, schreiben.
- [x] Die vorhandenen Tests zu `write.ts` laufen weiter.
- [x] `npm run check` grün.

## Comments

2026-12-08, umgesetzt:

- `src/shared/workflow/apply-change.ts`: `factsNeeded`, `applyTicketChange`, dazu `newTicketText` und `NewTicket` aus `write.ts`. `write.ts` holt die Fakten in `gatherFacts` und ruft die reine Funktion; Lesen, Hash-Vergleich, Schreiben und die Wiederholung (`SUNSET_TRIES`, `rewrite`) bleiben dort.
- Es gibt 14 Arten von Änderungen, nicht 15: die 12 aus `TicketChange` und `wontfix`, `revive` aus dem Einstellen und Wiederbeleben. Fixtures je Art unter `src/shared/workflow/fixtures/changes/<art>.json`, zusammen 51 Fälle (108: vorher 55); der Test prüft, dass es für jede Art eine Datei gibt.
- Abweichung im Entwurf: `revive` trug bisher eine Funktion `note(status)`, die nicht in JSON passt. Jetzt `{ kind: 'revive', date }`; den Vermerk baut die reine Funktion mit `reviveNotes[language]`. So ist `today()` ein Parameter, wie im Entwurf verlangt. `wontfix` trägt weiter den fertigen Vermerk.
- Fakten: `reference` ist `null`, wenn der Pfad nach draußen zeigt; fehlt ein Fakt, gilt die Referenz als draußen, das Board als leer, das Feature als aktiv. `factsNeeded` fragt keine Referenz an, wenn `pathProblem` den Pfad schon abweist (wie bisher: dann kein `checkReference`).
- Kleiner Unterschied ohne sichtbare Folge: Bei `status` liest die Hülle jetzt immer, ob das Feature eingestellt ist, auch bei geschlossenen oder archivierten Tickets, die danach mit `closed` abgelehnt werden. Bisher kam die Prüfung erst nach dieser Ablehnung.
- `quality/20` und `testarchitektur/27` abgeglichen: 14 hatte `applyChange` in Handler zerlegt, die Tabelle zieht unverändert mit; 19 betrifft andere Funktionen (Routen, Wächter, Einstellungen), kein Konflikt.
- 108 (Review, 2026-12-08): Die Fallzahl oben war falsch, 55 statt 51. Gezählt mit `python3` über das Feld `cases` aller 14 Dateien in `src/shared/workflow/fixtures/changes/` (3+6+2+4+4+2+2+3+6+3+3+5+6+2 = 51). Die Zahl „14 Arten“ oben stimmt; das Abnahmekriterium „für alle 15 Arten“ oben wurde nicht geändert und ist falsch (es sind 14: 12 Varianten von `TicketChange` in `src/shared/workflow/model.ts` plus `wontfix` und `revive` aus `Change`).

