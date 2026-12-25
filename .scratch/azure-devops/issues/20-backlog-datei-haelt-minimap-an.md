# 20: Eine Backlog-Datei hält Minimap beim Lesen an

**What to build:** Eine präparierte Datei unter `.minimap/azure-devops/backlog/` mit tief verschachtelten Schlüsseln im Kopf hält beim Lesen den Hauptprozess an. Schon 2.000 Zeichen kosten 18 Sekunden, in denen kein Fenster reagiert.

**Type:** bug

**Status:** needs-triage

## Was passiert

Eine präparierte Datei unter `.minimap/azure-devops/backlog/` mit tief verschachtelten Schlüsseln im Kopf hält beim Lesen den Hauptprozess an. Schon 2.000 Zeichen kosten 18 Sekunden, in denen kein Fenster reagiert.

Die Datei kommt mit einem Klon oder Pull ins Projekt; gelesen wird sie ohne eigenen Klick, sobald Minimap den Ordner einliest. Die Grenze `MAX_HEAD` von 8.192 Zeichen hilft nicht, denn die Zeit wächst mit der Tiefe viel schneller als mit der Länge.

Ursache: `headOf` in `src/main/azure-devops/backlog-file.ts` liest den Kopf mit `parse` von `yaml`, ohne die Tiefe zu begrenzen.

## Was passieren sollte

Eine fremde Datei darf den Hauptprozess nicht anhalten. Einen Kopf, der tiefer verschachtelt ist, als Minimap ihn je schreibt, lehnt es sofort ab und zählt die Datei wie jede andere nicht zuzuordnende.

## Schritte zum Nachstellen

1. Unter `.minimap/azure-devops/backlog/5.md` eine Datei mit den Feldern `source`, `organization`, `project`, `id: 5` und `schema_version: 1` anlegen, dazu `x:` mit 300-mal `{[`, einem `a` und 300-mal `]: 1}`.
2. Das Projekt mit Azure DevOps verbinden und das Backlog öffnen, oder `readBacklogFile` mit dem Text aufrufen.
3. Der Aufruf dauert rund 18 Sekunden (200 Ebenen: 3,6, 100 Ebenen: 0,2). Die Datei gilt danach als gültig.

## Abnahmekriterien

- [ ] Ein Test stellt den Fehler nach (vor dem Fix rot) und ist nach dem Fix grün; die Schritte oben zeigen ihn nicht mehr.
  - Prüfung: standard · Test mit der Datei aus den Schritten · manual
- [ ] `readBacklogFile` ist für jeden Text bis zur Größengrenze der Datei in höchstens 0,5 Sekunden fertig: verschachtelte Listen und Schlüssel in Block- und Klammerform, `? `-Schlüssel, offene Klammern, viele Schlüssel, Leer- und Kommentarzeilen.
  - Prüfung: review · Zeittest über alle Formen an der Grenze, mit Abstand zur gemessenen Zeit, damit er unter Last nicht wackelt · manual
- [ ] Jede Datei, die `backlogText` schreibt, liest sich wie bisher; eine abgelehnte Datei bleibt unverändert liegen.
  - Prüfung: standard · Vorhandene Tests samt `backlog-file.property.test.ts` unverändert grün · manual
- [ ] Jeder Aufruf von `parse` und `parseDocument` aus `yaml` unter `src/main/` und `src/shared/`, der eine Datei aus dem Projekt liest, ist auf dieselbe Lücke durchgesehen. Unter `## Comments` steht je Aufruf das Urteil: hier behoben, nicht betroffen, oder das Ticket, das ihn behebt.
  - Prüfung: standard · Suche nach den Aufrufen gegen die Liste, je Leser die gemessene Zeit · manual

## Comments

25.12.2026 · Aus dem Review des Umbaus der Zielarchitektur, dort Befund AZURE-1 (P1). Der Fehler steckt schon in `main` (nachgestellt auf `b26e44f0d`) und bekommt nach Entscheidung E279 ein eigenes Ticket. Im Umbau (PR #369) ist die Behebung unter dieser Kennung vorgesehen und stand am 25.12.2026 dort noch auf „offen“; vor eigener Arbeit dort nachsehen, damit sie nicht doppelt entsteht. Die Freigabe des Tickets bleibt beim Nutzer.

25.12.2026 · Selbst nachgemessen: 610 Zeichen mit 300 `? `-Schlüsseln 1,4 s, 2.185 Zeichen mit `{[…]: 1}` 17,9 s. Im Umbau begrenzt `readYamlHead` (`src/shared/yaml-head.ts`) die Tiefe schon für andere Dateien; auf `main` gibt es die Funktion noch nicht.

25.12.2026 · Dieselbe Lücke haben auf `main` weitere Leser. Gemessen mit 200 Ebenen `{[…]: 1}` (rund 1.400 Zeichen), je 3,4 bis 3,8 s:

- PR-Akte: `parseRecord` in `src/main/pull-requests/records.ts`
- `DESIGN.md`: `readDesignText` in `src/main/studio/design-system-text.ts`
- Rückmeldung im Studio: `readNoteText` in `src/main/studio/note-file.ts`, dazu die Zählung offener Rückmeldungen in `src/main/studio/read.ts` (dort nur der Aufruf von `parse` gemessen)
- Unterhaltung und Agentenprofil: `readFrontmatter` in `src/main/agent-profiles/markdown.ts`
- Review-Notizen im Explorer: `src/main/explorer/review-notes.ts`
- Skills des Projekts: `src/main/adapters/claude-native/project-skills.ts`
- `ENVIRONMENT.md`: `readEnvironmentText` in `src/shared/environment-file/read.ts`
- Release: `readRelease` in `src/shared/releases/read.ts`
- Ticket-Import: `readImportEntry` in `src/shared/workflow/import/source.ts`

Im Umbau lesen alle diese Dateien außer Release und Backlog-Datei schon mit `readYamlHead`. Nicht gemessen sind die Aufrufe, die beim Schreiben lesen, etwa `src/shared/releases/edit.ts`; für `DESIGN.md`, `ENVIRONMENT.md`, Rückmeldung und Unterhaltung haben sie eigene Tickets (reliability/17, design-studio/41, agent-inbox/66).
