# 03: Strengere Compiler-Schalter (Arbeitspaket 0.7)

**Früher:** `technik/12`, davor `architektur/08`

**What to build:** Erst `noUncheckedIndexedAccess` einschalten und die Meldungen beheben, danach `exactOptionalPropertyTypes`. Der Code ist an vielen Stellen schon so geschrieben, als wären beide an (Befund E6 im [Review](../../../docs/review/review.md)). Bezug: [Plan](../../../docs/review/spec.md), Phase 0, Arbeitspaket 0.7.

**Blocked by:** None (can start immediately)

**Status:** resolved

- [x] `noUncheckedIndexedAccess` ist für Hauptprozess und Oberfläche an, die Typprüfung läuft
- [x] `exactOptionalPropertyTypes` ist für Hauptprozess und Oberfläche an, die Typprüfung läuft

## Comments
- **Umgesetzt (3. Dezember 2026), zwei Commits.** `noUncheckedIndexedAccess` brachte eine Meldung, im Test der Lint-Grenzen (`9480e75`). `exactOptionalPropertyTypes` brachte 50 (35 Hauptprozess, 15 Oberfläche).
- **Vorgehen bei den 50:** Wo der Code bewusst `undefined` in ein optionales Feld eines eigenen Typs schreibt, bekam das Feld `| undefined` (in `shared/session.ts`, `shared/new-session.ts`, `activity.ts`, `jsonl-reader.ts`, Props von sechs Komponenten und weiteren). Keine Umwandlungen mit `as`, kein `!`, kein `@ts-ignore`. Bei Bibliothekstypen steht der Schlüssel nur noch, wenn er einen Wert hat: `buildNumber` für xterm.js (`terminal-look.ts`) und `env` für node-pty (`windows-pty.ts`). Beide Bibliotheken lesen die Felder nur, fehlend und `undefined` gelten dort gleich (im Quelltext von xterm.js und node-pty nachgesehen).
- **Bekannte Folge:** Bei fünf Props (FolderSearch `list`, NewSessionView `failure`, ResumeButton `session`, SessionSwitcher `activeId`/`otherHalfId`, SubagentList `subagents`) erzeugt Vue jetzt `type: null` statt eines Laufzeittyps. Im Produktionsbuild ändert das nichts (keine Booleans, keine Standardwerte). Im Entwicklungsbuild entfällt für diese Props die Typwarnung in der Konsole.
- **Geprüft:** `npm run typecheck`, `npm run lint` grün; `npm test` 431 bestanden, 11 übersprungen, `file-list.test.ts` wie zuvor `EPERM: symlink`; `npm run test:e2e` 50 bestanden, 1 rot („speichert eine Diagnoseaufzeichnung …“, wie vor diesem Branch). Unter macOS nicht geprüft.
