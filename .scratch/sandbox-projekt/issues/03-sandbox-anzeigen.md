---
stage: verify
---

# 03: Sandbox-Projekt erkennbar anzeigen

**What to build:** Eine Sandbox trägt überall, wo ein Ordner genannt wird, den Chip „Sandbox“ und wird nie mit einem echten Projekt verwechselt.

Plan: [Entscheidungen](../specs/sandbox-projekt.md) 9, 14; [ADR 0048](../../../docs/adr/0048-sandbox-projekte-im-eigenen-ordner.md).

**Type:** task

**Blocked by:** 02

**Status:** ready-for-agent

## Abnahmekriterien

- [x] Karte in „Zuletzt geöffnet“ mit dem Chip „Sandbox“ in der Zeile der Angaben, dazu „Unverändert“ oder „n Änderungen“; Form wie im Clickdummy, aus `RecentCard.vue` heraus, ohne Erklärsatz
  - Prüfung: standard · Komponententest der Karte; Screenshot mit `npm run live` wie Clickdummy-Zustand `start` · studio
  - Beleg: test · RecentCard.ssr.test.ts, sandbox-texts.node.test.ts, StartPage.sandboxes.test.ts; CI grün · 0ac53a834
  - Beleg: manuell · laufende Dev-App unter Windows, 2026-12-23: Karte mit Chip und „2 Änderungen“ bei 1280, 1030 und 500 px
- [x] Chip „Sandbox“ neben dem Namen im Ordnerumschalter und in der Statusleiste
  - Prüfung: standard · Komponententests; Screenshot bei 700 px Breite ohne Umbruch des Namens · studio
  - Beleg: test · FolderSwitcher.test.ts, EnvironmentStatusBar.test.ts; CI grün · 0ac53a834
- [x] Der Eintrag in `environments.json` trägt, dass er eine Sandbox ist (Schema erweitert, alte Einträge bleiben gültig); verschwindet mit dem Löschen der Sandbox
  - Prüfung: standard · Unit-Test des Schemas mit altem und neuem Eintrag · manual
  - Beleg: test · recent-environments.test.ts, folder-data.test.ts „entfernt jede Spur“; CI grün · 0ac53a834
- [x] „Änderungen“ nach Entscheidung 9: Commit nach dem ersten, nicht committete Änderung oder Worktree; Sessions zählen nicht
  - Prüfung: standard · Unit-Test über einen Git-Fake für jeden der drei Fälle · manual
  - Beleg: test · changes.real-git.test.ts (Commit, Dateien, Worktrees), changes.test.ts; CI grün · 0ac53a834

## Comments

- 2026-12-20: Übergabe an den Autopilot.
- 2026-12-22: Gebaut in Welle 2 (2dd263f58 bis c439ddc8d), Prüfung am Ende. Offen bis dahin: Ansicht bei 700 px und Vergleich mit dem Clickdummy; der Eintrag verschwindet mit dem Löschen aus 04.
- 2026-12-23: Fertig zum Nachprüfen auf 0ac53a834. CI grün (Lauf 51224095501): Format, Typen, Lint, Unit-Tests mit Abdeckung, fallow, Build, E2E unter Linux, Proben „Entfernen“. Lokal: `quality:change` ohne Befund; betroffene E2E auf 37ae04f33 227 von 228, der eine Fall (sandbox-aufraeumen, Fehler im Protokoll) in 0ac53a834 behoben und danach dreimal grün. In der laufenden App gesehen; „Unverändert“ an der Karte nur im Test, in der Rückfrage auch dort.
