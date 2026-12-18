---
stage: verify
---
# 54: Das Board liest gezielt; Schreiber bekommen den Stand

**What to build:** Das Board liest gezielt; Schreiber bekommen den Stand.

**Type:** task

**Blocked by:** [architecture/90](../../architecture/issues/90-update-als-ein-schreibweg.md)

**Status:** ready-for-agent

Plan: [Politur](../../architecture/specs/politur.md), Paket 2.2, Größe M, Modell `sonnet`. Belege im [Review](../../../docs/review/foundation-review-2.md).

## Entwurf

Bezug: Review 5.1. **Was:** Geparste Tickets werden nach dem Stempel aus `stat` gehalten; ein Ordner wird je Auflistung einmal aufgelöst; Schreiber bekommen den Stand, der schon im Speicher liegt, statt das Board neu zu lesen. Der Vergleich der Stände läuft nicht mehr über `JSON.stringify` des ganzen Boards.

## Abnahmekriterien

- [x] Ein Leistungsvertrag zählt Aufrufe am Port: erstes Lesen von 400 Tickets, erneutes Lesen nach einer Änderung an einem Ticket (Ziel: Aufrufe proportional zur Änderung), ein Schreiben.
- [x] Die Zahlen vorher und nachher stehen im Ticket.

## Comments

- 2026-12-10, angelegt aus dem Plan Politur, Welle 2.
- 2026-12-10, umgesetzt auf `pol/workflow-board-54` (Kriterien nicht abgehakt; `npm run check` lief nicht, nur `check:fast` und `quality:change` ohne neuen Befund).
  - **Änderung.** `list(…, { stamps: true })` am Datei-Port gibt jeder Datei einen Stempel (`FolderEntry.stamp`), mit einem Auflösen des Ordners und einem `lstat` je Datei im Adapter, statt eines Aufrufs je Datei. `readWorkflow` (`src/main/workflow/read.ts`) hält je Umgebung und Basisordner (höchstens 8) die geparsten Tickets und Spezifikationen unter ihrem Stempel; gleicher Stempel heißt nicht lesen, nicht parsen, dasselbe Objekt zurück. Jede Lesung baut den Stand neu auf, Gelöschtes fällt heraus. Der Cache liegt im Lesen; `watch.ts` ändert nur den Vergleich: `sameWorkflow` (`same-workflow.ts`) statt `JSON.stringify` des ganzen Boards (gleiche Objekte zählen ohne Vergleich, nur neu gelesene Tickets werden serialisiert, Features Feld für Feld). Der Fake `memoryFiles` kennt `stamps` (Zähler je Schreiben).
  - **Leistungsvertrag** `tests/unit/main/workflow/read-performance.test.ts` (8 Features zu je 50 Tickets, Aufrufe am Port durch einen Zähler, keine Zeit). Zahlen vorher mit dem alten Code, nachher:

    | Fall | vorher | nachher |
    | --- | --- | --- |
    | erstes Lesen von 400 Tickets | 426 (1 `kind`, 17 `list`, 408 `readText`) | 426 (unverändert; plus ein `lstat` je Datei im Adapter innerhalb von `list`) |
    | erneutes Lesen, nichts geändert | 426 | 18 (1 `kind`, 17 `list`, 0 `readText`) |
    | erneutes Lesen, ein Ticket geändert | 426 | 19 (dazu 1 `readText`) |
    | ein Schreiben, das das Board braucht (Schließen) | 427 (1 `update`, dazu das ganze Board) | 19 (1 `update`, 17 `list`, 0 `readText`) |

  - **Stempel.** `dev:ino:mode:size:mtimeNs:ctimeNs` aus `lstat`, wie schon `EntryStat.stamp`. `ctime` fängt eine Änderung mit zurückgesetztem `mtime` und gleicher Größe ab (`utimes` setzt `ctime` auf jetzt); ein Ersetzen per Umbenennen ändert `ino`. Die Grobheit von `mtime`: ext4 und APFS Nanosekunden, aber der Kern setzt sie in Takten von einigen Millisekunden; NTFS 100 ns, doch die Zeit einer offenen Datei zieht erst beim Schließen nach; HFS+ 1 s, FAT 2 s. Zwei Änderungen im selben Takt mit gleicher Größe hätten denselben Stempel. Darum wie bei Git („racy“): Eine Datei, deren `mtime` oder `ctime` jünger als `STAMP_SETTLE_MS` (3 s, deckt FAT) ist oder in der Zukunft liegt, bekommt keinen Stempel und wird gelesen, bis sie zur Ruhe kommt. Kosten: Während man ein Ticket bearbeitet, wird genau dieses noch 3 s lang je Lesung neu gelesen, proportional zur Änderung. Verweise (Ticket als Symlink) haben keinen Stempel und werden immer gelesen.
  - **Verhalten.** Änderungen von außen werden erkannt (neuer Test in `read-memory.test.ts`: geändert, neu, Spezifikation; Adapter-Test für den Stempel mit zurückgesetztem `mtime`). Einen Test für „Änderung ohne neuen Stempel“ gab es vorher nicht; der Fall ist durch `ctime`, `ino` und die 3 s abgedeckt.
  - **Abweichung vom Plan.** Schreiber bekommen nicht den Stand des Wächters übergeben, sondern lesen über denselben Gedächtnis-Pfad: Sie lösen noch die Ordner auf (17 `list`), lesen aber keine Ticket-Datei mehr und parsen nichts. Den Stand des Wächters bis in die IPC-Routen zu reichen hätte alle Schreiber und Routen berührt (Konflikt mit 2.3, 2.6) und einen veralteten Stand für Prüfungen wie die Blocker beim Schließen riskiert.
  - **Nicht geprüft.** Kein `npm run check`, keine E2E, keine Messung auf Windows oder macOS (die Angaben zur Zeitgenauigkeit stammen aus der Dokumentation der Dateisysteme, nicht aus einem Lauf); keine Zeitmessung mit echten 400 Dateien auf der Platte (der Vertrag zählt nur Aufrufe).
- 2026-12-10, Abschluss Welle 2: `npm run check` grün (501 Testdateien, 5553 Tests), `npm run test:e2e` grün (alle vier Stufen), Standards- und Spec-Review durch. Abweichung: Schreiber lesen über das Gedächtnis statt den Stand des Wächters zu bekommen. Ohne Änderung bleiben 18 Aufrufe (einer je Ordner).
