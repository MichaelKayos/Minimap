# 135: Zustand der Oberfläche je Profil verlässt `settings.json`

**What to build:** Die 13 Schlüssel für Zustand der Oberfläche, die einmal je Profil gelten, und der Merker `closeHintShown` ziehen aus `settings.json` in den Speicher aus 134.

**Type:** task

**Blocked by:** 134

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 7 · Entscheidungen 82, 122, 131

**Anforderungen:** A14, A28

Keine der 67 Zeilen. Schlüssel (14): `markdownShare`, `markdownMode`, `sidebarWidth`, `rightSidebarWidth`, `sidebarCollapsed`, `recentSessionTemplates`, `sessionsLayout`, `worktreeSections`, `workflowOpenOnly`, `workflowLibraryLayout`, `workflowLayout`, `workflowTicketSession`, `workflowBugSession`, `closeHintShown`. Beim Schnitt gezählt: 22 Dateien unter `src/` nennen einen dieser Schlüssel, neun davon `markdownMode`.

## Abnahmekriterien

- [ ] `settings.json` hält keinen der 14 Schlüssel aus dem Hinweis mehr, und `settings.list` nennt keinen von ihnen.
  - Prüfung: standard · Test gegen die Liste aus dem Hinweis · manual
- [ ] Der Speicher hält die Werte einmal je Profil; ein ungültiger Wert fällt auf die Vorgabe.
  - Prüfung: standard · Test des Adapters mit beschädigtem Wert · manual
- [ ] Der Umzug ist ein Schritt des Mechanismus aus 120, mit Sicherung der alten Datei; kein Wert geht verloren, und ein zweiter Lauf ändert nichts (A28).
  - Prüfung: critical · Test mit einem Profil alter Form unter `fixtures/`: Werte vor und nach dem Umzug gleich, zweiter Lauf ohne Änderung · manual
- [ ] Breiten, Anordnungen und die zuletzt gewählten Vorlagen stehen nach einem Neustart wie vorher.
  - Prüfung: standard · die betroffenen E2E-Journeys · manual

## Comments
