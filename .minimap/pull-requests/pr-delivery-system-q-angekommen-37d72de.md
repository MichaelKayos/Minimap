---
schema_version: 3
id: "pr-delivery-system-q-angekommen-37d72de"
title: "Delivery System Q: Angekommener Push wird nicht doppelt geschrieben"
stage: "in-review"
assignees: []
collaborators: []
claim:
  status: "open"
  since: null
blocked_by: []
arbeitsstand: null
branch: "delivery-system/q-angekommen-ohne-bestaetigung"
base: "delivery-system/v1"
worktree: null
created_at: "2026-12-29T18:59:46.292Z"
updated_at: "2026-12-29T18:59:46.292Z"
github: null
---

# Delivery System Q: Angekommener Push wird nicht doppelt geschrieben

`pr-delivery-system-q-angekommen-37d72de` · noch nicht auf GitHub · Stufe: in-review

## Worum es geht

**Was:** Reißt die Verbindung ab, nachdem ein Push angekommen ist, erkennt der Kanal-Befehl das und schreibt nichts doppelt.

**Nutzen:** Bisher konnte ein Eintrag zweimal in einem gemeinsamen Dokument stehen, und eine gerade gesetzte Pause sah wie ein Fehler aus.

**Outcome:** Was angekommen ist, gilt als gesendet. Lässt es sich nicht feststellen, sagt der Befehl das.

**Vorhaben:** neben der Roadmap

## Tickets

- `.scratch/delivery-system/issues/34-angekommen-ohne-bestaetigung.md` · Nachprüfen

## Von Hand prüfen

- Nichts; der Fall lässt sich nur gestellt auslösen.

## Offen

- Die abgerissene Verbindung ist gestellt, nicht an einem echten Server erprobt.
- Windows und macOS sind nicht geprüft.

## Änderungen

<details>
<summary>Für Reviewer</summary>

- `channel.mjs`: Nach einem gescheiterten Push prüft `outcomeOf`, ob der eigene Commit der Kopf oder ein Vorgänger davon ist.
- Das Lesen des Lesezeichens läuft jetzt über dieselbe Wiederholung wie die anderen Schritte im eigenen Klon.
- `src/` ist unverändert. Für #372 im Hauptprojekt ist das nicht nötig.

</details>

## Prüfung

<details>
<summary>Checks auf dem letzten Commit</summary>

- [x] Tests beider Skills gegen echtes Git unter Linux, Typprüfung, `quality:change`, `check:push`: bestanden
- [ ] CI auf dem letzten Commit
- [ ] Unabhängige Prüfung

</details>

## Kommentare
