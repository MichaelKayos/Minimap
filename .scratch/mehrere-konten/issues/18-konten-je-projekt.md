---
stage: verify
description: "Wählen, welche Konten in einem Projekt gelten."
---
# 18: Konten je Projekt wählen

**What to build:** Unter Einstellungen › Anbieter › Konten wählt der Nutzer, welche Konten im offenen Projekt gelten; jeder Start hält sich daran.

**Type:** task

**Blocked by:** keine

**Status:** ready-for-agent

**Plan:** [Entwurf](../specs/konten.md) D19, D21, Q3, Q15 · [ADR 0037](../../../docs/adr/0037-konten-als-eigene-konfigurationsordner.md)

## Abnahmekriterien

- [x] Ohne Auswahl gelten alle Konten. Mit Auswahl gelten nur die gewählten, und ein später eingetragenes ist aus.
  - Prüfung: critical · Test der Regel und des Speicherns · studio
- [x] Kein Weg startet Claude oder Codex in einem ausgeschalteten Konto: Chat, Terminal, Hintergrund, Autopilot, Inbox, Workflows und Commit-Vorschlag.
  - Prüfung: critical · Test je Weg, Review · manual
- [x] Die Auswahl gilt in Unterordnern und Worktrees des Projekts und nicht in anderen Projekten. Eine unlesbare Auswahl erlaubt kein Konto.
  - Prüfung: critical · Test · manual
- [x] Der Startdialog zeigt ausgeschaltete Konten nicht als wählbar. Ist das Standardkonto aus, bleibt es gewählt, „Starten“ ist gesperrt und der Grund steht da.
  - Prüfung: standard · Komponententest · studio
- [x] Eine Ordnerregel mit `instances: ["claude"]` erlaubt jedes Konto von Claude.
  - Prüfung: review · Test · manual

## Comments

2026-12-24: Angelegt nach den Entscheidungen D19 bis D22.

2026-12-24: Gebaut (Pull Request #356). Auswahl unter `accounts:<Ordner>` in `provider-settings.json`, Regel in `src/shared/accounts/project-choice.ts`, Sperre in `policy.accountOn`, vor jedem Start in `src/main/sessions/start-gate.ts`.

- Belege: `policy.accounts`, `preferences`, `account-off`, `autopilot-account`, `delivery-account`, `unattended-account`, `workflow-agents`, `workflow-session-delivery`, `commit-suggest`, `git-actions`, `NewSessionDialog.accounts`, `SettingsAccounts`; E2E `16-minimap-einstellen/konten-je-projekt`.
- Nach der unabhängigen Review behoben: Die Auswahl gilt auch in einem Worktree unter `<Projekt>.worktrees`, der als eigene Umgebung offen ist, und die Oberfläche nennt dort und in Unterordnern Konten, die das Projekt darüber ausschaltet. Workflows warten mit `account-off`, statt einen anderen Anbieter zu nehmen, und starten im Standardkonto, auch wenn das erste Konto aus ist.
- Grenze: Ein Worktree an einem selbst gewählten Ort außerhalb des Projekts, der als eigene Umgebung offen ist, kennt die Auswahl des Projekts nicht. Mail, Team und geplante Aufträge nennen das ausgeschaltete Konto nur als fehlende Berechtigung.
- Von Hand offen: die Auswahl mit echten Konten.
