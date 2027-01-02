---
schema_version: 3
id: "pr-delivery-system-a-version-9105e9a"
title: "Delivery System A: Version sichtbar"
stage: "in-review"
assignees: []
claim:
  status: "open"
  since: null
collaborators: []
blocked_by: []
arbeitsstand: null
branch: "delivery-system/a-version-sichtbar"
base: "delivery-system/v1"
worktree: null
created_at: "2026-12-28T13:59:36.541Z"
updated_at: "2026-12-28T14:46:46.592Z"
github: null
---

# Delivery System A: Version sichtbar

`pr-delivery-system-a-version-9105e9a` · noch nicht auf GitHub · Stufe: in-review

## Worum es geht

**Was:** Kanal und Team-Aufträge nennen die Version des Delivery Systems. Benutzt eine Session einen anderen Kanal-Befehl als den auf dem Branch, erfährt sie es beim Lesen.

**Nutzen:** Heute merkt niemand, wenn Sessions mit verschiedenen Fassungen arbeiten. Danach sagt es der Kanal selbst.

**Outcome:** Nach dem nächsten Update benutzt keine Session unbemerkt eine alte Fassung. Zu sehen ist das am Hinweis beim Lesen.

**Vorhaben:** neben der Roadmap

## Tickets

- `.scratch/delivery-system/issues/01-version-im-laufenden-team.md` · Nachprüfen

## Von Hand prüfen

nichts

## Offen

- Sessions von heute bekommen den Hinweis erst, wenn sie einmal den neuen Startprompt erhalten.
- Windows und macOS sind nicht geprüft.

## Änderungen

<details>
<summary>Für Reviewer</summary>

- `channel.mjs`: neuer Befehl `version`, Feld `version` in `kanal.json`, Hinweis in `lesen`. Ein Kanal ohne das Feld läuft weiter.
- Niemand lädt einen neuen Befehl von selbst: Er kommt nur über den Startprompt des Nutzers.
- Die Angabe vom Branch wird nur gezeigt, wenn sie wie eine Version aussieht.
- `team.mjs`, `AUFTRAG.md`: Der Auftrag nennt die Version.
- `src/` ist unverändert.

</details>

## Prüfung

<details>
<summary>Checks auf dem letzten Commit</summary>

- [x] Tests beider Skills gegen echtes Git unter Linux: bestanden
- [x] `npm run typecheck`, `npm run quality:change` und `npm run check:push`: bestanden
- [ ] CI auf dem letzten Commit
- [ ] Unabhängige Prüfung

</details>

## Kommentare
