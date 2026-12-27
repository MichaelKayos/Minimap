---
stage: verify
---
# 25: Speichern im Editor kann eine leere oder halbe Datei hinterlassen

**What to build:** Das Speichern im Editor kürzt die Datei erst auf null und schreibt dann. Bricht der Vorgang dazwischen ab, bleibt eine leere Datei; wer in dem Moment liest, etwa eine Claude-Code-Session, sieht eine halbe. Ob sich die Datei außerhalb geändert hat, prüft ein SHA-1 nur über das erste MiB.

**Type:** bug

**Blocked by:** reliability/03

**Status:** resolved

Bezug: [Review](../../../docs/review/foundation-review.md), Abschnitt 3.2. Plan: [Fundament](../../architecture/specs/fundament.md), Welle 0.

## Was passiert

Das Speichern im Editor kürzt die Datei erst auf null und schreibt dann. Bricht der Vorgang dazwischen ab, bleibt eine leere Datei; wer in dem Moment liest, etwa eine Claude-Code-Session, sieht eine halbe. Ob sich die Datei außerhalb geändert hat, prüft ein SHA-1 nur über das erste MiB.

## Was passieren sollte

Die Datei ist zu jedem Zeitpunkt entweder der alte oder der neue Stand. Eine Änderung von außen an beliebiger Stelle der Datei führt zu „geändert“.

## Entwurf

- `src/main/explorer/save.ts:126-127`: `file.truncate(0)` und danach `file.writeFile(bytes)` auf der offenen Datei. Die Bedingung (`:118-119`) ist `sha1OfBytes` über `PREVIEW_TEXT_BYTES + 1` Bytes.
- Speichern über `writeText` des Datei-Ports mit einem Hash über die ganze Datei. `encodeLike` (Zeilenenden, BOM) zieht nach `src/shared` und bleibt die Entscheidung über die Bytes. Dafür braucht der Port einen Weg für Bytes oder der Text wird vor dem Aufruf kodiert.
- Das exportierte `writes` des Adapters (`text-files.ts:24`) als Seitenkanal entfällt für das Speichern.
- **Folge, bewusst gewählt:** Umbenennen ersetzt die Datei, ein harter Verweis auf sie zeigt danach auf den alten Stand. So schreiben Board, Canvas und Einrichtung schon heute. Unter `## Comments` und in `docs/user-flows.md` festhalten. Einspruch des Nutzers vor der Umsetzung möglich.
- Der SHA-1 bleibt, wo er nur einen Stand kennzeichnet (Vorschau), nicht als Bedingung fürs Schreiben.

## Abnahmekriterien

- [x] Ein Test stellt den Fehler nach (Abbruch zwischen Kürzen und Schreiben lässt die Datei leer) und läuft nach der Behebung durch: Die Datei hat den alten Inhalt.
- [x] Test: Eine Änderung von außen hinter dem ersten MiB führt zu `changed`.
- [x] Zeilenenden, BOM und Modus der Datei bleiben erhalten (Tests).
- [x] `src/main/explorer/save.ts` ruft weder `truncate` noch `writeFile` auf.
- [x] `npm run check` grün.

## Comments

- 2026-12-08, angelegt aus dem Review `docs/review/foundation-review.md`, Abschnitt 3.2.
- 2026-12-08, umgesetzt (Agent): `save.ts` liest die Datei über `readBytes` des Ports (bis eins über 1 MiB) und schreibt über `writeText`. Der SHA-1 des Editors sagt nur noch, welchen Stand er geladen hat: Passt er zu den jetzt gelesenen Bytes und sind das alle Bytes der Datei (höchstens 1 MiB), geht der SHA-256 dieser Bytes als `{ sha256 }` an `writeText`, das ihn vor dem Umbenennen über die ganze Datei prüft. Eine Datei über 1 MiB gilt ohne `overwrite` als `changed`, weil der Editor sie nie ganz geladen hat. Vorschau und Ergebnis von `saveFile` behalten den SHA-1 als Kennzeichen; Renderer und Vertrag bleiben unverändert.
- `encodeLike` steht jetzt in `src/shared/text-shape.ts` und gibt den Text in der Form der Datei zurück (keinen `Buffer`); `writeText` schreibt ihn als UTF-8. Der Port bekommt keinen Weg für Bytes. `writes` im Adapter ist nicht mehr exportiert (nur noch `marked`), `readStart` in `preview.ts` entfällt (nur `save.ts` nutzte es).
- **Folge, bewusst gewählt (Plan):** Speichern ersetzt die Datei durch Umbenennen. Ein harter Verweis auf sie zeigt danach auf den alten Stand; ein Test hält das fest, `docs/user-flows.md` (Ablauf Bearbeiten, Punkt 4) nennt es. Auch Werkzeuge, die die Datei über ihren Inode beobachten, sehen eine neue Datei.
- Abweichung vom Entwurf: Umbenennen fragt nicht nach den Schreibrechten der Datei, nur nach denen ihres Ordners. Damit eine schreibgeschützte Datei schreibgeschützt bleibt (bestehender Test „meldet fehlende Rechte“), prüft `save.ts` vorher `access(…, W_OK)`. Zwischen Prüfung und Umbenennen bleibt ein kleines Fenster. Board, Canvas und Einrichtung haben diese Prüfung über `writeText` nicht; das gehört nicht in dieses Ticket.
- Abweichung: `readBytes` meldet einen Lesefehler nur als `unreadable` ohne Code; `saveFile` nennt dann „Dafür fehlen die Rechte.“ (früher kam bei `ELOOP` die rohe Fehlermeldung).
- Der Abbruch-Test (`tests/unit/main/explorer/save-abort.test.ts`) ersetzt `node:fs/promises` so, dass jedes Schreiben von Bytes scheitert. Vor der Behebung blieb die Datei leer (rot nachgestellt), danach hat sie den alten Inhalt. Ebenfalls vor der Behebung rot: der Test für die Änderung hinter dem ersten MiB und der Test zum harten Verweis.
- Geprüft nur unter Linux (`npm run check` grün, 4359 Tests). Der Modus-Test läuft unter Windows nicht (dort gibt es nur das Schreibschutz-Merkmal); Windows und macOS sind nicht geprüft, auch nicht das Ersetzen einer Datei, die ein anderes Programm offen hält (Wiederholung in `writeText`). E2E und die gestartete App nicht geprüft.
