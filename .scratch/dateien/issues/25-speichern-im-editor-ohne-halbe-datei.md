# 25: Speichern im Editor kann eine leere oder halbe Datei hinterlassen

**What to build:** Das Speichern im Editor kürzt die Datei erst auf null und schreibt dann. Bricht der Vorgang dazwischen ab, bleibt eine leere Datei; wer in dem Moment liest, etwa eine Claude-Code-Session, sieht eine halbe. Ob sich die Datei außerhalb geändert hat, prüft ein SHA-1 nur über das erste MiB.

**Type:** bug

**Blocked by:** technik/95

**Status:** ready-for-agent

Bezug: [Review](../../../docs/review/foundation-review.md), Abschnitt 3.2. Plan: [Fundament](../../technik/specs/fundament.md), Welle 0.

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

- [ ] Ein Test stellt den Fehler nach (Abbruch zwischen Kürzen und Schreiben lässt die Datei leer) und läuft nach der Behebung durch: Die Datei hat den alten Inhalt.
- [ ] Test: Eine Änderung von außen hinter dem ersten MiB führt zu `changed`.
- [ ] Zeilenenden, BOM und Modus der Datei bleiben erhalten (Tests).
- [ ] `src/main/explorer/save.ts` ruft weder `truncate` noch `writeFile` auf.
- [ ] `npm run check` grün.

## Comments

- 2026-12-08, angelegt aus dem Review `docs/review/foundation-review.md`, Abschnitt 3.2.
