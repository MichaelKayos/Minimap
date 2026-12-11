---
stage: build
references:
  - .scratch/app-rahmen/specs/gespeicherte-anordnungen.md
---

# 61: Übergreifende Workspace-Abnahme

**What to build:** Übergreifende Workspace-Abnahme, nach den Entscheidungen und dem Clickdummy der Workspace-Spezifikation.

**Type:** task

**Blocked by:** 45, 58, 59, 60

**Status:** ready-for-agent

## Grundlage

[Plan](../specs/gespeicherte-anordnungen.md), Abschnitt 6 F. [Clickdummy](../prototype/gespeicherte-anordnungen/README.md).

## Abnahmekriterien

- [ ] Fake-Electron-Tests für Vorlagen, belegte Ansichten, unabhängige Arbeitsanordnung, Neustart und Abbruch bei Entwürfen.
- [ ] Politur an schmaler und normaler Fensterbreite prüft bündige Felder, Teiler, Miniaturen, Fokus und Drop-Ziele gegen den Clickdummy.
- [ ] Teiler und gleichmäßige Verteilung bleiben per Tastatur erreichbar. Bestehende Detail-, Drag-and-drop- und Pane-Tests laufen weiter.

## Comments

- 2026-12-11: Für die Umsetzung der Schnitte B–F zugeschnitten.
- 2026-12-11: dc1a17b8; gebaut in Welle 4, Prüfung am Ende.
