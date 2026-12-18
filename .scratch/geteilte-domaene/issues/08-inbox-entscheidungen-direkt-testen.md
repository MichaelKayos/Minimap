# 08: Reine Entscheidungen der Inbox direkt testen

**What to build:** Die reinen Funktionen in `src/shared/agent-inbox/` bekommen Unit-Tests unter `tests/unit/shared/agent-inbox/`, ohne Temp-Ordner und ohne Hauptprozess.

**Type:** task

**Status:** needs-triage

## Befund

- `tests/unit/shared/agent-inbox/` gibt es nicht; die 18 Module laufen nur in Tests des Hauptprozesses mit, etwa `tests/unit/main/agent-inbox/delivery.test.ts:15` mit Temp-Ordnern und Journal.
- Reine Entscheidungen ohne eigenen Test: `openQuestions` (`src/shared/agent-inbox/questions.ts:41`), `forwardTargets` (`:60`), `personalApproval` (`:71`), `inboxAttention` (`:100`), `changeMemory` (`src/shared/agent-inbox/view-memory.ts:106`).
- Folge: Ein Fehler in der Entscheidung zeigt sich erst als Fehler der Zustellung, und die Abdeckung von `src/shared` (Schwelle in `vitest.config.ts:232`) hängt an Tests anderer Schichten.
- PR #49 (gemergt in 94b02eb4a) hat `agent-inbox/model.ts` und `protocol.ts` umgebaut (Profile nach `src/shared/agent-profiles/`); `questions.ts` blieb unverändert, `view-memory.ts` holt `profileIdSchema` jetzt aus `agent-profiles/model.ts`.

## Abnahmekriterien

- [ ] Je eine Testdatei für `questions.ts` und `view-memory.ts` unter `tests/unit/shared/agent-inbox/`, Fälle für jede exportierte Funktion, ohne Dateisystem.
  - Prüfung: standard · Tests laufen im Projekt `node` ohne `node:fs` und ohne `vi.mock` · manual
- [ ] Die Tests decken die Ränder: keine Fragen, Fragen an andere Empfänger, beantwortete Fragen, unbekannte Änderung der Ansicht.
  - Prüfung: standard · Ein absichtlich gebrochener Vergleich in `openQuestions` lässt einen Test scheitern · manual

## Comments
