---
schema_version: 3
id: "pr-delivery-system-r-git-meldungen-ddcc08d"
title: "Delivery System R: Git-Meldungen in jeder Sprache erkennen"
stage: "in-review"
assignees: []
collaborators: []
claim:
  status: "open"
  since: null
blocked_by: []
arbeitsstand: null
branch: "delivery-system/r-git-meldungen-sicher-erkennen"
base: "delivery-system/v1"
worktree: null
created_at: "2026-12-29T19:35:33.737Z"
updated_at: "2026-12-29T19:35:33.737Z"
github: null
---

# Delivery System R: Git-Meldungen in jeder Sprache erkennen

`pr-delivery-system-r-git-meldungen-ddcc08d` · noch nicht auf GitHub · Stufe: in-review

## Worum es geht

**Was:** Der Kanal-Befehl erkennt Sperren, Abbrüche und Ablehnungen auch dann, wenn Git auf dem Rechner nicht Englisch spricht.

**Nutzen:** Sonst griffen die Behebungen der letzten Tage auf einem deutsch eingestellten Rechner nur teilweise.

**Outcome:** Der Befehl verhält sich auf jedem Rechner gleich.

**Vorhaben:** neben der Roadmap

## Tickets

- `.scratch/delivery-system/issues/35-git-meldungen-sicher-erkennen.md` · Nachprüfen

## Von Hand prüfen

- Nichts.

## Offen

- Mit einem wirklich deutschen Git ist es nicht erprobt. Windows und macOS sind nicht geprüft.

## Änderungen

<details>
<summary>Für Reviewer</summary>

- `channel.mjs`: `LC_ALL=C` für jeden Aufruf von Git; HTTP 4xx außer 408 ist eine Ablehnung; Adressen zählen beim Erkennen nicht mit.
- `src/` ist unverändert.

</details>

## Prüfung

<details>
<summary>Checks auf dem letzten Commit</summary>

- [x] Tests beider Skills gegen echtes Git unter Linux, Typprüfung, `quality:change`, `check:push`: bestanden
- [ ] CI auf dem letzten Commit
- [ ] Unabhängige Prüfung

</details>

## Kommentare
