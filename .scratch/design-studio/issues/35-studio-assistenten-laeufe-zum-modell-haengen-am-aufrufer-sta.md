# 35: Studio-Assistenten: Läufe zum Modell hängen am Aufrufer statt am Fenster

**What to build:** Die laufenden Aufträge der Studio-Assistenten (Interviewfrage, Modellvorschläge, Fassung und Recherche einer Idee) hängen an Umgebung und Aufrufer statt an einem `WindowPart`, damit die Operationen aus 37 ohne Fenster laufen.

**Type:** task

**Blocked by:** 34, agenten-zugriff/54, agent-harness/13, workflow-board/68

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 9 · Entscheidungen 97, 107, 123, 127

**Anforderungen:** A2, A4, A6

Heute hängen die Aufträge an einem `WindowPart` (`ideation.ts`, `interviews.ts` unter `src/main/ipc/plugins/studio-assistants/`), und `current()` prüft, ob das Fenster die Umgebung noch zeigt. Erhebung: [Tabelle](../../architecture/research/einordnung/c-studio.md), Zeile `ideation.cancel`.

## Abnahmekriterien

- [ ] Die Aufträge von `interviews.ask`, `ideation.proposals`, `ideation.generate` und `ideation.research` führt ein Register je Umgebung und Aufrufer; kein Handler dieser Wege liest ein Fenster oder einen `WindowPart`.
  - Prüfung: standard · Unit-Test des Registers; Suche im Code: kein `WindowPart` in `src/main/ipc/plugins/studio-assistants/` · manual
- [ ] Die Aufträge gelten je Aufrufer: Abbrechen beendet den Auftrag des eigenen Aufrufers und lässt den eines anderen laufen.
  - Prüfung: critical · Test mit zwei Aufrufern · manual
- [ ] Für das Fenster bleibt das Verhalten: Schließt es oder zeigt es eine andere Umgebung, endet sein Auftrag, und danach wird kein Ergebnis mehr geschrieben.
  - Prüfung: standard · Bestehende Tests der Studio-Assistenten laufen · manual
- [ ] Schließt die Umgebung, enden alle ihre Aufträge; es bleibt kein Lauf zum Modell zurück.
  - Prüfung: critical · Test im Zusammenbau ohne Fenster: Umgebung öffnen, Auftrag starten, Umgebung schließen · manual
- [ ] Jeder Lauf geht über den Harness (agent-harness/13); der Abbruch eines Auftrags ruft den Abbruch des Harness.
  - Prüfung: standard · Test: Eintrag im Session-Register je Lauf; Abbruch beendet den Eintrag · manual

## Comments
