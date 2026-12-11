# 14: Agenten untereinander und Übergaben

**What to build:** Agenten schreiben einander nach der SOP direkt Nachrichtendateien; der Zusteller aktiviert erlaubte Ziele; Übergaben tragen eine feste Struktur.

**Type:** task

**Blocked by:** 09, 10

**Status:** needs-triage

Plan: [spec.md](../spec.md), §4.4, §4.6, §5, Q3, Q11, Q18, MI-04, MI-05, MI-15.

## Abnahmekriterien

- [ ] SOP für Agenten (wie eine Nachricht geschrieben wird) liegt bei; eine nach der Baseline geschriebene Datei aktiviert Empfänger ohne Freigabe je Nachricht (Q3).
- [ ] Ein Agent kann einen Chat eröffnen und einen zweiten ansprechen, ohne dass der Nutzer weiterleitet; nur an `allowed_targets` (MI-04, Q18).
- [ ] Das Ergebnis `delegate` wird zu einer Nachricht an den genannten Agenten, wenn er erlaubt ist, sonst zu einem Grund (Q11).
- [ ] Übergaben enthalten Ziel, Quelle, Entscheidungen, Artefakte, offene Fragen und nächste Aktion; Antworten verweisen auf die Übergabe (MI-15).
- [ ] Unbekannte Absender oder verbotene Ziele werden *abgebrochen* mit Grund.
- [ ] e2e mit Ersatz-Runtime: Agent zu Agent, Runde mit drei Agenten, Übergabe.

## Comments
