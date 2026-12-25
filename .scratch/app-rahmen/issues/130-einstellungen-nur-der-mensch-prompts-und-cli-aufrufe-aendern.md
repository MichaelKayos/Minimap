# 130: Einstellungen, nur der Mensch: Prompts und CLI-Aufrufe ändern, Ordner einrichten

**What to build:** Prompttexte und CLI-Aufrufe überschreiben und zurücksetzen, das Programm eines Anbieters wählen und einen Ordner einrichten sind Operationen, die das Tor nur vom Fenster annimmt.

**Type:** task

**Blocked by:** agenten-zugriff/54, agenten-zugriff/44, workflow-board/68, 129

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 9 · Entscheidungen 76, 116, 130, 132, 97, 107

**Anforderungen:** A2, A4, A23

Einträge (6): `prompts.setOverride`, `prompts.resetOverride`, `cliCalls.setOverride`, `cliCalls.resetOverride`, `cliCalls.program`, `setup.run`. Einordnung je Eintrag: [Tabelle](../../architecture/research/einordnung/c-einstellungen.md), Gruppe EI-4. Der Lese-Teil von `cliCalls.program` steht bei 128. `cli-calls.json` trägt Rechte (E132).

## Abnahmekriterien

- [ ] Jeder Eintrag der Gruppe ist eine Operation des Katalogs mit Wirkung, Stufe und Antwortform aus der Tabelle, oder er fällt auf die dort genannte Operation. Die Route des Fensters ruft denselben Handler durch das Tor; die CLI liefert gegen einen Kern ohne Fenster dasselbe Ergebnis.
  - Prüfung: standard · Test je Operation: ein Handler, Fenster und CLI, gleiche Antwort · manual
- [ ] Vor dem Bau ist je Eintrag am Dienst bestätigt, dass Einordnung und Stufe der Tabelle stimmen. Jede Abweichung steht mit Grund unter `## Comments`, und die Tabelle ist nachgeführt.
  - Prüfung: critical · Kommentar im Ticket; geänderte Zeilen der Tabelle im Diff · manual
- [ ] Jede Operation nimmt die Umgebung vom Aufrufer oder als Argument (agenten-zugriff/54), läuft ohne Fenster und berührt nur Daten dieses Ordners.
  - Prüfung: critical · Test im Zusammenbau ohne Fenster und mit zwei Ordnern · manual
- [ ] Jede Operation trägt das Merkmal „nur der Mensch“: Das Tor nimmt sie nur von `owner` an und weist jeden anderen Aufrufer ab, auch mit `control`.
  - Prüfung: critical · Test je Operation und je Art von Aufrufer · manual
- [ ] `cliCalls.program` wird je Aktion eine Operation (E116): `reset` nur für den Menschen; `choose` öffnet den Dateidialog im rufenden Fenster, nimmt keinen Pfad als Argument und antwortet ohne Fenster mit `no-window`.
  - Prüfung: critical · Test: Ein Pfad in der Eingabe von `choose` lässt das Schema nicht zu; Test im Zusammenbau ohne Fenster · manual
- [ ] `setup.run` schreibt genau, was `setup.plan` zeigt (Dateien, Skill unter `.claude/` und `.agents/`, Abschnitt in `AGENTS.md` oder `CLAUDE.md`), und nur auf Klick im Fenster (ADR `0028-eigene-eintraege-in-projektdateien-von-agenten`, E130).
  - Prüfung: critical · Test vergleicht Plan und Ergebnis; Test je Art von Aufrufer · manual
- [ ] Jede Änderung meldet sich in den Strömen aus 128 (`prompts.changed`, `cli-calls.changed`), gleich aus welchem Fenster sie kam.
  - Prüfung: standard · Test: Änderung, Element im Strom eines zweiten Abonnenten · manual

## Comments
