---
stage: verify
---

# 08: Fetch, Pull, Push

**What to build:** Der Kopf der Leiste bekommt Fetch, Pull und Push, nur auf Klick; der erste Push setzt den Upstream, Force-Push nur mit Lease nach Rückfrage, dazu „Commit & Push“.

**Type:** task

**Blocked by:** 03, 04, 05, git/06

**Status:** ready-for-agent

## Abnahmekriterien

- [x] Fetch, Pull und Push stehen als Zeichen rechts im Kopf der Leiste neben voraus/zurück; der laufende Befehl steht als Zeile unter dem Kopf mit „Abbrechen“ (I17).
- [x] Fetch, Pull und Push laufen nur auf Klick, nie im Hintergrund; die Leiste zeigt, wann zuletzt geholt wurde („Stand: vor 2 Std.“) (I7).
- [x] Pull spult vor, wenn das geht (I8).
- [x] Der erste Push eines Branches ohne Upstream nutzt `push -u` auf `origin`, bei mehreren Remotes nach Wahl (I14).
- [x] Wird Push abgewiesen, bietet Minimap nach deutlicher Rückfrage den Knopf „Force Push“ an, der `push --force-with-lease` ausführt; blankes `--force` gibt es nicht (I5, I22).
- [x] „Commit & Push“ committet und pusht nacheinander; scheitert der Push, bleibt der Commit und die Leiste sagt das.

Entscheidungen in [`../spec.md`](../spec.md).

## Comments
- 2026-12-13 (Orchestrator): gebaut in Welle 4 (`e54a21fce`, `049d14e60`, `ea9713b90`, `4cd03f602`), Prüfung am Ende.
- 2026-12-13 (Orchestrator): Gesamtprüfung grün (`npm run check`, `npm run quality:change -- --base f73fc47f2`: 0 Befunde; Review-Fix `5ee57ba6d` für unbenannte Sessions). Verschoben nach `verify`.
