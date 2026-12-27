---
stage: verify
---
# 90: `update` als der eine Schreibweg

**Früher:** `technik/166`

**What to build:** `update` als der eine Schreibweg.

**Type:** task

**Blocked by:** [dateien/28](../../dateien/issues/28-neue-datei-atomar.md), [dateien/29](../../dateien/issues/29-reste-textschreiber-app-daten.md)

**Status:** ready-for-agent

Plan: [Politur](../specs/politur.md), Paket 2.1, Größe L, Modell `opus`. Belege im [Review](../../../docs/review/foundation-review-2.md).

## Entwurf

Bezug: Review 5.1, 8.2. **Was:** `update(environment, entry, fn, { expect?, create? })` mit einem Ergebnistyp. Die acht Abläufe „lesen, Hash vergleichen, rechnen, `writeText`“ (Ticket, Spezifikation, Epic, Sunset, Repo-Konfiguration, Vorlage, Canvas, Editor) gehen darüber; für Tickets ein Helfer, der das Frontmatter ändert. `serially` in `write-queue.ts` bleibt nur für die Vergabe von Nummern. Das Speichern im Editor behält `version` und Form und wird ein Aufruf statt fünf; `writing()` mit `realpathSync` entfällt, wenn die Vorschau es nicht mehr braucht. `Resolved.target` verlässt den Port nicht mehr, außer für Papierkorb, Öffnen und Wächter, und heißt dort so.

## Abnahmekriterien

- [x] `writeText` hat außerhalb der Adapter keinen Aufrufer mehr, oder jeder verbliebene ist im Ticket begründet.
- [x] Die Zahl der Ergebnis-Typen und Übersetzer aus `FileReason` vorher und nachher steht im Ticket (heute 8 und 5).
- [x] Die Konformität (`fixtures/files/`) deckt `update` mit `expect` und `create`; `memoryFiles` besteht dieselbe Suite für die Methoden, die es anbietet.
- [x] Die vorhandenen Wettlauf-Tests laufen unverändert grün.

## Comments

- 2026-12-10, angelegt aus dem Plan Politur, Welle 2.
- 2026-12-10, umgesetzt auf `pol/technik-166` (Kriterien nicht abgehakt: `npm run check` lief nicht, siehe unten).
  - **Roter Test vorher:** drei neue Fälle in `fixtures/files/conformance-cases.json` („update mit expect …“, „update mit create …“, „update mit expect absent …“) scheiterten gegen das alte `update` (`$v: Wert fehlt im Ergebnis`, das alte `update` kannte keine Bedingung und legte nichts an). Danach grün, auch für `memoryFiles`.
  - **Änderung:** `update(environment, entry, change, { expect?, create?, maxBytes? })` im Port, ein Ergebnistyp `UpdateResult`. `expect: { version }` (sonst `changed`, ohne `change` aufzurufen), `expect: 'absent'` (sonst `exists`), `create` (fehlende Datei entsteht, auch mit `expect: { version }`: Wiederherstellen für Canvas und Editor). Gebaut aus `readText` und `writeText` desselben Ports (`src/main/adapters/node-files/update.ts`), drei Versuche bei Änderung von außen; je Umgebung und Eintrag nacheinander (Schlüssel wie genannt, andere Schreibweisen derselben Datei schützt die `version`). Weil `update` über das Objekt `environmentFiles` schreibt, laufen die Wettlauf-Tests in `tests/unit/main/workflow/workflow.test.ts` (Spion auf `writeText`) unverändert.
  - **Aufrufer von `update`:** Ticket (`writeTicket`, der Helfer fürs Frontmatter, mit `hash` oder ohne für Einstellen/Wiederbeleben), Spezifikation und Epic (`write-spec.ts`), Epic beim Ergänzen (`write-feature.ts`), Sunset (`write-sunset.ts`), Repo-Konfiguration, Vorlage, Canvas, Editor, Einrichtung (`setup.ts`, wie bisher). `writeText` hat außerhalb der Adapter keinen Aufrufer mehr (nur `tests/fakes/memory-files.ts` setzt ihn um). `serially` nur noch in `createTicket` (Nummern); `setup.ts` legt ohne Warteschlange an (`createExclusive` ist ein Schritt).
  - **Zahlen** (Plan: 8 und 5). Ergebnis-Typen der acht Abläufe vorher nachgezählt 9: sieben am Rand (`TicketWriteResult`, `FeatureEditResult`, `SunsetResult`, `RepoWriteResult`, `TemplateWriteResult`, `CanvasSaveResult`, `FileSaveResult`) und zwei innere (`writeSpec`, `rewrite`); nachher 9: die sieben am Rand (Vertrag, die Oberfläche liest sie; ändern gehört zu 2.12), `WriteOutcome` und `rewrite`. Übersetzer aus `FileReason` vorher 5 (`writeOutcome`, `writeSpec`, inline in `writeTicket`, Canvas, Editor), nachher 3: `writeOutcome` (Ticket, Spezifikation, Epic, Konfiguration, Vorlage), Canvas (`DIFFERENT`), Editor (`REFUSALS` mit `saveProblemText`). Sunset packt nur `fileProblem`.
  - **`Resolved.target`:** `workflow.existing` fragt `kind` statt `target`; das Speichern im Editor löst nicht mehr auf (nur im Fehlerfall für die Meldung). `target` lesen noch: Öffnen (`open-entry.ts`, `canOpenDefault` im Kontextmenü), Wächter (`resolveRoot` in `workflow/read.ts`) und, über den Plan hinaus, der Arbeitsordner einer Session (`resolveFolder` in `environment/folders.ts`, braucht einen absoluten Pfad für die PTY). Papierkorb nimmt `path`. Umbenannt ist nichts; der Port nennt die Zwecke an `resolve`.
  - **`writing()` mit `realpathSync`** bleibt: Die Vorschau (`preview-watch.ts`) braucht es weiter, die App schreibt ja weiter.
  - **Editor:** ein Aufruf `update` statt `resolve`, `readBytes`, `kind`, `stat`, `writeText`; davor bleibt `stat` (schreibgeschützte Datei, `update` ersetzt sonst per Umbenennen). Form (`encodeLike`) und Vergleich mit dem SHA-1 des Editors wie bisher.
  - **Abweichungen im Verhalten:** (1) „Überschreiben“ im Editor einer Datei, die inzwischen über 1 MB oder kein UTF-8 ist, meldet „Die Datei ließ sich nicht speichern.“ statt sie zu ersetzen. (2) Ein Ticket oder eine `spec.md`, die beim Schreiben nach draußen zeigt, ist `refused: outside` statt `failed: outside`; ein Ticket, das sich nicht mehr als Text lesen lässt, `failed` statt `changed`. (3) Epic beim Ergänzen eines Teilzustands rechnet bei einer Änderung von außen mit dem neuen Stand neu, statt sofort `changed` zu melden. (4) Einstellen/Wiederbeleben: Ein Ticket, das zwischen Lesen des Boards und Schreiben unlesbar wird, ist `failed` statt übersprungen.
  - **Geprüft:** `npm run typecheck`, `npm run lint`, `npx vitest run --project node tests/unit/main` (139 Dateien, 1599 Tests grün, darunter die Wettlauf-Tests ohne Änderung), Konformität für `node:fs` und `memoryFiles`, `npm run quality:change -- --base feature/fundament` ohne neuen Befund. **Nicht geprüft:** `npm run check` (Regel der Runde), E2E, Windows und macOS (Sperren, `EPERM` beim Ersetzen, Schreibschutz).
- 2026-12-10, Abschluss Welle 2: `npm run check` grün (501 Testdateien, 5553 Tests), `npm run test:e2e` grün (alle vier Stufen), Standards- und Spec-Review durch. Alle Kriterien erfüllt. Offen für die Prüfung: Der Editor ruft weiter `stat` vor `update` (zwei Aufrufe statt einem); `Resolved.target` ist nicht umbenannt; die Zahl der Ergebnis-Typen blieb bei 9 (Übersetzer 5 → 3). Frage: Soll `update` schreibgeschützte Dateien selbst ablehnen?
