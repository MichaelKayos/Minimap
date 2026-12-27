---
stage: verify
---

# 18: Ergebnis lesen und Rückmeldungen prüfen

**What to build:** Das Ergebnis des Agenten aus `## Ergebnis` der Auftragsdatei lesen, im Hauptordner und in aktiven Worktrees, und den Nutzer erledigen oder wieder öffnen lassen (Q15, S5, S8).

**Type:** task

**Blocked by:** 17

**Status:** ready-for-agent

Bezug: [Spec](../spec.md) (S2, S5, S8), [Konzept](../specs/design-studio.md), [Spike 07](../research/spikes/07-ablage-studio.md) §3.1, §5.

## Abnahmekriterien

- [x] Das Studio beobachtet `handoffs/` im Hauptordner und in jedem aktiven Worktree, in dem eine Prototyp-Session arbeitet; ein Auftrag wird über seine ID gefunden, bei derselben ID an zwei Orten gilt der aktive Worktree vor dem Hauptordner (Test).
- [x] Ergebnis zu einer Rückmeldung setzt sie auf „Zur Prüfung“ (`review: in-review`, geschrieben über `update` mit `expect`) und lädt die Vorschau neu.
- [x] Wächter sammelt etwa 200 ms; vorübergehende Gründe (`missing`, `failed`, halber Text) führen zu erneutem Lesen, nicht zu „fehlerhaft“; eine Zeile `=======` im `## Ergebnis` ist kein Konflikt (Test).
- [x] Erfolgreicher Lauf ohne Ergebnis: „Zur Prüfung“ mit „Keine Agentennotiz“; Lauf *unterbrochen* oder *unbekannt*: bleibt „Zugewiesen“ (aus dem lokalen Journal, S5), Ausgang als Wort (N11).
- [ ] Angaben des Agenten heißen „Agentennotiz“ und stehen an der Rückmeldung neben der Seite; der Chat zeigt nur Lauf und Ende (N3).
- [x] Jede Agentennotiz nennt die Prüfung als Wort: „im Prüftab geprüft“ oder „nicht geprüft“ (N4).
- [x] „Erledigen“ ist kein Primärknopf (N3).
- [x] Erledigen und Wiederöffnen nur durch den Nutzer.
- [x] Auftragsdetail zeigt die gesendete Revision aus der eingefrorenen Kopie und einen Link zur aktuellen.

## Comments

- 2026-12-12: nach Spikes 03–07 überarbeitet und triagiert. Aus Spike 07: Aufträge auch in Worktrees finden (S8), Wächter und vorübergehende Gründe, „Zugewiesen“ lokal (S5). Nach einem Merge kann dieselbe Rückmeldung einen Stand zeigen, den niemand geschrieben hat (Merge-Fall 3); verlässlich ist nur die eingefrorene Kopie im Auftrag.
- 2026-12-12: gebaut in Welle 7 (Branch feature/design-studio-18, Commits fb225aa21, 95525c4a9, 4ab982c11, eef39191d, 517cebf54), Prüfung am Ende. Ergebnis-Lesen rein in src/shared/studio/handoff-result.ts (für 24). Offen: in Terminal-Sessions sieht die App keinen Abbruch (Esc gilt als frei → erfolgreich); Prüfwort immer „nicht geprüft“, bis 24 checkedInTab setzt; Auftragsdetail auf dem Streifen über der Liste (Clickdummy hat keine Ansicht dafür).
- 2026-12-13: zur Prüfung (Übergabe feature/design-studio, Stand nach Merge von main #40 und #43). `npm run check`: 9992 Tests bestanden, 2 Zeitüberschreitungen unter Last (setup.test.ts, lint/typbasiert.test.ts), beide allein grün; Build, Budget und fallow grün. `npm run quality:change -- --base acf3455b`: keine neuen Befunde. E2E fake: 216 bestanden, 1 übersprungen (Canvas-Fall einmal in CI Windows 1/3 rot, lokal grün). E2E real (`--stage=real`): 31/31 vor der Politur. Politur gegen den Clickdummy bei 1280 und 1030 px (ein Primärknopf je Ansicht, Fehler rot, Dialoge einheitlich). Offen: deferred (nach PR 34).
- 2026-12-13: Entscheidung des Nutzers: unterbrochene Läufe erkennen (N11). Beim Übergang laufend → frei liest die App das Ende des Transkripts frisch; endet der letzte Turn mit `[Request interrupted by user…]`, gilt der Lauf als `interrupted`, die Rückmeldungen bleiben „Zugewiesen“ (a6cf7c821, d975383c5). Unsicher: schreibt Claude Code die Marke erst nach dem Wechsel auf frei, gilt der Lauf weiter als `done`; von Hand mit Esc in einer Studio-Session prüfen.
