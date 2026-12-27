---
stage: verify
---

# 28: Zustand und nächster Schritt im Kopf der Worktree-Ansicht

**What to build:** Unter dem Namen eines Worktrees steht sein Zustand in Faktenwörtern und genau ein Schritt seines Lebenszyklus als Primärknopf oder, wenn gesperrt, mit Grund als Wort; Werkzeuge und weitere Aktionen stehen eine Ebene tiefer.

**Type:** task

**Blocked by:** none

**Status:** ready-for-agent

Plan: [spec.md](../spec.md), Abschnitt „Neuordnung der Ansicht (Recherche und Clickdummy, 2026-12-14)“; [Clickdummy](../prototype/worktree-ansicht/README.md) (Ticket 27); [Informationsarchitektur](../research/worktree-ansicht-redesign/informationsarchitektur.md). Entscheidungen Q43, Q45, Q46, Q52; aus STORY-01, STORY-05, STORY-08.

## Abnahmekriterien

- [x] Eine reine Funktion in `src/shared` leitet aus `WorktreeView`, den Angeboten und dem Ticket des Besitzers den Schritt ab, nach der Tabelle der Informationsarchitektur (Vorbereiten, Zusammenführen …, Aufräumen, Worktree entfernen …, Eintrag entfernen …, keiner), mit Sperrgrund aus den Sessions, die den Worktree halten. Kein neuer Git-Befehl. Name nicht `nextStep` (belegt in `worktree-cleanup.ts`).
- [x] Faktenzeile unter dem Namen: Fortschritt · offene Änderungen · Ticket (erledigt, in Prüfung, offen) · „n Commits zurück“ · nicht vorbereitet, dann Besitzer und `Branch ← Basis`. Nie „bereit“. „offene Änderungen“ verdeckt „n Commits voraus“ nicht mehr.
- [x] Der Schritt ist der eine Primärknopf der Ansicht; „Neue Session“ wird sekundär (Q43). Ohne Schritt ist nichts hervorgehoben, auch nicht bei „n Commits voraus · Ticket offen“ und „sauber“ (Q45).
- [x] Ein gesperrter Schritt bleibt sichtbar und fokussierbar (`aria-disabled`) und nennt den Grund („Aufräumen · 1 Session läuft“).
- [x] „Ticket in Prüfung“, wenn das Ticket in einer Prüfspalte steht, gelesen aus dem Board (Q46), mit „Zusammenführen …“ als Schritt.
- [x] Werkzeuge leise daneben: Im Explorer öffnen, Im Terminal öffnen, Pfad kopieren und die nicht hervorgehobenen Aktionen; dieselben Einträge wie im Menü ⋯ des Reiters.
- [x] Die Faktenzeile aus Q35 (Commit, Zeit, Ordner) und die Statuszähler entfallen in der Ansicht eines Worktrees (Q52). Vor dem ersten Lesen steht „Zustand unbekannt“ statt eines Schritts.
- [x] Neue Wörter im Katalog de und en: „Ticket offen“, „Ticket in Prüfung“; „n Commits zurück“ als einziges Wort für den Abstand zur Basis.
- [x] Unit-Tests für die Funktion (jeder Zustand der Tabelle) und die Komponente; E2E `tests/e2e/fake/23-worktrees.e2e.mjs` angepasst.

## Comments

**2026-12-15:** Gebaut in Welle 1 (9464c9d93, dbb576338, c7750eddb), Prüfung am Ende. Fehlt der Ordner, lässt der Kopf Explorer und Terminal weg, das Menü zeigt sie gesperrt. „Nicht vorbereitet“ geht vor „zusammengeführt“.

**2026-12-15, Prüfung am Ende (Stand `5e46a70e7`):**

- `npm run check` grün: 14112 Tests bestanden, 41 übersprungen. `npm run quality:change -- --base origin/main` grün.
- E2E (fake) 249 bestanden, 2 rot, 1 übersprungen. Rot sind `32b` („ein Chat: Enter öffnet ihn in der Inbox“) und `40-agent-inbox-lesen`. Beide fallen nach `22e` auch auf unverändertem `main` (`87c238eef`) aus und laufen ohne `22e` grün: `22e` lässt einen Filter der Inbox stehen. Nicht aus diesem Ticket.
- Echte App unter Windows mit einem Beispiel-Repo ohne Sessions angesehen; kein Screenreader, macOS und Linux nicht geprüft.
- Gesehen: „fremd gesperrt“ im Kopf, „Worktree entfernen …“ mit diesem Grund gesperrt. „Nicht vorbereitet“ geht vor „zusammengeführt“.
- Grenze: Per Squash zusammengeführt und danach wieder offene Änderungen zeigt erneut „n Commits voraus“.
