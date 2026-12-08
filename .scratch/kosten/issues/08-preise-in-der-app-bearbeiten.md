# 08: Verbrauch der Session an Kachel und Session-Baum

**What to build:** Kachel und Session-Baum zeigen Tokens und Betrag einer Session. Bei einer laufenden Session ziehen die Zahlen live nach.

**Type:** task

**Blocked by:** 02, 03

**Status:** needs-triage

## Abnahmekriterien

- [ ] Die Kachel zeigt den Betrag der Session (oder die Tokens, wenn der Preis unbekannt ist) an einer ruhigen Stelle, etwa in der Fußzeile. Der Tooltip schlüsselt nach Modell und Art auf.
- [ ] Der Session-Baum zeigt ihn im Tooltip der Session. Ob er auch in der Zeile steht, wird beim Bauen mit dem Nutzer entschieden.
- [ ] Die Zahlen ziehen höchstens etwa einmal pro Sekunde nach, über das Weiterlesen aus 02 und ohne eigenes Abfragen der Dateien.
- [ ] Subagenten sind enthalten. Gestartete Sessions zeigen ihre eigene Summe.
- [ ] Der Betrag ist auch für Screenreader als Wort angesagt („geschätzt“).
- [ ] Deutsch und Englisch, Komponententests.

## Comments
