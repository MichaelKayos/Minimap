# 05: Worktree an allen Einstiegen, Vorauswahl und Voreinstellung

**What to build:** Der Worktree-Schalter gibt es an Ticket, Feature, freier Session, „Mit Optionen…“ und Alt+Klick; ein vorhandener Worktree des Tickets oder Features ist vorausgewählt, und je Ordner lassen sich Voreinstellung und Ort festlegen.

**Type:** task

**Blocked by:** 04, 08

**Status:** ready-for-agent

Plan: [spec.md](../spec.md), Abschnitte „Besitzer“ und „Start“.

## Abnahmekriterien

- [ ] Schalter an jedem Einstieg: „Neue Session“ im Raster, „▶ Neue Session“ im Feature, die Ticket-Details neben „▶ Ticket bearbeiten“ (nicht die Ticket-Karte), „Mit Optionen…“ und Alt+Klick; Vorlagen legen den Worktree nicht fest.
- [ ] Vorauswahl: Worktree des Tickets, sonst der des Features, sonst ein neuer (wenn die Voreinstellung an ist), sonst keiner; im Dialog änderbar auf anderen vorhandenen, neuen oder keinen.
- [ ] Im Dialog „Workflow konfigurieren“ je Ordner: Voreinstellung (ab Werk aus) und Ort der Worktrees.
- [ ] Läuft im gewählten Worktree schon eine Session, fragt Minimap „Zur Session wechseln“ / „Trotzdem hier starten“ / „Neuen Worktree“.
- [ ] Unit-Tests für die Vorauswahl und die Rückfrage-Bedingung.

## Comments
