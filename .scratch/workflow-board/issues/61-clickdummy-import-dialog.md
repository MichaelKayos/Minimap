---
stage: verify
---

# 61: Clickdummy Import-Dialog

**What to build:** Ein Clickdummy unter `prototype/anforderungen-importieren/` mit dem Dialog „Anforderungen importieren“: Quelle wählen, Felder, Typ-Zuordnung, Status-Zuordnung, Vorschau mit Zählern und Ergebnis ([Spec](../specs/anforderungen-importieren.md), Entscheidungen 3, 4, 10, 12).

**Type:** prototype

**Status:** needs-triage

## Abnahmekriterien

- [x] Der Dialog zeigt je gefundenem Typ und Status die Anzahl und ein Auswahlfeld; die Vorschau zählt Epics, Features, Tickets, übersprungen, ohne Elternteil, nicht gefunden und doppelte Namen, jeweils als Wort.
  - Prüfung: review · Durchgeklickt im Clickdummy · studio
  - Beleg: manuell · Clickdummy durchgeklickt (README, Zustände #zuordnung, #vorschau, #probleme)
- [x] Das Ergebnis nennt geschaffene und gescheiterte Dateien und führt zum Feature Backlog.
  - Prüfung: review · Durchgeklickt im Clickdummy · studio
  - Beleg: manuell · Zustand #ergebnis&teilfehler im Clickdummy
- [x] Keine erklärenden Hinweissätze; alle Texte aus dem Katalog, Deutsch und Englisch.
  - Prüfung: review · Texte gelesen · studio
  - Beleg: manuell · Texte aus src/shared/i18n/*/workflow/requirements-import.ts, Lint-Test feste-texte grün
- [x] Der Nutzer hat den Clickdummy abgenommen; Änderungen stehen in der Spec.
  - Prüfung: critical · Abnahme durch den Nutzer · manual
  - Beleg: manuell · Nutzer hat den Clickdummy am 18.12.2026 abgenommen

## Comments

- 18.12.2026: Clickdummy unter [prototype/anforderungen-importieren/](../prototype/anforderungen-importieren/README.md) (Commits fd08e7bf7, a8c35e408, 6a6e1562e), vom Nutzer abgenommen. Abweichungen zur Spec stehen im README: Menü „⋯“ in der Kopfzeile neu, Vorschau als eigener Schritt, Problemlisten schon in der Vorschau (höchstens zehn), zusätzliche Zeilen „schon importiert“ und „ohne Feature“.
