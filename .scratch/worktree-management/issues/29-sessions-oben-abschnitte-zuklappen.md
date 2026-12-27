---
stage: verify
---

# 29: Session-Karten oben, Abschnitte zum Zuklappen

**What to build:** In der Ansicht eines Worktrees stehen die Session-Karten direkt unter dem Kopf, darunter Commits, Geänderte Dateien, Offene Änderungen und „n beendet“ als Abschnitte zum Zuklappen.

**Type:** task

**Blocked by:** 28

**Status:** ready-for-agent

Plan: [spec.md](../spec.md), Abschnitt „Neuordnung der Ansicht (Recherche und Clickdummy, 2026-12-14)“; [Clickdummy](../prototype/worktree-ansicht/README.md) (Ticket 27); [Informationsarchitektur](../research/worktree-ansicht-redesign/informationsarchitektur.md). Entscheidungen Q47, Q48, Q51.

## Abnahmekriterien

- [x] Reihenfolge: Rückweg und Name, Zustand und Schritt, Session-Karten (Raster wie in „Alle Sessions“, „braucht dich“ zuerst, „Neue Session“ startet in diesem Worktree), dann die Abschnitte. Das Raster bleibt eines; Kacheln anderer Worktrees bleiben verborgen samt Terminal.
- [x] Commits, Geänderte Dateien, Offene Änderungen und „n beendet“ sind Abschnitte mit Knopf (Pfeil, Titel, Zahl, `aria-expanded`); ab Werk offen, „n beendet“ zu; der Stand bleibt je Abschnitt in den Einstellungen des Renderers gemerkt.
- [x] Ein Abschnitt mit 0 Einträgen steht zu; aufklappen geht, wird nicht gemerkt (Q51).
- [x] Lange Commit-Betreffe schieben Autor, Zeit und Zeilenzahlen nicht mehr aus dem Bild (`worktree-details.css` mit fester Spalte `minmax(0, 1fr)`).
- [x] Unit-Tests für die Komponenten; E2E angepasst.

## Comments

**2026-12-15:** Gebaut in Welle 2 (089ca2e78), Prüfung am Ende. „braucht dich“ steht vor der Karte „Neue Session“; „Gruppieren“ wirkt in der Ansicht eines Worktrees nicht. Der Stand der Abschnitte gilt für alle Worktrees gemeinsam.

**2026-12-15, Prüfung am Ende (Stand `5e46a70e7`):**

- `npm run check` grün: 14112 Tests bestanden, 41 übersprungen. `npm run quality:change -- --base origin/main` grün.
- E2E (fake) 249 bestanden, 2 rot, 1 übersprungen. Rot sind `32b` („ein Chat: Enter öffnet ihn in der Inbox“) und `40-agent-inbox-lesen`. Beide fallen nach `22e` auch auf unverändertem `main` (`87c238eef`) aus und laufen ohne `22e` grün: `22e` lässt einen Filter der Inbox stehen. Nicht aus diesem Ticket.
- Echte App unter Windows mit einem Beispiel-Repo ohne Sessions angesehen; kein Screenreader, macOS und Linux nicht geprüft.
- Gesehen: Fenster mit 1030 px, lange Betreffzeile schiebt Autor und Zeit nicht weg. Karten mit echten Sessions nicht live angesehen.
- Der Klappstand gilt für alle Worktrees gemeinsam; „Gruppieren“ wirkt in der Ansicht eines Worktrees nicht.
