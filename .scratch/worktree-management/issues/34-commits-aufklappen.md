---
stage: verify
---

# 34: Commits zum Aufklappen mit Nachricht und Dateien

**What to build:** Ein Commit in der Ansicht eines Worktrees klappt auf zu seiner Nachricht und den Dateien, die er geändert hat; jede Datei öffnet sich oder zeigt ihren Diff in diesem Commit.

**Type:** task

**Blocked by:** 29, 30

**Status:** ready-for-agent

Plan: [spec.md](../spec.md), Abschnitt „Neuordnung der Ansicht (Recherche und Clickdummy, 2026-12-14)“; [Clickdummy](../prototype/worktree-ansicht/README.md) (Ticket 27). Entscheidung Q55.

## Abnahmekriterien

- [x] Jede Commit-Zeile ist ein Knopf mit Pfeil (`aria-expanded`, Enter und Leertaste); aufgeklappt bleibt bis zum Wechsel des Worktrees, nicht gemerkt.
- [x] Aufgeklappt: der Rest der Nachricht ohne Betreff in Mono mit den Zeilenumbrüchen des Autors (leer: nichts), darunter die Dateien des Commits als Zeilen wie in „Geänderte Dateien“ (Art, Zeilen dazu und weg, `alt → neu`).
- [x] Klick auf eine Datei öffnet sie wie nach Q53; ± öffnet den Diff dieser Datei in diesem Commit, Vergleich im Kopf „Commit <kurz>“.
- [x] Nachricht, Dateien und Diff je Commit nur lesend, mit Namen am Port, gelesen erst beim Aufklappen bzw. Öffnen; Befehle wie in ADR 0016, „Inhalt eines Commits“ (nur Hashes aus der Liste, Pfade aus der Liste des Commits, einmal je Hash gelesen).
- [x] Unit-Tests für Leser, Adapter, Route und Komponente; ein E2E-Fall.

## Comments

**2026-12-15:** Gebaut in Welle 4 (55ce9d165, 9d10468f0, 9630c1881), Prüfung am Ende. Der Hauptprozess prüft Hashes gegen die zuletzt gelesene Liste der Ansicht.

**2026-12-15, Prüfung am Ende (Stand `5e46a70e7`):**

- `npm run check` grün: 14112 Tests bestanden, 41 übersprungen. `npm run quality:change -- --base origin/main` grün.
- E2E (fake) 249 bestanden, 2 rot, 1 übersprungen. Rot sind `32b` („ein Chat: Enter öffnet ihn in der Inbox“) und `40-agent-inbox-lesen`. Beide fallen nach `22e` auch auf unverändertem `main` (`87c238eef`) aus und laufen ohne `22e` grün: `22e` lässt einen Filter der Inbox stehen. Nicht aus diesem Ticket.
- Echte App unter Windows mit einem Beispiel-Repo ohne Sessions angesehen; kein Screenreader, macOS und Linux nicht geprüft.
- Gesehen: Nachricht, Dateien, gelöschte und umbenannte Datei in einem aufgeklappten Commit. Auch der erste Commit eines Branches ohne gemeinsame Geschichte lässt sich aufklappen (Test mit echtem Git).
- Die Lesebefehle für einen Commit teilt sich die Ansicht mit der Git-Leiste; sie hängen nicht mehr an `log.showSignature`, `log.diffMerges` und `log.showRoot`.
- Grenze: Eine Datei aus einem älteren Commit öffnet ihren heutigen Stand, oder nichts, wenn es sie nicht mehr gibt.
