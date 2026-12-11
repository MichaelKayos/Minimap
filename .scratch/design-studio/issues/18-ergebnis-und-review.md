# 18: Ergebnis lesen und Rückmeldungen prüfen

**What to build:** Das Ergebnis des Agenten aus `## Ergebnis` der Auftragsdatei lesen und den Nutzer erledigen oder wieder öffnen lassen (Q15).

**Type:** task

**Blocked by:** 17

**Status:** needs-triage

Bezug: [Spec](../spec.md), [Konzept](../specs/design-studio.md)

## Abnahmekriterien

- [ ] Ergebnis zu einer Rückmeldung setzt sie auf „Zur Prüfung“ und lädt die Vorschau neu.
- [ ] Erfolgreicher Lauf ohne Ergebnis: „Zur Prüfung“ mit „Keine Agentennotiz“; Lauf *unterbrochen* oder *unbekannt*: bleibt „Zugewiesen“, Ausgang als Wort (N11).
- [ ] Angaben des Agenten heißen „Agentennotiz“ und stehen an der Rückmeldung neben der Seite; der Chat zeigt nur Lauf und Ende (N3).
- [ ] Jede Agentennotiz nennt die Prüfung als Wort: „im Prüftab geprüft“ oder „nicht geprüft“ (N4).
- [ ] „Erledigen“ ist kein Primärknopf (N3).
- [ ] Erledigen und Wiederöffnen nur durch den Nutzer.
- [ ] Auftragsdetail zeigt gesendete Revision und Link zur aktuellen.

## Comments
