# 69: Bibliothek: Problem, Ziel und Alternativen nach der Prüfung nachschärfen

**What to build:** Der Plan der Bibliothek beantwortet die Befunde der Prüfung: ein Ziel, das scheitern kann, ein Abschnitt „Verworfen“ mit den billigeren Wegen, und die vorhandenen Bausteine, die er bisher nicht nennt.

**Type:** task

**Blocked by:** 67

**Status:** ready-for-human

Plan: [Komponenten-Bibliothek des Rahmens](../specs/komponenten-bibliothek.md) · Discovery · Entscheidungen 5, 6, 7, 8, 9

Skill: `frame-problem`. Befunde 2 bis 14 der [Prüfung](../../../docs/review/plan-komponenten-bibliothek-2026-12-24.md).

## Abnahmekriterien

- [ ] Jede Zeile unter „Ziel“ kann anders ausgehen als geplant: keine, die die Prüfung im Bereich von selbst erfüllt, keine, die heute schon gilt, jede mit Zielwert. Was „das rohe Muster“ ist, steht syntaktisch fest, und das Zählskript liegt im Repo.
  - Prüfung: review · Befunde 2, 3, 4 je mit Antwort · manual
- [ ] Ein Abschnitt „Verworfen“ nennt je Alternative den Grund oder einen Vergleich: gemeinsame Klassen mit Prüfung ohne Komponente; Vorgabe und Rezept (`returnFocus`, `LoadingNotice`); Zustand als Daten, der Rahmen zeichnet (`PaneViewMode`).
  - Prüfung: review · Befund 5 beantwortet · manual
- [ ] „Was sonst gilt“ nennt `use-announcer`, die Regel in `stores/notices.ts` (Fehler rot und angesagt), die Regel in `.impeccable/design-full.md` und `PaneViewMode`, je mit dem, was aus ihnen wird; der Plan sagt, welche Ansage dem Rahmen gehört (A8 des Schwesterplans) und welche der Komponente.
  - Prüfung: review · Befunde 10 und 11 beantwortet · manual
- [ ] Der erste Bereich ist an gelesenen Meldungen gewählt (Liste je Art), nicht an der Zählung; Entscheidung 3 und die offene Frage zu `git-bar` stimmen überein.
  - Prüfung: review · Befunde 8 und 10 beantwortet · manual
- [ ] Der Punkt „Fokus nach dem Dialog“ (28 von 108 ohne `return-focus`) ist entweder aus dem Problem genommen und als eigenes Ticket geschnitten (Vorgabe in `ui/ModalDialog.vue`, Regel in `docs/howto/dialog.md`), oder die Hypothese deckt ihn.
  - Prüfung: review · Befund 7 beantwortet · manual
- [ ] Die Zahlen sind berichtigt: „in 30 Tagen“ heißt Bestand, 244 und 667 mit Muster oder gestrichen, die 96 Umgehungen von `LoadingNotice` auf die echten Kandidaten gekürzt.
  - Prüfung: standard · Befunde 6, 12, 13 beantwortet · manual

## Comments

- 2026-12-24, geschnitten mit `slice-tickets` aus dem Plan „Komponenten-Bibliothek des Rahmens“.
- 2026-12-24, Person: Problem, Ziel und Alternativen schärft der Nutzer mit `frame-problem` in einer Sitzung.
