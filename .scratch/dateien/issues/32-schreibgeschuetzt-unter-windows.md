---
stage: verify
---
# 32: Konformitätsfall „schreibgeschützt“ auch unter Windows

**What to build:** Der Konformitätsfall „update lehnt eine schreibgeschützte Datei ab“ setzt unter Windows das Attribut „Schreibgeschützt“ und läuft in der CI mit.

**Type:** task

**Blocked by:** –

**Status:** ready-for-agent

Plan: [Politur](../../architecture/specs/politur.md), Paket 6.14, Größe S, Modell `sonnet`.

## Entwurf

Bezug: Entscheidung 22 im Gespräch nach Welle 5; [dateien/31](31-update-lehnt-schreibgeschuetzt-ab.md) (Paket 3.1, Comments: „Nicht geprüft: Windows (Schreibschutz-Attribut)“).

**Heute:** Der Fall „update lehnt eine schreibgeschützte Datei ab, ohne change aufzurufen“ in `fixtures/files/conformance-cases.json:252-256` hat `"skipOn": ["win32"]`. Der Baum der Konformität setzt den Modus nur außerhalb von Windows (`tests/files/tree.ts:40`: `if (node.mode && process.platform !== 'win32') await chmod(…)`). Der Adapter fragt die Schreibbarkeit über `access(…, W_OK)` (`src/main/adapters/node-files/entries.ts:350`) und lehnt in `update.ts:56` mit `read-only` ab.

**Was:**
- `tests/files/tree.ts` setzt unter Windows für einen Knoten mit Modus `444` das Attribut „Schreibgeschützt“ (Node setzt es mit `chmod` ohne Schreibrecht; sonst `attrib +R`), und räumt es vor dem Löschen des Temp-Ordners wieder ab.
- `skipOn` fällt für diesen Fall weg. Andere Fälle mit `skipOn` (Rechte an Ordnern) bleiben, wie sie sind.
- Lehnt der Adapter unter Windows trotz Attribut nicht ab, ist das ein Fehler im Adapter: nach den Regeln für Fehler erst der scheiternde Fall in der CI, dann die Behebung.
- Belegbar nur über die CI unter Windows.

## Abnahmekriterien

- [x] Der Fall hat kein `skipOn` mehr und ist in der CI unter Windows grün (Link zum Lauf im Ticket), für den echten Adapter und `memoryFiles`.

## Comments

- 2026-12-10, angelegt aus dem Gespräch nach Welle 5 (Plan Politur, Welle 6).
- 2026-12-10, umgesetzt (Branch `pol/dateien-32`). Änderung: `skipOn win32` am Fall „update lehnt eine schreibgeschützte Datei ab“ entfällt; `tests/files/tree.ts` ruft `chmod` für Knoten mit `mode` nun auch unter Windows auf (vorher übersprungen). Die anderen Fälle mit Modus (755, Ordnerrechte) behalten ihr `skipOn`. Der Adapter bleibt unverändert.
  - Prüfung der Annahme (Node/libuv): `chmod` ohne Schreibrecht setzt unter Windows das Attribut „Schreibgeschützt“; `access(W_OK)` (Quelle von `writable` in `entries.ts`) liefert für eine Datei mit diesem Attribut `EPERM`; `stat` meldet `mode` 0444 (sonst 0666), so dass auch der Baumvergleich (`snapshot`, `444`) stimmt. `update.ts` erkennt den Schutz über `stat().writable`, nicht über `mode`, und arbeitet damit auf allen Systemen gleich; keine neue Erkennungslogik, daher keine neuen Unit-Tests. Das Aufräumen übernimmt `rm` (Node räumt das Attribut bei `EPERM` selbst ab).
  - Stand: Kriterium 1 nicht abgehakt: kein `skipOn` mehr (erfüllt), aber der grüne CI-Lauf unter Windows (echter Adapter und `memoryFiles`) steht aus und wird vom Koordinator am Ende der Welle belegt.
  - Geprüft unter Linux: `vitest --project node tests/unit/main/adapters/node-files` (6 Dateien, 155 Tests grün, 3 übersprungen), `oxfmt --check`. Nicht geprüft: Windows, `npm run lint` (vom Speicher beendet), `quality:change`, `npm run check`. ESLint-Warnungen `max-lines`: keine Datei wächst nennenswert (`tree.ts` +2 Zeilen, Kommentar).
- 2026-12-10, Abschluss Welle 6 (Koordinator): `npm run check` grün auf `a0e3dbe7` (6305 Tests bestanden, 3 erwartet gescheitert: die Windows-Lücken aus terminal/55, 19 übersprungen); `npm run test:e2e` grün auf `f4d0306e` (Stufe fake 143 bestanden, 7 übersprungen; Stufe real 3 bestanden, 1 übersprungen); `quality:change` gegen PR 20 ohne neuen Befund; Standards- und Spec-Review durch, Befunde behoben (`pol/review-6`); CI auf PR 20 grün (Stand `7d9a0ed8`, [Prüfungen](https://github.com/MichaelKayos/Minimap/actions/runs/48577649182), [Electron E2E](https://github.com/MichaelKayos/Minimap/actions/runs/48577648797), Windows und macOS). Kriterium 1 belegt: Der Fall läuft ohne `skipOn` in der CI unter Windows grün, für den echten Adapter und `memoryFiles` ([Prüfungen](https://github.com/MichaelKayos/Minimap/actions/runs/48577649182), Stand `7d9a0ed8`). Alle Kriterien abgehakt, in die Prüfspalte.
