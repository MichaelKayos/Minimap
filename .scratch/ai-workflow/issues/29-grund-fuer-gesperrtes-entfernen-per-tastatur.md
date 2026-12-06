# 29: Grund für gesperrtes Entfernen einer Spalte per Tastatur nicht erreichbar

**What to build:** In **Workflow konfigurieren** ist der Knopf zum Entfernen einer Spalte, die nicht entfernt werden darf, ein gesperrter `<button>`; per Tastatur erreicht man ihn nicht und erfährt den Grund aus `removeBlocked` nicht.

**Type:** bug

**Status:** needs-triage

## Was passiert

In **Workflow konfigurieren** ist der Knopf zum Entfernen einer Spalte, die nicht entfernt werden darf, ein gesperrter `<button>`; per Tastatur erreicht man ihn nicht und erfährt den Grund aus `removeBlocked` nicht.

## Was passieren sollte

Der Grund, warum die Spalte bleiben muss, ist auch per Tastatur und Screenreader erreichbar, etwa über `aria-disabled` mit fokussierbarem Knopf oder einen sichtbaren Hinweis an der Zeile.

## Schritte zum Nachstellen

1. **Workflow konfigurieren** öffnen.
2. Mit Tab durch die Zeile der Spalte „Geschlossen“ gehen.
3. Der Knopf zum Entfernen wird übersprungen; der Grund steht nur im Tooltip.

## Abnahmekriterien

- [ ] Ein Test stellt den Fehler nach und läuft nach der Behebung durch.
- [ ] Mit den Schritten zum Nachstellen tritt der Fehler nicht mehr auf.

## Comments

- Gefunden beim Redesign des Dialogs (Commit `6e170d2`), dort nicht geändert, weil es Verhalten ist.
