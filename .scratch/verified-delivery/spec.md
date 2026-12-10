---
title: "Verified Delivery"
description: "Die Arbeit eines Agenten prüfen und abnehmen: vollständige Änderungen, Nachweise je Abnahmekriterium, unabhängige Review und Integration."
epic: "agentic-development"
---

# Verified Delivery

Agenten liefern schnell, aber ob ein Ergebnis stimmt, kostet den Menschen am meisten Zeit. Heute endet eine Umsetzung in Minimap mit angehakten Kriterien und einem Ticket in der Prüfspalte; was sich geändert hat, ob die Checks wirklich liefen und auf welchem Stand, sieht der Nutzer nur außerhalb der App (Git, IDE, CI). Dieser Bereich macht aus dem Schritt „Nachprüfen“ eine Abnahme mit Belegen: alle Änderungen eines Auftrags, ein Nachweis je Kriterium, eine Review, die nicht vom Autor selbst kommt, und eine menschliche Entscheidung.

Die Produktrecherche vom 2026-12-10 („Minimap – Product Research & Competitive Review“, lokal unter `docs/research/`, nicht versioniert) empfiehlt das als führendes Differenzierungsmerkmal nach dem Worktree-Lebenszyklus (Kapitel 4.3, 7 und 14). Claude Code Desktop, Conductor und Codex bieten Diff-Review; dass einer davon ihn mit Ticket, Abnahmekriterien und Nachweisen im Repo verbindet, fand die Recherche nicht belegt (ungeprüft, nicht ausgeschlossen).

Stand: nur Recherche, kein Grilling. Alles unten ist Vorschlag.

## Kandidaten aus der Recherche (nicht entschieden)

| Research-ID | Bedarf | Vorschlag |
|---|---|---|
| G03 | Unklar, welche Dateien ein Auftrag wirklich geändert hat | Nur lesende Ansicht „Änderungen“ aus Git-Status und Diff gegen die Basis des Worktrees, mit neuen, gelöschten, umbenannten und nicht versionierten Dateien; ohne bekannte Basis keine Vollständigkeit vortäuschen |
| G04 | Review verlangt den externen Editor | Diff je Datei, Kommentar an Datei und Zeile, Übergabe an eine Session; Kommentar wird „veraltet“, wenn sich der Diff ändert |
| G05 | Häkchen allein sind kein Beweis | Nachweis je Abnahmekriterium: Test, Log, Screenshot oder Commit, mit Quelle, Zeit und SHA; automatische und manuelle Nachweise unterschieden |
| G06 | Session endet ohne brauchbares Ergebnis | Zustand eines **Laufs** getrennt vom Status der Session und vom Ticketstatus: Ergebnis, Fehlerursache, „Prüfung nötig“, „Abnahme verweigert“ |
| G07 | Reviews sind nicht wiederholbar | Vorlagen für Umsetzer und Prüfer; der Prüfer liest Auftrag, Diff und Tests; eine Selbstprüfung gilt nicht als unabhängige Review |
| G08 | Branch scheint fertig, Integration bricht | Abweichung und Konflikte zur Basis, Link auf den PR, Nachprüfung am Ziel-SHA; Minimap merged weiter nicht selbst |
| G12 | Anforderungen und Tests schwer zuzuordnen | Leichte Verfolgbarkeit: Ticket → Kriterium → Nachweis → Commit oder PR; fehlende Abdeckung erkennbar |

User Stories US01 (Prüfen) und US02 (Abnehmen) der Recherche gehören hierher.

### Invarianten (Vorschlag)

- Ein Ticket schließt nie allein, weil ein Agent fertig ist oder alle Häkchen gesetzt sind.
- Ein Nachweis hängt an einem Commit oder Arbeitsbaum; ändert sich danach Relevantes, steht er sichtbar auf „erneut prüfen“.
- Fehlt eine Quelle, heißt es „unbekannt“ oder „veraltet“, nie „erledigt“.
- Laufzeitdaten gehen nicht von selbst ins Repo; teilbare Ergebnisse schreibt der Nutzer bewusst.

## Offene Fragen

1. **Git-Grenze.** `PRODUCT.md` schließt ein Git-Interface für Version 1 aus, [ADR 0016](../../docs/adr/0016-git-nur-fuer-worktrees.md) erlaubt `git` nur für Worktrees und [ADR 0017](../../docs/adr/0017-git-status-in-der-statusleiste.md) für den Stand in der Statusleiste. Eine lesende Ansicht der Änderungen (G03) braucht `git diff`. Wird die Grenze verschoben, braucht es ein neues ADR.
2. **Wo stehen Nachweise?** Im Ticket (Markdown, versioniert, für das Team sichtbar), im Benutzerdatenordner (lokal) oder getrennt nach Art? Das Ticketformat in `docs/agents/issue-tracker.md` hat dafür noch keinen Platz.
3. **Lauf und Session.** Braucht Minimap einen eigenen Begriff **Lauf** (ein Auftrag, ausgeführt von einer oder mehreren Sessions) neben Session und Ticket? Er würde auch dem Verlauf des Autopiloten (`always-on-agents/07`) dienen.
4. **Reihenfolge.** Die Recherche setzt Worktrees vor Änderungen, Änderungen vor Review, Nachweise vor Abnahme. Die Ansicht der Änderungen hängt an `worktree-management/03` (Zugang zu `git`) und `worktree-management/04`.

## Verwandt

- [Worktree Management](../worktree-management/spec.md): Basis und Branch eines Auftrags, „Zusammenführen …“.
- [Workflow-Board](../workflow-board/spec.md): Prüfspalte, Ticket-Details, Abnahmekriterien.
- [Session Templates](../session-templates/spec.md): Vorlagen für Umsetzer und Prüfer.
- [Always on Agents](../always-on-agents/spec.md): Läufe ohne Nutzer, Ende in der Prüfspalte.

## Tickets

[issues/](issues/)
