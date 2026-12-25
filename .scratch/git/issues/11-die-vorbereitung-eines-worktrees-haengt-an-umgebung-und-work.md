# 11: Die Vorbereitung eines Worktrees hängt an Umgebung und Worktree, nicht an Fenster und `requestId`

**What to build:** Die Vorbereitung eines Worktrees (`git.prepareWorktree`) wird je Umgebung und Worktree unter einer eigenen Kennung geführt und lässt sich ohne Fenster starten, beobachten und abbrechen; heute hängt sie an Verbindung und `requestId` eines Fensters.

**Type:** task

**Blocked by:** agenten-zugriff/54, workflow-board/68

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 9 · Entscheidungen 76, 97, 107

**Anforderungen:** A2, A4, A25, A26

Erhebung: [Git, Worktrees und Pull Requests](../../architecture/research/einordnung/a-git.md), „Tiefe Bindung an ein Fenster“ (2). Das Feld `approved` bleibt in diesem Ticket; die Trennung von Zulassen und Ausführen baut 17, die Operationen 18.

## Abnahmekriterien

- [ ] Der Dienst führt eine Vorbereitung je Umgebung und Worktree unter einer Kennung, die der Kern vergibt. Start, Abbruch und Schritte (`copying`, `setup`) nehmen keine Verbindung eines Fensters. Je Worktree läuft höchstens eine Vorbereitung.
  - Prüfung: standard · Unit-Test des Dienstes; Test: zweiter Start für denselben Worktree wird abgewiesen · manual
- [ ] Die Schritte einer Vorbereitung sind ohne Fenster lesbar; das Fenster bekommt `git.preparation` wie heute.
  - Prüfung: standard · Test: Schritte einer Vorbereitung ohne Fenster lesen · manual
- [ ] Die Prüfung `permitted` fragt am Dienst nach Umgebung und Worktree, nicht ob das rufende Fenster noch offen ist. Endet die Umgebung, bricht die Vorbereitung ab, und kein Prozess bleibt, unter Windows, macOS und Linux.
  - Prüfung: critical · Test: Umgebung endet in der Phase `setup`; dazu ein `*.platform.test.ts` · manual
- [ ] Ein Abbruch trifft die Vorbereitung nach ihrer Kennung, gleich von welchem Aufrufer; `worktrees.cleanUp` wartet weiter auf eine laufende Vorbereitung (`worktreeHolds`).
  - Prüfung: standard · Test: Abbruch durch einen zweiten Aufrufer; Aufräumen während einer Vorbereitung · manual
- [ ] Im Fenster ändert sich nichts: „Vorbereiten“, „Ausführen“ nach der Zustimmung und „Abbrechen“ arbeiten wie bisher.
  - Prüfung: standard · Bestehende Tests der Vorbereitung laufen; die betroffenen E2E-Journeys · manual

## Comments
