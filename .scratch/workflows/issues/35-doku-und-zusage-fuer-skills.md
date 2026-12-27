---
stage: verify
---

# 35: Doku und Zusage für Workflow-Skills

**What to build:** `docs/workflows-austausch.md` beschreibt Workflow-Skills; `PRODUCT.md` nennt die Ausnahme in der Zusage; ADR 0028 bekommt einen Nachtrag mit Verweis auf ADR 0035.

**Type:** task

**Blocked by:** 31

**Status:** ready-for-agent — gebaut, in der Prüfspalte.

Plan: [workflows-als-skills](../specs/workflows-als-skills.md) · S1 · ADR 0035

## Abnahmekriterien

- [x] `docs/workflows-austausch.md` hat einen Abschnitt „Als Skill speichern“: Ziele, Zustände, Marker, Entfernen, keine Skripte und keine Rechte.
  - Prüfung: standard · Inhalt mit Plan und ADR 0035 vergleichen · manual
- [x] Die Zusage „Restrained toward the agent tools“ in `PRODUCT.md` nennt die eigenen Skill-Ordner mit Verweis auf ADR 0035; ADR 0028 verweist im Abschnitt „Was unberührt bleibt“ auf die Ausnahme.
  - Prüfung: review · Wortlaut widerspricht keiner der beiden ADRs · manual

## Comments

20.12.2026 · Nicht an den Autopilot übergeben: wartet auf den Merge von `claude/produktwissen-anbieter` (`bbe0014e8`).

21.12.2026 · Gebaut in PR 276: 55722748c; Prüfung: Inhalt mit Plan, ADR 0035 und Code verglichen. CI: grün auf `bfc50cdf7` ([Lauf 50776838875](https://github.com/MichaelKayos/Minimap/actions/runs/50776838875)). Abweichungen Code zu Plan: `disable-model-invocation: true` setzt der Code für Workflows mit Dienstaufgabe oder Aufruf (`hasEffect`), der Plan nennt zusätzlich Git und extern; die Doku folgt dem Code. Vorwahl der Ziele: nur Claude Code, Codex und Gemini CLI zählen als verbundene Anbieter, Ollama keiner. Zusätzlich gibt es den Zustand *fremd* (Ordner ohne eigenen Marker), den der Plan nicht als Zustand nennt.
