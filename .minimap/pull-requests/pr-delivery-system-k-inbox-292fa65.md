---
schema_version: 3
id: "pr-delivery-system-k-inbox-292fa65"
title: "Delivery System K: Dashboard für den Nutzer"
stage: "in-review"
assignees: []
collaborators: []
claim:
  status: "open"
  since: null
blocked_by: []
arbeitsstand: null
branch: "delivery-system/k-inbox-dashboard"
base: "delivery-system/v1"
worktree: null
created_at: "2026-12-28T20:28:53.298Z"
updated_at: "2026-12-28T20:28:53.298Z"
github: null
---

# Delivery System K: Dashboard für den Nutzer

`pr-delivery-system-k-inbox-292fa65` · noch nicht auf GitHub · Stufe: in-review

## Worum es geht

**Was:** Ein Befehl macht aus dem Kanal eines Teams eine HTML-Seite: was auf den Nutzer wartet, wer woran arbeitet, jeder Auftrag mit allem, was darauf kam, Entscheidungen und Verlauf.

**Nutzen:** Der Nutzer behält den Überblick und kann Arbeit nachvollziehen, ohne eine Session zu fragen.

**Outcome:** Derselbe Stand des Kanals ergibt immer dieselbe Seite. Kein Modell formuliert etwas, und jede Angabe verweist auf ihre Nachricht.

**Vorhaben:** neben der Roadmap

## Tickets

- `.scratch/delivery-system/issues/21-inbox-dashboard.md` · Nachprüfen

## Von Hand prüfen

- Die Seite am Handy öffnen, einen Auftrag aufklappen und den Verlauf nach einer Rolle filtern.

## Offen

- Aufträge, die nur beantwortet und nie als geliefert gemeldet wurden, stehen als „angenommen“ da. Die Seite sagt das; die Regel dazu kommt mit Inkrement I.
- Windows und macOS sind nicht geprüft.
- Ein Aufruf dauert bei gut 400 Nachrichten rund 5 Sekunden (Ticket 20).

## Änderungen

<details>
<summary>Für Reviewer</summary>

- `channel.mjs` rechnet: `fortschritt` kennt `--commit` (Zeit des Commits statt der Uhr) und `--alles`. Bestehende Felder sind unverändert, die Datei bleibt allein lauffähig.
- `dashboard.mjs` ordnet, `dashboard-page.mjs` zeichnet. Text aus dem Kanal wird maskiert, die Seite lädt nichts nach und schreibt nichts in den Kanal.
- Erste Fassung von der Inbox auf Wort des Nutzers, geprüft und ergänzt vom Product Owner des Delivery Systems.
- Version 1.3. `src/` ist unverändert.

</details>

## Prüfung

<details>
<summary>Checks auf dem letzten Commit</summary>

- [x] Tests beider Skills gegen echtes Git unter Linux, Typprüfung, `quality:change`, `check:push`: bestanden
- [ ] CI auf dem letzten Commit
- [ ] Unabhängige Prüfung

</details>

## Kommentare
