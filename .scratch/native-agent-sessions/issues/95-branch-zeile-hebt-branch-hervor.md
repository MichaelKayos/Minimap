# 95: Zeile Branch im Reiter Umgebung zeigt den Branch in der Git-Leiste

**What to build:** Die Zeile **Branch** im Reiter Umgebung einer Agenten-Session öffnet heute nur die Git-Leiste. Sie soll dort den Branch der Session auswählen oder hervorheben, so wie die Zeile Ordner den Ordner im Dateibaum zeigt.

**Type:** task

**Blocked by:** none

**Status:** needs-triage

## Abnahmekriterien

- [ ] Klick auf die Zeile Branch öffnet die Git-Leiste mit dem Branch der Session ausgewählt; liegt die Session in einem anderen Worktree, den Branch dieses Worktrees.
  - Prüfung: standard · Komponententest in `tests/unit/renderer/src/components/sessions/NativeEnvironment.test.ts`
- [ ] Gibt es den Branch nicht mehr, öffnet die Git-Leiste wie bisher, ohne Fehlermeldung.
  - Prüfung: standard · Komponententest

## Comments

2026-12-23: Restpunkt (P2) aus der Prüfung von native-agent-sessions/57, PR #165. Stelle: `openBranch` in `src/renderer/src/composables/use-native-environment.ts`, Zeile in `src/renderer/src/components/sessions/NativeEnvironmentFolder.vue`. Offen: ob die Git-Leiste schon eine Auswahl von außen annimmt.
