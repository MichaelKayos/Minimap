# 04: Die Domäne importiert nicht aus dem Vertrag

**What to build:** Kein Modul in `src/shared` außerhalb von `contract/` importiert aus `src/shared/contract/`; die geteilten Grundschemas und `schemaOf` liegen dort, wo Domäne und Vertrag sie beide nutzen, und fallow prüft die Richtung.

**Type:** task

**Status:** needs-triage

## Befund

- Schemas und Typen des Vertrags in der Domäne: `src/shared/workflow/return-history.ts:4-5` (`details`, `reviewView`, `ticket`), `src/shared/workflow/pending-links.ts:8` (`PendingLink`), `src/shared/workflows/portable.ts:9` (`ImportSummary`).
- Grenzwerte und Helfer: `src/shared/workflow/independent-review.ts:2` und `src/shared/autopilot/config.ts:12` (`MAX_PROMPT`, `MAX_NAME` aus `contract/values`), `src/shared/agent-inbox/delivery.ts:4`, `chat-writes.ts:2`, `profile-edit.ts:3` (`schemaOf` aus `contract/define`), seit PR #49 ebenso `src/shared/agent-profiles/files.ts:7`.
- Die Agenten-Anbindung tut dasselbe (`src/shared/sessions/native-*.ts`, `src/shared/terminal/file-paths.ts:10`, zusammen 10 Dateien); dort nur mitziehen, wenn derselbe Helfer umzieht.
- fallow fasst Domäne und Vertrag in eine Zone `shared` (`.fallowrc.jsonc:159`) und kann die Richtung nicht prüfen. Der Vertrag baut auf der Domäne; die Rückrichtung macht beide nur zusammen verständlich.
- Berührt `src/shared/contract/` (Baustein `vertrag-und-ipc`) und `agent-inbox/profile-edit.ts`, das PR #49 (gemergt in 94b02eb4a) umgebaut hat: Die Profile liegen jetzt in `src/shared/agent-profiles/`.

## Abnahmekriterien

- [ ] Kein Import aus `src/shared/contract/` in `workflow/`, `workflows/`, `autopilot/`, `agent-inbox/`.
  - Prüfung: standard · grep über diese Ordner findet keinen Treffer · manual
- [ ] Grundschemas und `schemaOf` liegen in einem Modul, das Vertrag und Domäne importieren; der Vertrag exportiert weiter dieselben Namen oder alle Aufrufer folgen.
  - Prüfung: standard · Typprüfung grün, Vertrag unverändert in Kanälen und Formen · manual
- [ ] fallow hat eine eigene Zone für `src/shared/contract/`; die übrige Zone `shared` darf sie nicht importieren.
  - Prüfung: standard · Eine Probe mit einem Import aus `contract/` in `workflow/` scheitert in `tests/lint/richtungen.test.ts` · manual
- [ ] Die Zeile „shared“ in der Tabelle „Richtung → Werkzeug“ von `docs/architecture.md` nennt die neue Richtung.
  - Prüfung: standard · Text stimmt mit `.fallowrc.jsonc` überein · manual

## Comments

- 2026-12-18: PR #49 ist gemergt (94b02eb4a), Ticket kann beginnen. Seit PR #49 importieren auch `plugins/`, `extension-api/`, `extension-tools/` und `agent-profiles/files.ts` aus dem Vertrag (46 statt 18 Importe außerhalb von `contract/`), und die Daten der Kern-Erweiterungen in der Zone `core-plugin-shared` brauchen ihre Bereiche des Vertrags; eine eigene Zone für den Vertrag muss das erlauben.
