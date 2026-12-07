# 04: Git-Stand im Dateibaum

**Früher:** `git-branch/04`

**What to build:** Der Dateibaum im Explorer zeigt, welche Dateien geändert, neu oder von Git ignoriert sind, mit einem Buchstaben oder Wort neben der gedämpften Farbe.

**Type:** grilling

**Status:** needs-triage

## Comments

- Aus der UI/UX-Prüfung des Explorers (Impeccable critique, 7. Dezember 2026, Befund F7). Entschieden mit dem Nutzer: später als eigenes Ticket, nicht in der Feinschliff-Runde.
- Zu klären: Datenquelle im Hauptprozess (`git status --porcelain`, Aktualisierung wie beim Branch), Kennzeichen (M, A, ?, ignoriert ausgegraut) und Abgrenzung zu „Minimap ist keine Git-Oberfläche“ (PRODUCT.md, „Not in version 1“).
