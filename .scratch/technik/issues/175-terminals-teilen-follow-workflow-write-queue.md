# 175: `terminals.ts` teilen; `followWorkflow` nach `workflow/`; `write-queue.ts` umbenennen; Bündel der Schreiber als Objekt

**What to build:** terminals.ts teilen; followWorkflow nach workflow/; write-queue.ts umbenennen; Bündel der Schreiber als Objekt.

**Type:** task

**Status:** ready-for-agent

Plan: [Politur](../../technik/specs/politur.md), Paket 3.4, Größe M, Modell `opus`. Belege im [Review](../../../docs/review/foundation-review-2.md).

## Entwurf

Bezug: Smells aus dem Standards-Review nach Welle 2. **Was:** Drei Umzüge und ein Parameterobjekt in einem Paket, ein Commit je Schritt.
- `src/main/terminal/terminals.ts` (594 Zeilen) nach Gründen zur Änderung teilen, etwa Zugang und Lebenszyklus, Anhängen und Lösen, Bild und Größe. Das Objekt aus `createTerminals` bleibt die eine Stelle, die `nextAccess` ausführt.
- `followWorkflow` aus `src/main/ipc/routes/workflow.ts` nach `src/main/workflow/`, exportiert über die Einstiegsdatei; die Route reicht nur weiter.
- `src/main/workflow/write-queue.ts` ist keine Warteschlange mehr: Die Datei bekommt einen Namen nach ihrer Aufgabe (Ausgang des Schreibens, `serially` für die Vergabe von Nummern, `readEntry`). Teilt sie sich dabei natürlich, entstehen zwei Dateien.
- Das Bündel aus Board, Dateien, Pfad, Konfiguration und Sprache, das einzeln durch `write-sunset.ts` und `write-spec.ts` reist, wird ein Parameterobjekt (entschieden am 10. Dezember 2026). `UpdateChange<T>` bleibt, wie es ist.

## Abnahmekriterien

- [ ] Keine Datei unter `src/main/terminal/` über 400 Zeilen; jede nennt ihre Aufgabe im Kopfkommentar.
- [ ] `ipc/routes/workflow.ts` enthält keine Schleife und keinen Zustand mehr.
- [ ] Keine Datei `write-queue.ts`; die Tests ziehen gespiegelt mit und ändern sich nur in den Importen.
- [ ] `write-sunset.ts` und `write-spec.ts` reichen das Bündel als ein Objekt weiter; Zahl der Parameter vorher und nachher im Ticket.
- [ ] `tests/unit/main/terminal/` und die Fälle aus `fixtures/session-access/` laufen ohne inhaltliche Änderung grün.

## Comments

- 2026-12-10, angelegt aus dem Plan Politur, Welle 3.
