# 22: Woche als chronologische Liste planen

**What to build:** Baue den Wochenreiter mit Listendarstellung, Tagesgruppen und der Reserve für Aufgaben ohne festen Tag.

**Type:** task

**Blocked by:** 21

**Status:** ready-for-agent

Plan: [Persönliche Todos](../specs/umsetzung.md), Q01, Q05, Q06, Q13, Q14, Q15, Q16, Q24.

Einstieg über #view=week&layout=list, #view=week&layout=list&stress. [Abgenommene Abläufe](../prototype/todos/README.md).

## Abnahmekriterien

- [ ] Montag bis Sonntag bleiben eigene Gruppen mit Erfassung und Tageswechsel. Ein von 09 auf 16 Uhr verschobener Fokuspunkt folgt 14 Uhr. Einträge ohne Uhrzeit folgen festen Terminen.
- [ ] Acht Wochenvorhaben ohne Tag erscheinen unter Einplanen mit Tag wählen. Auf schmalen Fenstern öffnet der Wochenkopf das Panel. Zur Woche übernimmt weitere Vorschläge.
- [ ] Titel und Quelle stehen untereinander. Fortschritt klappt Schritte ohne eigenen Zeitraum auf. Heute fokussiert die Tagesgruppe, Verschieben per Dialog und Ziehen erhält einen erreichbaren Fokus und bietet Anzeigen und Rückgängig.
- [ ] Tests prüfen Wochenwechsel über Neujahr, Zeitkonflikte, Leertage, lange Titel und Tastaturbedienung.
- [ ] „Tag wählen“ öffnet den Datumsdialog im Tagesmodus. Plus unter „Ohne Tag“ erzeugt einen Wochenentwurf, Plus am Wochentag einen Tagesentwurf. Tageskopf öffnet den passenden Tag. Pro Gruppe zeigt die Liste Dauer und ggf. Budgetüberschreitung und Überschneidung.
- [ ] Ziehe eine Wochenaufgabe auf einen Tag und einen Termin auf einen anderen Tag. Die Startzeit bleibt beim Tageswechsel erhalten. Prüfe Ziehen zurück nach „Ohne Tag“, die gleichwertige Dialogaktion, Fokus nach dem Speichern und „Anzeigen“ auch nach Wochenwechsel.

## Comments

- 2026-12-15 · Übergabe an den Autopilot nach Freigabe durch den Nutzer.
