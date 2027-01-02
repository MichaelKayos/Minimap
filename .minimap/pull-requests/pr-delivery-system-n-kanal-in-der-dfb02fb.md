---
schema_version: 3
id: "pr-delivery-system-n-kanal-in-der-dfb02fb"
title: "Delivery System N: Kanal der Factory in der Inbox, Plan und Tickets"
stage: "refinement"
assignees: []
collaborators: []
claim:
  status: "open"
  since: null
blocked_by: []
arbeitsstand: null
branch: "delivery-system/n-kanal-in-der-inbox"
base: "delivery-system/v1"
worktree: null
created_at: "2026-12-28T22:07:18.104Z"
updated_at: "2026-12-28T22:07:18.104Z"
github: null
---

# Delivery System N: Kanal der Factory in der Inbox, Plan und Tickets

`pr-delivery-system-n-kanal-in-der-dfb02fb` · noch nicht auf GitHub · Stufe: refinement

## Worum es geht

**Was:** Plan und Tickets dafür, dass der Kommunikationskanal jeder Factory in Minimaps Inbox steht, dort beantwortet und eingestellt wird. Sessions außerhalb von Minimap reden weiter über Git.

**Nutzen:** Der Nutzer liest und beantwortet Fragen des Teams dort, wo er auch seine lokalen Agenten sieht.

**Outcome:** Annahme: Fragen des Teams beantwortet er direkt in der Inbox, und kein Team muss dafür etwas umstellen.

```mermaid
flowchart LR
  N[Du in der Inbox] <--> M[Minimap]
  M <--> K[Kanal der Factory im Git]
  K <--> C[Cloud-Sessions]
  K <--> X[Codex und andere Rechner]
  M <--> L[Lokale Sessions]
```

**Vorhaben:** neben der Roadmap

## Tickets

- `.scratch/delivery-system/issues/25-kanalformat-als-vertrag.md` · offen
- `.scratch/delivery-system/issues/26-clickdummy-kanal-in-der-inbox.md` · offen
- `.scratch/delivery-system/issues/27-inbox-liest-den-kanal.md` · offen
- `.scratch/delivery-system/issues/28-inbox-schreibt-in-den-kanal.md` · offen
- `.scratch/delivery-system/issues/29-kanal-je-factory-einstellen.md` · offen
- `.scratch/delivery-system/issues/30-lokale-session-nimmt-teil.md` · offen

## Von Hand prüfen

- Den Plan lesen: `.scratch/delivery-system/specs/kanal-in-der-inbox.md`

## Offen

- K1 ist entschieden: Der Nutzer bekommt im Kanal eine eigene Stimme. Sie ist nie eine Freigabe.
- Der Weg braucht einen ADR und das Gegenlesen des Solution Architekten; er berührt #388 im Hauptprojekt.
- Gebaut wird nichts vor dem ersten Release. 26 bis 30 warten auf den Session-Kern und #372.

## Änderungen

<details>
<summary>Für Reviewer</summary>

- Nur Plan und Tickets, kein Code.

</details>

## Prüfung

<details>
<summary>Checks auf dem letzten Commit</summary>

- [x] `check:push` bestanden, jede Anforderung hat ein Ticket (`npm run wertstrom:spur`)
- [ ] CI auf dem letzten Commit

</details>

## Kommentare
