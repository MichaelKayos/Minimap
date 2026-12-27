# 49: Inbox bleibt gesperrt, wenn ein Ordner kein Repo mehr ist oder einen neuen `.git`-Ordner bekommt

**What to build:** Klären, ob die Bindung der Inbox an einen Ordner nach einem Wechsel des `.git`-Ordners für immer gesperrt bleiben soll, und je nach Antwort entweder einen Weg zurück bauen oder die Sperre in der Oberfläche erklären.

**Type:** bug

**Status:** needs-triage

Gefunden bei [testarchitektur/80](../../testarchitektur/issues/80-e2e-16-scheitert-nach-job-13.md) (Ursache des roten E2E-Falls 16 nach Job 13).

## Befund

- `bind` in `src/main/adapters/app-data/inbox-host.ts:104-129` legt beim ersten Gebrauch die Bindung `inbox-roots/<sha256(Pfad)>` an, mit `git` (ist der Ordner ein Repo) und der Identität `dev:ino` des `.git`-Ordners, ohne Repo die des Ordners selbst. `confirmedBinding` (:80-102) vergleicht jede spätere Anfrage damit und meldet `conflict`, sobald `git` oder `identity` abweicht.
- Das trifft jeden, der `.git` löscht (`rm -rf .git`), neu anlegt (`rm -rf .git && git init`) oder den Ordner an derselben Stelle neu klont. Von da an meldet `bind` für diesen Ordner `conflict`, für immer; der Prüfchat zeigt „nicht verfügbar“, die Oberfläche bietet keinen Weg zurück. Die Bindung im Profil übersteht Neustarts.
- Daneben bleibt das Checkpoint-Journal (`inbox-checkpoint/agent-inbox/<sha256>.jsonl`) mit der alten Kennung der Inbox liegen. Selbst wenn die Bindung von Hand gelöscht wird, legt die App eine neue mit neuer Kennung an, und `previousCheckpoint` in `src/main/agent-inbox/checkpoint.ts` meldet `damaged` (`inboxId !== root.id`); „Senden“ zeigt „Änderung nicht gespeichert“.
- In den E2E-Tests umgeht `keepInboxState()` in `tests/e2e/support/start-state.mjs` das, indem Job 13 die Inbox-Dateien des Testprofils nach dem Fall auf den Stand davor zurücksetzt; in der App gibt es nichts Entsprechendes.

## Frage für die Triage

Ist die Sperre ein gewollter Schutz gegen einen untergeschobenen `.git`-Ordner (dann braucht die Oberfläche wenigstens eine Erklärung und einen Hinweis, was zu tun ist), oder soll sie sich lösen lassen, etwa durch ein erneutes Binden nach Bestätigung durch den Nutzer, das auch das alte Checkpoint-Journal sauber ablöst?

## Abnahmekriterien

Folgen aus der Triage.

## Comments
