# Der Hauptprozess als dünne Schicht für Ein- und Ausgabe

Entscheidung aus dem [Review](../review/foundation-review.md), Abschnitt 8 (Leitregel des Umbaus), und dem Plan in [spec.md](../review/spec.md), Abschnitt 5. Ergänzt [ADR 0001](0001-electron-statt-tauri.md), das gilt weiter: Electron bleibt. Dieser ADR regelt, wie der Code gebaut wird, damit ein späterer Wechsel des Backends ein Tausch wird.

**Entscheidung.**

- **Entscheidungen liegen in TypeScript unter `src/shared`.** Was passiert, welche Werte gelten, welche Texte entstehen, in welcher Reihenfolge etwas geschieht: reine Funktionen, die Fakten entgegennehmen und eine Entscheidung zurückgeben. Beispiele: der Lebenszyklus der Terminals als Zustandsübergang in [`terminal-lifecycle.ts`](../../src/shared/terminal/terminal-lifecycle.ts), die Entscheidungen des Schreibens am Board in [`workflow/write-plan.ts`](../../src/shared/workflow/write-plan.ts), die Konfiguration des Repos in [`workflow/repo-config.ts`](../../src/shared/workflow/repo-config.ts) und die Entscheidungen der Einrichtung in [`setup/decisions.ts`](../../src/shared/setup/decisions.ts).
- **Der Hauptprozess liest, schreibt, beobachtet und startet.** Er tut das hinter Ports: Schnittstellen in [`src/main/ports/`](../../src/main/ports/), die sagen, was die App braucht, nicht wie es geht. Umgesetzt werden sie in [`src/main/adapters/`](../../src/main/adapters/). Außerhalb von `adapters/`, `app/` und `ipc/` importiert der Hauptprozess keine Adapter und nutzt `node:fs`, `node:child_process`, `node-pty` und `electron` nicht selbst. Das prüft ESLint ([`eslint.config.js`](../../eslint.config.js)).
- **Ports kommen über den Zusammenbau.** [`compose(parts, shell)`](../../src/main/app/compose.ts) baut den Hauptprozess aus den Teilen, die er bekommt, und gibt ein `Disposable` zurück, das alles wieder freigibt. Die echten Teile stellt [`app/host-parts.ts`](../../src/main/app/host-parts.ts) bereit, der E2E-Einstieg Ersatzteile. Kein Modul holt sich einen Port über einen Setter auf Modulebene: Es gibt keine exportierten `provide…`- oder `init…`-Funktionen mehr, und `let`, `new Map` und `new Set` auf Modulebene meldet ESLint außerhalb der Adapter (`allowedCalls.moduleState` in `eslint.config.js`, getestet in [`tests/lint/kein-zustand-auf-modulebene.test.ts`](../../tests/lint/kein-zustand-auf-modulebene.test.ts), architecture/94): Was sich ein Teil merkt, baut der Zusammenbau als Objekt einmal.
- **Ein Port entsteht nur an einer echten Grenze.** Leitlinie 3 im [Plan](../review/spec.md): Zu etwas Fremdem oder Langsamem gehören Claude CLI, die Dateien von Claude Code, das PTY, das Dateisystem, Electron und die Uhr. Innerhalb der Fachlogik bleiben es einfache Funktionen und Klassen. Ein Port wird nicht auf Vorrat angelegt (Leitlinie 5).
- **Ports beschreiben Daten.** Signaturen nehmen und geben Objekte, Texte, Zahlen und geschlossene Mengen von Gründen zurück, etwa `FileReason` in [`ports/environment-files.ts`](../../src/main/ports/environment-files.ts). Ausnahmen, die JSON nicht kennt, sind Bytes (`Uint8Array`), Rückrufe für Ereignisse und `Disposable`. Fehler kommen als Ergebnis, nicht als Ausnahme aus dem System.
- **Fixtures für eine zweite Implementierung liegen unter `fixtures/<Bereich>/`** im Wurzelordner, nie unter `src/` ([`tests/lint/fixtures-ort.test.ts`](../../tests/lint/fixtures-ort.test.ts)). Aufzeichnungen, Tabellen mit Fällen und erwartete Werte als JSON, sprachneutral. Ports mit solchen Ordnern sind heute etwa `files`, `file-watcher`, `pty`, `platform`, `claude-cli` und `claude-data`; nicht jeder Port hat einen Ordner.

**Was in `src/shared` gehört und was nicht.** `src/shared` läuft auch in der Oberfläche und ohne Electron. Dort gilt:

- keine Zeit in den Entscheidungen: Die Funktionen, die entscheiden (etwa [`terminal-lifecycle.ts`](../../src/shared/terminal/terminal-lifecycle.ts) und [`workflow/write-plan.ts`](../../src/shared/workflow/write-plan.ts)), lesen keine Uhr und setzen keinen Zeitgeber; die Zeit kommt als Parameter herein, ein Zeitgeber ist eine Wirkung, sein Ablauf ein Ereignis. Ausnahmen sind die Zeit-Helfer in `shared`: [`collect.ts`](../../src/shared/util/collect.ts), [`screen-settle.ts`](../../src/shared/screen-settle.ts) und [`terminal-output.ts`](../../src/shared/terminal/terminal-output.ts) (`setTimeout`) und [`timing.ts`](../../src/shared/util/timing.ts) (`Date.now`). Kein Werkzeug prüft diese Regel;
- keine Umgebung: kein Dateisystem, keine Pfade auf der Platte; der Aufrufer legt die Fakten als Werte vor (Namen, Texte);
- kein Node und kein Electron: ESLint verbietet beides in `shared` und in den Ports, und `fallow` prüft die Importrichtung (`.fallowrc.jsonc`).

Was dort nicht hingehört: Lesen, Schreiben, Starten, Warten auf das System, Anzeigen. Das gehört in den Hauptprozess oder in einen Adapter.

**Warum.** Ein Wechsel des Backends (etwa zu Rust und Tauri, [ADR 0001](0001-electron-statt-tauri.md)) wird dann ein Tausch der Adapter. Die Entscheidungen bleiben in TypeScript und werden mit reinen Funktionen und Tabellen geprüft, ohne Electron oder Dateien. Beleg von außen: Obsidian führt eine Codebasis über `DataAdapter` auf Electron und auf Capacitor (Review, Abschnitt 5.1).

**Folgen.**

- Neue Entscheidungen kommen nach `src/shared`, auch wenn sie heute im Hauptprozess einfacher wären. Was eine Entscheidung braucht, übergibt der Hauptprozess als Werte.
- Jeder neue Zugang zum System bekommt einen Port, den der Zusammenbau als Teil entgegennimmt. Tests ersetzen ihn durch ein Ersatzteil, nicht durch einen Setter.
- Die Grenzen prüfen Werkzeuge (ESLint, fallow, die Tests in `tests/lint/`), nicht nur die Gewohnheit der Beteiligten.

**Stand.** Umgesetzt sind der Zusammenbau mit `Disposable` (architecture/64), der Verzicht auf Setter auf Modulebene (architecture/65), die Entscheidungen des Lebenszyklus der Terminals, des Schreibens am Board und der Einrichtung in `src/shared` (architecture/70, architecture/71), die Sortierung der Einträge des Explorers als `sortEntries` in [`src/shared/explorer.ts`](../../src/shared/explorer.ts) (architecture/72), die reinen Hilfen für Frontmatter und Textform in [`frontmatter.ts`](../../src/shared/frontmatter.ts) und [`text-shape.ts`](../../src/shared/text-shape.ts) (architecture/73), der Port der Dateien (architecture/53, architecture/54), dessen Adapter nur `host-parts.ts` und der E2E-Einstieg einsetzen, und die Regel, dass Seiten-Themen in `src/main/page/` liegen und `src/main/ipc/` nur aus `app/` und `ipc/` importiert wird (architecture/74).

Noch nicht in `src/shared`: `readRepoConfig` und `workflowConfigState` in [`src/main/workflow/repo-config.ts`](../../src/main/workflow/repo-config.ts). Die Review nennt weitere Stellen (Abschnitt 4.7); sie stehen auf dem Plan für Welle 3.

Das Schema des Vertrags folgt derselben Richtung und steht in [ADR 0014](0014-ausgaben-und-ereignisse-als-schemas.md).

Entschieden am 9. Dezember 2026.
