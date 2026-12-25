# 27: Skript für PR-Akten verliert Felder und den Vermerk zum lokalen Merge

**What to build:** Ändert `pr-record.mjs` einen Datensatz unter `.minimap/pull-requests/` mit `--set` oder gleicht ihn mit GitHub ab (`--sync` und die Aufrufe ohne Schalter), fehlen danach `local_merged_at` und jedes Feld, das das Skript nicht kennt.

**Type:** bug

**Status:** needs-triage

## Was passiert

Ändert `pr-record.mjs` einen Datensatz unter `.minimap/pull-requests/` mit `--set` oder gleicht ihn mit GitHub ab (`--sync` und die Aufrufe ohne Schalter), fehlen danach `local_merged_at` und jedes Feld, das das Skript nicht kennt.

Ein nur lokal gemergter Pull Request gilt danach wieder als offen, denn `local_merged_at` ist dort der einzige Vermerk zum Merge (`isMerged` in `src/main/pull-requests/records.ts`). Das Skript meldet Erfolg. Die Skills `stage-pr`, `claim-pr`, `block-pr`, `sync-prs` und weitere rufen es auf.

Ursache: `updateMeta` in `scripts/lib/pr-record.mjs` baut den Kopf aus einer festen Liste von Feldern neu auf, statt mit den vorhandenen zu beginnen. Den Block `github` ersetzt `githubBlock` ebenso ganz.

## Was passieren sollte

Ein Schritt ändert nur die Felder, die er setzt oder neu berechnet. Alles andere im Kopf bleibt stehen, auch was nur Minimap oder eine spätere Fassung des Skripts kennt.

## Schritte zum Nachstellen

1. In einem leeren Ordner eine Akte `.minimap/pull-requests/pr-x-1234567.md` der Fassung 3 anlegen, mit `github: null`, `local_merged_at: "2026-12-01T00:00:00Z"` und `eigen: "bleibt"`.
2. `node .claude/skills/claim-pr/pr-record.mjs --set --id pr-x-1234567 --stage design --dir <ordner>` ausführen.
3. Die Datei öffnen: `local_merged_at` und `eigen` fehlen. Dasselbe geschieht mit `--sync` und einem PR desselben Branchs auf stdin.

## Abnahmekriterien

- [ ] Ein Test stellt den Fehler nach (vor dem Fix rot) und ist nach dem Fix grün; die Schritte oben zeigen ihn nicht mehr.
  - Prüfung: standard · Test über das echte Skript mit einer Datei · manual
- [ ] Nach jedem schreibenden Aufruf (`--set` mit jedem seiner Schalter, `--sync`, der Aufruf mit PR ohne Schalter, `--triage`, `--migrate`) steht jedes Feld, das der Schritt nicht setzt oder berechnet, mit gleichem Wert in der Akte: bekannte, unbekannte und verschachtelte, auch in `claim`, `blocked_by` und `github`.
  - Prüfung: review · Test je Aufruf mit einer Akte, die auf jeder Ebene ein unbekanntes Feld trägt; ein neues Feld braucht keine Änderung am Test · manual
- [ ] Ein lokal gemergter PR gilt nach jedem dieser Aufrufe in Minimap weiter als gemergt.
  - Prüfung: standard · Das Ergebnis des Skripts mit `parseRecord` der App gelesen, `merged` ist wahr · manual
- [ ] Was ein Schritt entfernen soll, entfernt er weiter: gelöste Blocker, freigegebene Zuweisungen, die oberste Zuweisung nach der Verknüpfung mit GitHub.
  - Prüfung: standard · Die vorhandenen Tests in `tests/unit/scripts/pr-record.test.ts` bleiben unverändert grün · manual

## Comments

25.12.2026 · Aus dem Review des Umbaus der Zielarchitektur, dort Befund AKTE-1 (P0). Der Fehler steckt schon in `main` (nachgestellt auf `b26e44f0d`) und bekommt nach Entscheidung E279 ein eigenes Ticket. Im Umbau (PR #369) ist die Behebung unter dieser Kennung vorgesehen und stand am 25.12.2026 dort noch auf „offen“; vor eigener Arbeit dort nachsehen, damit sie nicht doppelt entsteht. Die Freigabe des Tickets bleibt beim Nutzer.

25.12.2026 · Selbst nachgestellt: Nach `--set` und nach `--sync` steht weder `local_merged_at` noch `eigen` in der Datei.
