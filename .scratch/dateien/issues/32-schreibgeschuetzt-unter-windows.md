# 32: Konformitätsfall „schreibgeschützt“ auch unter Windows

**What to build:** Der Konformitätsfall „update lehnt eine schreibgeschützte Datei ab“ setzt unter Windows das Attribut „Schreibgeschützt“ und läuft in der CI mit.

**Type:** task

**Blocked by:** –

**Status:** ready-for-agent

Plan: [Politur](../../technik/specs/politur.md), Paket 6.14, Größe S, Modell `sonnet`.

## Entwurf

Bezug: Entscheidung 22 im Gespräch nach Welle 5; [dateien/31](31-update-lehnt-schreibgeschuetzt-ab.md) (Paket 3.1, Comments: „Nicht geprüft: Windows (Schreibschutz-Attribut)“).

**Heute:** Der Fall „update lehnt eine schreibgeschützte Datei ab, ohne change aufzurufen“ in `fixtures/files/conformance-cases.json:252-256` hat `"skipOn": ["win32"]`. Der Baum der Konformität setzt den Modus nur außerhalb von Windows (`tests/files/tree.ts:40`: `if (node.mode && process.platform !== 'win32') await chmod(…)`). Der Adapter fragt die Schreibbarkeit über `access(…, W_OK)` (`src/main/adapters/node-files/entries.ts:350`) und lehnt in `update.ts:56` mit `read-only` ab.

**Was:**
- `tests/files/tree.ts` setzt unter Windows für einen Knoten mit Modus `444` das Attribut „Schreibgeschützt“ (Node setzt es mit `chmod` ohne Schreibrecht; sonst `attrib +R`), und räumt es vor dem Löschen des Temp-Ordners wieder ab.
- `skipOn` fällt für diesen Fall weg. Andere Fälle mit `skipOn` (Rechte an Ordnern) bleiben, wie sie sind.
- Lehnt der Adapter unter Windows trotz Attribut nicht ab, ist das ein Fehler im Adapter: nach den Regeln für Fehler erst der scheiternde Fall in der CI, dann die Behebung.
- Belegbar nur über die CI unter Windows.

## Abnahmekriterien

- [ ] Der Fall hat kein `skipOn` mehr und ist in der CI unter Windows grün (Link zum Lauf im Ticket), für den echten Adapter und `memoryFiles`.

## Comments

- 2026-12-10, angelegt aus dem Gespräch nach Welle 5 (Plan Politur, Welle 6).
