---
schema_version: 3
id: "pr-delivery-system-b-kanal-weckt-4c6caff"
title: "Delivery System B: Kanal weckt nur bei Bedarf"
stage: "in-review"
assignees: []
claim:
  status: "open"
  since: null
collaborators: []
blocked_by:
  - ref: "delivery-system/01"
    kind: "other"
    reason: "ändert dieselbe Datei"
    since: "2026-12-28T13:59:37.529Z"
arbeitsstand: null
branch: "delivery-system/b-kanal-weckt-bei-bedarf"
base: "delivery-system/v1"
worktree: null
created_at: "2026-12-28T13:59:37.115Z"
updated_at: "2026-12-28T14:46:47.265Z"
github: null
---

# Delivery System B: Kanal weckt nur bei Bedarf

`pr-delivery-system-b-kanal-weckt-4c6caff` · noch nicht auf GitHub · Stufe: in-review

## Worum es geht

**Was:** Wartende Sessions wachen nur noch auf, wenn sie etwas tun müssen. Reine Informationen liegen beim nächsten Lesen gesammelt bereit. Damit entsteht Version 1.1 des Delivery Systems.

**Nutzen:** Jede geweckte Session verbraucht Kontingent. Am 28.12. war fast die Hälfte der rund 250 Nachrichten reine Information.

**Outcome:** Annahme: deutlich weniger geweckte Sessions, ohne dass eine Frage länger liegt. Der Agile Coach vergleicht nach drei Arbeitstagen.

**Vorhaben:** neben der Roadmap

## Tickets

- `.scratch/delivery-system/issues/02-kanal-weckt-nur-bei-bedarf.md` · Nachprüfen

## Von Hand prüfen

nichts

## Offen

- Enthält Inkrement A (#5); zuerst A übernehmen.
- Wirkt erst, wenn die laufenden Sessions den neuen Startprompt haben.
- Windows und macOS sind nicht geprüft.

## Änderungen

<details>
<summary>Für Reviewer</summary>

- `channel.mjs`: `warten` endet nur bei Frage, Auftrag, Antwort und Lieferung; `--alles` wie bisher bei jeder Nachricht.
- Eine Info gilt erst als gelesen, wenn sie gezeigt wurde. Nach der Frist nennt `warten` die Zahl der ungelesenen.
- Regeln, Startprompt, Auftrag und Skill nennen das neue Verhalten.
- `.minimap/delivery-system.md`: Version 1.1 mit Verlauf und Umstieg.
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
