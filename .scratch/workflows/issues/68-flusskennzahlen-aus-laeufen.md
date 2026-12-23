# 68: Flusskennzahlen aus dem Laufjournal

**What to build:** Eine Auswertung der Läufe zeigt je Workflow und Schritt Arbeitszeit, Wartezeit auf Menschen, Wiederholungen und Kosten und lässt sich ohne Inhalte exportieren.

**Type:** task

**Status:** needs-triage

Herkunft: [Wertstrom](../../../docs/wertstrom/luecken.md) · Lücke 6 · verwandt: infrastructure/29

Als Verantwortlicher für den Ablauf möchte ich sehen, wo Arbeit wartet und wo sie zurückkommt, damit ich den größten Engpass zuerst angehe.

## Abnahmekriterien

- [ ] Je Schritt stehen Median von Arbeits- und Wartezeit, Anteil wiederholter Läufe und Kosten, mit der Zahl der Läufe dahinter.
  - Prüfung: standard · Unit-Test der Auswertung · manual
- [ ] Unter fünf Läufen steht „zu wenige Läufe“ statt eines Medians.
  - Prüfung: standard · Unit-Test · manual
- [ ] Der Export enthält keine Prompts, Werte, Namen oder Pfade.
  - Prüfung: critical · Test des Exports, Ansicht durch einen Menschen · manual

## Comments
