---
schema_version: 3
id: "pr-delivery-system-c-team-wie-im-a97b55d"
title: "Delivery System C: Team-Skill wie das laufende Team"
stage: "in-review"
assignees: []
claim:
  status: "open"
  since: null
collaborators: []
blocked_by: []
arbeitsstand: null
branch: "delivery-system/c-team-wie-im-einsatz"
base: "delivery-system/v1"
worktree: null
created_at: "2026-12-28T13:59:37.944Z"
updated_at: "2026-12-28T15:26:28.121Z"
github: null
---

# Delivery System C: Team-Skill wie das laufende Team

`pr-delivery-system-c-team-wie-im-a97b55d` · noch nicht auf GitHub · Stufe: in-review

## Worum es geht

**Was:** Ein neues Team startet mit den Rollen, wie sie heute geklärt sind. Wer das Delivery System selbst weiterentwickelt, kann dafür eine eigene Rolle dazunehmen.

**Nutzen:** Der Aufbau eines Teams braucht keine Nacharbeit von Hand, und keine zwei Rollen beanspruchen dasselbe.

**Outcome:** Annahme: Ein neues Team findet sich ohne Rückfragen zu Zuständigkeiten. Das zeigt der Probelauf (Ticket 05).

**Vorhaben:** neben der Roadmap

## Tickets

- `.scratch/delivery-system/issues/03-rollen-wie-im-laufenden-team.md` · Nachprüfen
- `.scratch/delivery-system/issues/04-entscheidungen-des-nutzers-an-einem-ort.md` · offen, führt der Delivery Manager beim Umstieg auf 1.1 aus; kein Code
- `.scratch/delivery-system/issues/05-probelauf-mit-echten-sessions.md` · offen, wartet auf den Nutzer; kein Code

## Von Hand prüfen

- Die Aufträge von Delivery Manager, Agile Coach und Product Owner nebeneinander lesen.

## Offen

- Enthält A (#5) und B (#6); zuerst diese übernehmen.
- Der Aufbau eines Teams mit echten Sessions ist weiter unerprobt.
- Windows und macOS sind nicht geprüft.

## Änderungen

<details>
<summary>Für Reviewer</summary>

- `product-team`: neue Vorlage `rollen/delivery-system.md`, nur auf Wunsch; Delivery Manager und Agile Coach neu beschrieben; Marke `system` nennt den Zuständigen für Skills, Formate und Regeln.
- `channel.mjs`: Dollarzeichen wörtlich, unsichtbare Zeichen in Rollentexten abgelehnt, Zweck eines Dokuments nur eine Zeile.
- Version 1.1 ist noch nicht verteilt und nimmt dieses Inkrement auf.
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
