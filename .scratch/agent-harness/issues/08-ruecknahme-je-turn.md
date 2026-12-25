# 08: Rücknahme je Turn

**What to build:** Lassen sich die Lücken der vorhandenen Rücknahme schließen: Änderungen über Shell-Befehle und Rücknahme nach einem Neustart der App? Zuständig ist native-agent-sessions.

**Type:** research

**Status:** ready-for-agent — später

[Spec](../spec.md) (H6, Lücke „Steuerung durch den Menschen“) · [B6 der Recherche](../research/freehand/uebernahme.md#übernahme-je-baustein) · [native-agent-sessions](../../native-agent-sessions/spec.md)

## Abnahmekriterien

- [ ] Für Änderungen über Shell-Befehle ist festgehalten, ob und wie Minimap oder der Anbieter (Claude, Codex) den Stand vor dem Turn kennt, mit Quelle.
  - Prüfung: standard · Quellen mit Datum · manual
- [ ] Für die Rücknahme nach einem Neustart ist geklärt, ob die gespeicherten Diffs aus #324 reichen (heute nur lesbar) oder ein eigener Prüfstand nötig ist, mit Speicherbedarf und Umgang mit vertraulichen Dateien.
  - Prüfung: standard · Fundstellen im Code und in `docs/harness-details.md` · manual
- [ ] Ein Vorschlag sagt, ob sich der Bau lohnt oder die dokumentierten Grenzen bleiben, und ob der Worktree-Diff (ADR 0023) den Rest abdeckt. Ein Bauticket steht in native-agent-sessions.
  - Prüfung: review · Vorschlag ohne Eingriff in die Schleife (H1) · manual

## Comments

- 2026-12-20, Triage: `ready-for-agent`, später. Ollama ist in die Recherche aufgenommen (Kriterium 1): Dort schreibt Minimap die Dateien selbst, jedes Schreiben fragt mit Diff (G3 in [ollama-integration/spec.md](../../ollama-integration/spec.md)). Überschneidung: „Datei-Checkpoints mit Vorschau auf die betroffenen Dateien“ stehen als spätere Parität in [native-agent-sessions/code-work.md](../../native-agent-sessions/code-work.md) (Zeile 74); die Recherche nimmt das auf, statt einen zweiten Plan anzulegen.
- 2026-12-23, auf den Rest gekürzt (abgeleitet aus dem Stand auf `main`): Rücknahme gibt es schon. Der Chat setzt nachgewiesene Dateiaktionen einzeln oder mit einer Abzweigung zurück, mit Halt bei Konflikten ([Chatbedienung](../../native-agent-sessions/chat-bedienung.md#änderungen-prüfen-und-zurücknehmen), `restore` in `src/main/sessions/native-changes.ts`). Damit ist die Frage nach dem Zuständigen beantwortet: native-agent-sessions. Offen sind Änderungen über Shell-Befehle und die Zeit nach einem Neustart, denn die letzten 32 Dateiaktionen liegen nur im Speicher. Kriterium 1 alter Fassung (Zurückspulen je Anbieter) ist darin aufgegangen.
