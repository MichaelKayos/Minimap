# 03: PRs im Hauptordner sicher verwalten

**What to build:** Eine gemeinsame Ablage für Hauptordner und verknüpfte Worktrees über Dateiport und IPC bereitstellen.

**Type:** task

**Blocked by:** 02

**Status:** needs-triage

## Abnahmekriterien

- [ ] Zwei gleichzeitige Anlagen vergeben verschiedene Nummern. Für denselben Quellbranch entsteht höchstens ein aktiver PR.
- [ ] Externe Änderungen werden sichtbar. Eine veraltete Bearbeitung überschreibt keine fremde Fassung. Fehlerhafte Dateien lassen sich öffnen und reparieren.
- [ ] Die lokale Ausschlussregel wird nur nach Zustimmung einmal ergänzt. Bereits erfasste Dateien werden gemeldet und bleiben erfasst.

## Comments

Grundlage sind die [Spezifikation](../spec.md) und der [Umsetzungsplan](../specs/umsetzung.md).
