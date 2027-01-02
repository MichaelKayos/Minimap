---
schema_version: 3
id: "pr-delivery-system-h-pause-und-e227fe3"
title: "Delivery System H: Pause und Fortschritt im Kanal"
stage: "in-review"
assignees: []
claim:
  status: "open"
  since: null
collaborators: []
blocked_by: []
arbeitsstand: null
branch: "delivery-system/h-pause-und-fortschritt"
base: "delivery-system/v1"
worktree: null
created_at: "2026-12-28T18:12:25.784Z"
updated_at: "2026-12-28T18:24:27.394Z"
github: null
---

# Delivery System H: Pause und Fortschritt im Kanal

`pr-delivery-system-h-pause-und-e227fe3` · noch nicht auf GitHub · Stufe: in-review

## Worum es geht

**Was:** Ein Team lässt sich als Ganzes anhalten und fortsetzen, egal wo seine Sessions laufen. Ein Befehl zeigt, wer arbeitet, wer ruht und was auf den Nutzer wartet.

**Nutzen:** Heute müsste man jede Session einzeln anhalten und den Stand aus vielen Nachrichten zusammensuchen.

**Outcome:** Der Nutzer sieht den Stand des Teams auf einen Blick und kann es mit einem Wort anhalten. Grundlage für die Factory am Backlog.

**Vorhaben:** neben der Roadmap

## Tickets

- `.scratch/delivery-system/issues/12-pause-und-fortschritt-im-kanal.md` · Nachprüfen

## Von Hand prüfen

- Im laufenden Team einmal „Pause“ und „weiter“ sagen und dabei `fortschritt` ansehen.

## Offen

- Bei Cloud-Sessions ist die Pause eine Bitte, kein Schalter. Der Fortschritt zeigt, wer ihr schon folgt.
- Windows und macOS sind nicht geprüft.

## Änderungen

<details>
<summary>Für Reviewer</summary>

- `channel.mjs`: Befehle `pausieren`, `fortsetzen`, `fortschritt`, Option `--ruht` am Stand. Zustand in `pause.json`, im selben Commit wie die Nachricht an alle.
- Neue Aufträge werden auf dem Kopf geprüft, auf dem sie landen, damit eine gleichzeitige Pause gilt.
- Anhalten darf nur die Leitung oder eine Rolle mit `anlaufstelle`.
- Ein Kanal ohne `pause.json` läuft wie bisher; Sessions mit 1.1 wachen bei einer Pause auf.
- Version 1.2. `src/` ist unverändert.

</details>

## Prüfung

<details>
<summary>Checks auf dem letzten Commit</summary>

- [x] Tests beider Skills gegen echtes Git unter Linux, Typprüfung, `quality:change`, `check:push`: bestanden
- [ ] CI auf dem letzten Commit
- [ ] Unabhängige Prüfung

</details>

## Kommentare
