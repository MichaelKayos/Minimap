# 52: Änderungen als Operationen mit Basisrevision

**What to build:** Ein reines Modul wendet Änderungen aus einer geschlossenen Menge auf eine Definition an (einfügen, entfernen, umbenennen, Anweisung, verbinden, trennen, Bedingung als heutiger Text, Bahn; Ein- und Ausgaben kommen mit 44 dazu) und prüft sie wie der Assistent. Schreiben geht nur auf der genannten Revision; der offene Canvas lädt nach fremden Änderungen neu.

**Type:** task

**Status:** ready-for-agent

Plan: [Workflows mit Agenten entwerfen](../specs/workflows-mit-agenten-entwerfen.md) · W3, W4 · Einstieg `src/shared/workflows/edit.ts`, `assistant.ts` (`assistantChange`), `src/main/workflows/library.ts`, Canvas-Store

## Abnahmekriterien

- [ ] `applyChanges(definition, changes)` liefert die neue Definition oder einen Grund je Änderung aus einer geschlossenen Menge; bekannte Agenten, Skills und Aufrufziele werden geprüft.
  - Prüfung: standard · Unit-Test je Änderungsart und je Grund · manual
- [ ] Der Assistent im Canvas nutzt dasselbe Modul; seine bisherigen Änderungen bleiben gültig.
  - Prüfung: standard · bestehende Tests grün · manual
- [ ] Schreiben mit veralteter Revision liefert `revision-changed` und schreibt nichts.
  - Prüfung: review · Unit-Test mit Fake-Dateien · manual
- [ ] Ein offener Canvas ohne ungespeicherte Änderungen lädt nach einer fremden Änderung neu und markiert die geänderten Knoten mit Wort; mit ungespeicherten Änderungen lädt er nicht und die fremde Schreibung wird abgelehnt.
  - Prüfung: review · Komponententest · manual
- [ ] Ohne Positionen setzt das Auto-Layout neue Knoten, ohne bestehende zu verschieben.
  - Prüfung: standard · Unit-Test · manual

## Comments

20.12.2026 · Aus dem Wunsch „Workflows mit Agenten entwerfen“; abgestimmt mit agenten-zugriff (Session „Agent access to Minimap“). Offen vor dem Bau: keine. Prüftiefen sind Vorschläge.

20.12.2026 · Grilling: Empfehlungen O1–O5 angenommen.

20.12.2026 · Übergabe an den Autopilot.
