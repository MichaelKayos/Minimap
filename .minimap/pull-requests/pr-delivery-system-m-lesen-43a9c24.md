---
schema_version: 3
id: "pr-delivery-system-m-lesen-43a9c24"
title: "Delivery System M: Kanal hält Unlesbares nicht für leer"
stage: "in-review"
assignees: []
collaborators: []
claim:
  status: "open"
  since: null
blocked_by: []
arbeitsstand: null
branch: "delivery-system/m-lesen-scheitert-nicht-still"
base: "delivery-system/v1"
worktree: null
created_at: "2026-12-28T22:00:48.500Z"
updated_at: "2026-12-28T22:00:48.500Z"
github: null
---

# Delivery System M: Kanal hält Unlesbares nicht für leer

`pr-delivery-system-m-lesen-43a9c24` · noch nicht auf GitHub · Stufe: in-review

## Worum es geht

**Was:** Der Kanal-Befehl hält eine Datei, die er gerade nicht lesen kann, nicht mehr für leer. Er arbeitet außerdem in jedem Ordner des Klons gleich.

**Nutzen:** Ein Eintrag konnte bisher ein gemeinsames Dokument überschreiben. Aus einem Unterordner sah eine Session keine einzige Nachricht, ohne Hinweis.

**Outcome:** Der Kanal verliert nichts still: Er liest alles, oder er bricht mit dem Grund ab.

**Vorhaben:** neben der Roadmap

## Tickets

- `.scratch/delivery-system/issues/24-lesen-scheitert-nicht-still.md` · Nachprüfen

## Von Hand prüfen

- In einem Unterordner des Klons `lesen` aufrufen: Die offenen Nachrichten stehen da.

## Offen

- Laufende Sessions haben die alte Kopie, bis sie den neuen Startprompt bekommen.
- Windows und macOS sind nicht geprüft; der echte Fall unter Windows ist nicht nachgestellt.

## Änderungen

<details>
<summary>Für Reviewer</summary>

- Erster Commit: übernommen aus dem Hauptprojekt (#372, `26d9451fef`), nur der Test-Helfer liegt hier in `session-channel.testutil.ts`.
- Zweiter Commit: `git ls-tree` immer mit `--full-tree`. Ohne das sucht es relativ zum aktuellen Ordner, und die Behebung greift dort nicht.
- Gehört zu Version 1.3, die noch nicht verteilt ist. `src/` ist unverändert.

</details>

## Prüfung

<details>
<summary>Checks auf dem letzten Commit</summary>

- [x] 89 Tests beider Skills gegen echtes Git unter Linux, Typprüfung, `quality:change`, `check:push`: bestanden
- [ ] CI auf dem letzten Commit
- [ ] Unabhängige Prüfung

</details>

## Kommentare
