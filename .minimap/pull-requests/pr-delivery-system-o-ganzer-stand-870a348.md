---
schema_version: 3
id: "pr-delivery-system-o-ganzer-stand-870a348"
title: "Delivery System O: Halb geholter Stand hält den Kanal nicht auf"
stage: "in-review"
assignees: []
collaborators: []
claim:
  status: "open"
  since: null
blocked_by: []
arbeitsstand: null
branch: "delivery-system/o-ganzer-stand-geholt"
base: "delivery-system/v1"
worktree: null
created_at: "2026-12-29T14:50:19.201Z"
updated_at: "2026-12-29T14:50:19.201Z"
github: null
---

# Delivery System O: Halb geholter Stand hält den Kanal nicht auf

`pr-delivery-system-o-ganzer-stand-870a348` · noch nicht auf GitHub · Stufe: in-review

## Worum es geht

**Was:** Liegt der neueste Stand des Kanals erst teilweise im Klon, holt der Kanal-Befehl den Rest, statt zu scheitern.

**Nutzen:** Zwei Befehle zugleich im selben Klon konnten einen davon scheitern lassen. Brach einer beim Holen ab, ging in diesem Klon nichts mehr, bis eine neue Nachricht kam.

**Outcome:** Die Windows-Tests der vollen CI scheitern nicht mehr daran, und keine Session bleibt so hängen.

**Vorhaben:** neben der Roadmap

## Tickets

- `.scratch/delivery-system/issues/32-halb-geholter-stand.md` · Nachprüfen

## Von Hand prüfen

- Nichts; der Fehler zeigt sich nur beim gleichzeitigen Holen.

## Offen

- Windows ist nicht geprüft. Nachgestellt ist der Fehler mit einem halben Abruf, nicht mit echter Gleichzeitigkeit.

## Änderungen

<details>
<summary>Für Reviewer</summary>

- Erster Commit: nur `channel.mjs`, damit ihn das Hauptprojekt (#372) allein übernehmen kann. Er prüft den ganzen Stand und die Kette seiner Vorgänger statt nur den Commit.
- Zweiter Commit: Test und Ticket. `src/` ist unverändert.

</details>

## Prüfung

<details>
<summary>Checks auf dem letzten Commit</summary>

- [x] Tests beider Skills gegen echtes Git unter Linux, Typprüfung, `quality:change`, `check:push`: bestanden
- [ ] CI auf dem letzten Commit
- [ ] Unabhängige Prüfung

</details>

## Kommentare
