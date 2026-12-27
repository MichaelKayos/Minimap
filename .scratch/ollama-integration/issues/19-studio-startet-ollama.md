# 19: Das Studio übergibt an eine Ollama-Session

**What to build:** Das Studio kann einen Auftrag an eine neue Ollama-Session geben: Ziel im Dialog „Neue Session“ mit Studio-Vorgabe, Freigabe aus 18, Auftrag als erste Nachricht, Rückmeldungen über `report_result`.

**Type:** task

**Blocked by:** 18, design-studio/23

**Status:** needs-triage

[Spec](../spec.md) · [design-studio/spec.md](../../design-studio/spec.md) · [design-studio/23](../../design-studio/issues/23-zustellung-im-agenten-chat.md)

## Abnahmekriterien

- [ ] `supportsStudioStart` (`src/shared/studio/session-target.ts`) lässt `targets.ollama` zu; `studioBlocked` sperrt Ollama nicht mehr; der native Start trägt die Studio-Vorgabe bis in den Hauptprozess.
- [ ] Der Auftrag geht als erste Nachricht in die Ollama-Session, über den Weg der Chat-Zustellung aus design-studio/23.
- [ ] `receivesStudioFeedback`, `recipient()` in `handoff-queue.ts` und die Studio-Filter im Renderer nehmen eine Ollama-Session mit lebendiger Freigabe an; ohne Freigabe bleibt der Dateiweg (Q15).
- [ ] Profil „Nur lesen“ bietet `report_result` nicht an (G28); die Zuordnung Prototyp → Session funktioniert wie beim Start im Terminal.
- [ ] Tests für Ziel, Start und Zustellung; eine E2E-Journey gegen den Ollama-Ersatz.

## Comments
- 2026-12-19, Orchestrator: Offene Entscheidung für das Grilling: ob das Studio Ollama gleichrangig neben Claude anbietet oder erst, wenn das gewählte Modell Werkzeuge kann („Nur Chat“ kann `report_result` nie aufrufen).
