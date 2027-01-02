---
schema_version: 3
id: "pr-delivery-system-l-architekt-und-f2170d1"
title: "Delivery System L: Solution Architekt und Integration Manager"
stage: "in-review"
assignees: []
collaborators: []
claim:
  status: "open"
  since: null
blocked_by: []
arbeitsstand: null
branch: "delivery-system/l-architekt-und-integration"
base: "delivery-system/v1"
worktree: null
created_at: "2026-12-28T21:46:05.422Z"
updated_at: "2026-12-28T21:46:05.422Z"
github: null
---

# Delivery System L: Solution Architekt und Integration Manager

`pr-delivery-system-l-architekt-und-f2170d1` · noch nicht auf GitHub · Stufe: in-review

## Worum es geht

**Was:** Das Team-Skill nimmt zwei Agenten des Hauptprojekts auf: den Solution Architekten mit mehr Verantwortung (#406 dort) und den Integration Manager als Zusatzrolle (#396 dort).

**Nutzen:** Beide Agenten kommen in ein Team, ohne dass zwei Rollen dasselbe tun oder zwei Stellen Aufträge verteilen.

**Outcome:** Ein neues Team hat jemanden, der Architekturdokument und Code beieinander hält, und auf Wunsch jemanden, der aufeinander aufbauende Pull Requests mergebar hält.

**Vorhaben:** neben der Roadmap

## Tickets

- `.scratch/delivery-system/issues/23-architekt-und-integration-manager.md` · Nachprüfen

## Von Hand prüfen

- Die beiden Rollenvorlagen lesen: Stimmen Zuständigkeit und Grenzen?

## Offen

- Die Skills `steer-architecture` und `integrate-stack` kommen erst mit #406 und #396 des Hauptprojekts. Die Rollen arbeiten auch ohne sie.
- Mit echten Sessions ist keine der beiden Rollen erprobt.
- Windows und macOS sind nicht geprüft.

## Änderungen

<details>
<summary>Für Reviewer</summary>

- `architekt.md` neu gefasst, `integration.md` neu; der Eintrag für die Teamdatei steht in `SKILL.md`, wie beim Product Owner des Delivery Systems.
- `team.mjs`: Marke `stapel` nennt den Integration Manager oder ohne ihn die Leitung.
- Neue Teams geben dem Architekten einen eigenen Branch. Ältere Teamdateien gelten unverändert.
- Aufträge verteilt weiter nur der Delivery Manager. Jeder Übertrag braucht das Ja des Nutzers.
- Version 1.4. `src/` ist unverändert.

</details>

## Prüfung

<details>
<summary>Checks auf dem letzten Commit</summary>

- [x] Tests von `product-team` gegen echtes Git unter Linux, Typprüfung, `quality:change`, `check:push`: bestanden
- [ ] CI auf dem letzten Commit
- [ ] Unabhängige Prüfung

</details>

## Kommentare
