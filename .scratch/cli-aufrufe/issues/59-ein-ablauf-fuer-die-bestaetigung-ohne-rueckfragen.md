---
stage: verify
---

# 59: Ein Ablauf für die Bestätigung von „Ohne Rückfragen“

**What to build:** Die Bestätigung des Profils `full` hat einen gemeinsamen Ablauf; heute führen ihn der Startdialog, die Optionen des Chats, der Profileditor der Inbox und die Teams der Inbox je selbst.

**Type:** task

**Status:** ready-for-agent

Aus der Architekturprüfung vom 2026-12-23. Die Anzeige ist schon gemeinsam (`FullConfirmation.vue`), der wartende Zustand mit Bestätigen und Abbrechen nicht.

## Einstiegspunkte (Stand 8937986f4)

- `src/renderer/src/composables/use-new-session-submit.ts`: `fullPending`, `confirmFull`, `cancelFull`
- `src/renderer/src/composables/use-native-options.ts`: `pending`, `confirmFull`, `cancelFull`
- `src/renderer/src/composables/use-inbox-profile-editor.ts`: `fullPending`, `confirmFull`
- `src/renderer/src/components/agent-inbox/InboxTeamDialog.vue`

## Abnahmekriterien

- [x] Ein Composable hält die wartende Wahl, bestätigt und verwirft sie; die vier Stellen geben nur, was danach geschieht.
  - Prüfung: standard · Unit-Test des Composables · manual
  - Beleg: test · `use-full-confirmation.node.test.ts`: 3 Fälle grün in der CI · 08114607d
- [x] Wann gefragt wird und was nach „Bestätigen“ und „Abbrechen“ geschieht, bleibt an allen vier Stellen wie heute.
  - Prüfung: standard · bestehende Tests ohne Änderung der Erwartung grün · manual
  - Beleg: test · Tests der vier Dialoge ohne geänderte Erwartung grün in der CI · 08114607d

## Comments

- 2026-12-23 (Nutzerentscheidung): wird in PR #348 gebaut.

- 2026-12-24 (PR #348, `08114607d`): `CI grün` (https://github.com/MichaelKayos/Minimap/actions/runs/51477096964), `npm run check:push` und `npm run quality:change` ohne Befund.
