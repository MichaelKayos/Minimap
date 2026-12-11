---
stage: build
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

- [ ] Ein zunächst fehlschlagender verzögerter Test prüft beide Reihenfolgen mit einer bereits verfügbaren Startaktion und zwei Fenstern.
- [ ] Laufende oder ungeklärt endende Shells blockieren die Bereinigung. Nach bestätigtem Exit oder Widerruf gibt die gemeinsame Reservierung den Ort frei.
- [ ] Kanonische Aliasse treffen denselben Worktree. Unabhängige Ziele, heutige Menüangebote und Rückfragen bleiben unverändert.

## Comments

- 2026-12-11, aus dem bestätigten Grilling zur technischen Terminal- und Session-Integration. Die bestehende Oberfläche ist der Abnahmestand.

- 2026-12-11, Triage im Integrations-Worktree: Entscheidung P1.2 Nr. 1–3; Abnahmekriterien geprüft. Abhängigkeiten innerhalb dieses Laufs werden vor dem jeweiligen Schreibauftrag integriert.

- 2026-12-11, gebaut in Welle 5 (86faef64), Prüfung am Ende.
