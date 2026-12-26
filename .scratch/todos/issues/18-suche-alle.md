# 18: Suchtreffer über beide Bereiche sichtbar machen

**What to build:** Verbinde die Gesamtliste mit der Suche und den Facetten. Stelle nach der Suche die manuelle Ansicht wieder her.

**Type:** task

**Blocked by:** 15, 17

**Status:** ready-for-agent

Plan: [Persönliche Todos](../specs/umsetzung.md), Q01, Q03, Q08, Q09, Q12, Q24.

Einstieg über #view=all&stress, refreshSearch und matchesFacets. [Abgenommene Abläufe](../prototype/todos/README.md).

## Abnahmekriterien

- [ ] Tests finden eigene Titel, Beschreibung, Schritte, Kontextpfade und verknüpfte Ziele sowie Tickets nach Nummer, Titel, nächstem Schritt oder Feature. Kategorie, Gruppe und Tags begrenzen nur eigene Todos.
- [ ] Geschlossene Bereiche mit Treffern öffnen vorübergehend einschließlich Erledigt. Zurücksetzen stellt vorherige Klappzustände wieder her und löscht auch den Text.
- [ ] Trefferzahlen nennen Teilmenge und Gesamtzahl. Suche nach Dossier findet das erledigte Beispiel, nach #28 das Ticket, nach unbekanntem Begriff einen Leerzustand.
- [ ] Bei fortlaufender Eingabe bleiben Fokus und Cursor stabil. Ergebnislisten scrollen unabhängig von Suche und Abschnittssteuerung.
- [ ] Eine Übereinstimmung nur in Beschreibung, Dateipfad, Kategorie, Gruppe oder Tag eines Schrittes macht diesen im Elternkontext auffindbar. Treffer in mehreren Feldern erzeugen keine zweite Zeile. Tests prüfen auch eine Eingabe mitten im Suchtext mit unveränderter Cursorposition.
- [ ] Gruppierung, Filter und Suche bleiben bei langen Listen erreichbar. Text und Auswahlfilter gemeinsam zurücksetzen. Das manuelle Ein- und Ausklappen während der Suche ersetzt den vorherigen gespeicherten Zustand nicht.

## Comments

- 2026-12-15 · Übergabe an den Autopilot nach Freigabe durch den Nutzer.
