# 17: Codex als zweiter Provider (P1)

**What to build:** Ein zweiter Runtime-Adapter für Codex nach demselben Vertrag, mit eigener Anmeldung und sichtbaren Unterschieden.

**Type:** task

**Blocked by:** 09, 18, release/07

**Status:** needs-triage

Plan: [spec.md](../spec.md), Q6, D05, MI-16.

## Abnahmekriterien

- [ ] Codex ist ein Provider hinter dem Port aus 18 mit der Fähigkeit *Turns*; Anmeldung über `codex login` bzw. den ChatGPT-Plan, nie API-Key; umgesetzt mit `@tanstack/ai-codex`, wenn der Spike 03 ihn zulässt (Q34).
- [ ] Dieselben Routing- und Recovery-Vertragstests laufen mit Codex (MI-16).
- [ ] Anmeldung nur über Codex selbst; Unterschiede in Fähigkeiten und Fehlern sind im Profil und in den Zustelldetails sichtbar.
- [ ] Erst nach der Nutzerprobe (`release/07`) begonnen (Q6).

## Comments
