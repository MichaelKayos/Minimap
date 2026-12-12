---
stage: verify
---

# 15: Shell-Start und Worktree-Bereinigung koordinieren

**What to build:** Zwischen der Aktivitätsprüfung und dem Aufräumen eines Worktrees kann ein bereits zulässiger Shell-Start für denselben Ort weiterlaufen.

**Type:** bug

**Blocked by:** terminal/70, terminal/71

**Status:** ready-for-agent

Priorität P1. [Bestätigter Plan](../../terminal/research/terminal-session-p1-bedienung.md).

## Was passiert

Zwischen der Aktivitätsprüfung und dem Aufräumen eines Worktrees kann ein bereits zulässiger Shell-Start für denselben Ort weiterlaufen.

## Was passieren sollte

Innerhalb Minimap koordiniert der Hauptprozess beide Vorgänge über dieselbe kanonische Worktree-Identität.

## Schritte zum Nachstellen

Worktree-Cleanup nach der Aktivitätsprüfung vor dem Entfernen anhalten und einen heute zulässigen Shell-Start für denselben Worktree auslösen. Die umgekehrte Reihenfolge ebenso prüfen.

## Entwurf

Die Belegt-Semantik aus `worktree-management/11` auf ausstehende, laufende, beim Reload gehaltene und ungeklärt endende Shells anwenden. Gewinnt Cleanup, scheitert der spätere Start mit dem vorhandenen Ergebnisweg. Der deaktivierte Worktree-Terminal-Menüeintrag bleibt unverändert.

## Abnahmekriterien

- [x] Ein zunächst fehlschlagender verzögerter Test prüft beide Reihenfolgen mit einer bereits verfügbaren Startaktion und zwei Fenstern.
- [x] Laufende oder ungeklärt endende Shells blockieren die Bereinigung. Nach bestätigtem Exit oder Widerruf gibt die gemeinsame Reservierung den Ort frei.
- [x] Kanonische Aliasse treffen denselben Worktree. Unabhängige Ziele, heutige Menüangebote und Rückfragen bleiben unverändert.

## Comments

- 2026-12-11, aus dem bestätigten Grilling zur technischen Terminal- und Session-Integration. Die bestehende Oberfläche ist der Abnahmestand.
- 2026-12-11, aus worktree-management/22: „Im Terminal öffnen“ ist jetzt frei. Abgedeckt ist seitdem: Aufräumen zählt jede Shell als „läuft“ (Grund `running`), deren Startordner im Worktree oder darunter liegt und die nicht beendet ist (offen, endend, beim Neuladen gehalten): `shellFolders` in `src/main/terminal/terminals.ts` (`shellFoldersOf` in `shell-queries.ts`), geprüft von `shellOpenIn` in `src/main/git/worktree-cleanup.ts`, das `cleanUp` in `worktree-watch.ts` neben `sessionRunningIn` nutzt; der Start einer Shell im Worktree prüft den Ordner gegen `rootsOf` mit `sameFolder` und startet in der Schreibweise von Git. Die Oberfläche bietet bei offenem Terminal kein „Aufräumen“ an (`cleanable`, `openShellsIn` im Worktrees-Store). Offen bleibt das Rennen selbst: Ein Shell-Start, der nach der Aktivitätsprüfung und vor `worktree remove` kommt, wird nicht abgewiesen (keine gemeinsame Reservierung), und Shells, deren Ende ungeklärt ist, sind nur über ihren Eintrag im Lebenszyklus abgedeckt.

- 2026-12-11, Triage im Integrations-Worktree: Entscheidung P1.2 Nr. 1–3; Abnahmekriterien geprüft. Abhängigkeiten innerhalb dieses Laufs werden vor dem jeweiligen Schreibauftrag integriert.

- 2026-12-11, gebaut in Welle 5 (86faef64), Prüfung am Ende.

- 2026-12-11, Geprüfter Stand f55ad96f. npm run check bestanden (7.940 Tests, 31 plattformabhängig übersprungen). quality:change gegen 10cf78cf ohne neue Befunde. Fake Electron 173/190 bestanden. Dieselben 17 Fehlschläge wurden auf der unveränderten Basis reproduziert. Zwei echte Routen mit kontrollierten Ports prüfen beide Reihenfolgen, Aliasse, Nachbarorte, Widerruf, Reload und Prozessnachweis. Ein Git-Timeout oder ein unklarer Fehler des Löschvorgangs hält die Reservierung für genau dieses Ziel bis zum Neustart; die übrigen Ziele sind unabhängig.
