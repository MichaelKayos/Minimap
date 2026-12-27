# 32: Freigegebene Übergaben genau einmal ausführen

**What to build:** Gespeicherte Regeln aus 17 über die vorhandenen Inbox- und Workflow-Funktionen ausführen. Ereignisse pro Lauf und Ziel deduplizieren.

**Type:** task

**Blocked by:** 17

**Status:** ready-for-agent

Plan: [whiteboard-canvas/spec.md](../spec.md), Entscheidungen 13, 36, 38.

## Abnahmekriterien

- [ ] Automatische Übergaben beachten Prüfung und optionale Einzelfreigabe. Ablehnen, fehlende Rechte und offene Voraussetzungen verhindern den ungewollten Start.
- [ ] Mehrere Eingänge erfüllen alle erforderlichen Bedingungen vor dem Start. Manuelle Starts bleiben möglich, sobald alle erforderlichen Freigaben vorliegen. Bereits laufende oder pausierte Sessions werden nie doppelt gestartet.
- [ ] Wiederaufnahme und wiederholte Ereignisse führen weder zu doppelten Zustellungen noch zu doppelten Starts. Der Verlauf zeigt offene, abgelehnte, fehlgeschlagene und erfolgte Übergaben mit Statuswort.
- [ ] Ein Test mit zwei Vorgängern, einem manuellen Eingang, einer verweigerten Freigabe und einem wiederholten Abschlussereignis belegt die Startregeln ohne echte Sessions.

## Comments

[Clickdummy](../../whiteboards/prototype/bibliothek/clickdummy.html#parallel)

15.12.2026 · Übergabe an den Autopilot. Automatische Zustellung und Start gegen Mehrfachausführung absichern.
